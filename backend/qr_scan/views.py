import json
import random
import re
import datetime
from accounts.permissions import IsAdminRole, IsReviewer
from rest_framework.throttling import UserRateThrottle
from accounts.levels import level_for_xp
from html import escape
from django.conf import settings
from django.http import HttpResponse, HttpResponseBadRequest
from django.db import transaction
from django.db.models import Avg, Count, F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions, viewsets
from groq import Groq
from .models import (
    CulturalSpot, QRMarker, QRScan, TriviaQuestion, SpotBadge,
    TriviaAttempt, CulturalIcon, ARTarget, MilestoneBadge,
    UserActivityLog, SpotReview
)
from .reviews import ReviewView, commented_reviews_prefetch
from .serializers import (
    PublicMapSpotSerializer, PublicMapIconSerializer,
    CulturalSpotSerializer, QRMarkerSerializer,
    TriviaQuestionSerializer, TriviaQuestionAdminSerializer,
    CulturalIconSerializer, ARTargetSerializer, MilestoneBadgeSerializer
)

XP_PER_QUIZ = 50
PASS_THRESHOLD = 0.6  # 60% correct to pass


class MilestoneBadgeViewSet(viewsets.ModelViewSet):
    queryset = MilestoneBadge.objects.all().order_by('tier', 'min_xp')
    serializer_class = MilestoneBadgeSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [IsAdminRole()]


class CulturalIconViewSet(viewsets.ModelViewSet):
    queryset = CulturalIcon.objects.all().order_by('name')
    serializer_class = CulturalIconSerializer
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]


class ARTargetViewSet(viewsets.ModelViewSet):
    serializer_class = ARTargetSerializer
    
    def get_queryset(self):
        qs = ARTarget.objects.select_related('spot').all().order_by('building', 'slot_number', '-created_at')
        building = self.request.query_params.get('building')
        if building:
            qs = qs.filter(building__iexact=building)
        spot_id = self.request.query_params.get('spot')
        if spot_id:
            qs = qs.filter(spot_id=spot_id)
        return qs
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]


class CulturalSpotViewSet(viewsets.ModelViewSet):
    queryset = CulturalSpot.objects.all().order_by('name')
    serializer_class = CulturalSpotSerializer

    def get_queryset(self):
        return CulturalSpot.objects.annotate(
            rating_avg=Avg('reviews__rating'), rating_count=Count('reviews', distinct=True),
        ).prefetch_related(commented_reviews_prefetch(SpotReview)).order_by('name')

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]


class SpotReviewView(ReviewView):
    """Ratings for a tourist spot; only after the player finished its quest."""
    review_model = SpotReview
    target_field = 'spot'

    def get_target(self, pk):
        return CulturalSpot.objects.filter(pk=pk).first()

    def review_block_reason(self, user, target):
        if QRScan.objects.filter(user=user, qr_marker__spot=target).exists():
            return None
        # Catch progress lives on the phone (like its XP), so Catch spots are trusted.
        if 'catch' in (target.feature_types or []):
            return None
        return "Finish this spot's quest first to leave a rating."


class PublicMapView(APIView):
    """Spots and Catch models for the public landing-page map (no login)."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        spots = CulturalSpot.objects.only(*PublicMapSpotSerializer.Meta.fields).order_by('name')
        icons = (
            CulturalIcon.objects.only(*PublicMapIconSerializer.Meta.fields)
            .exclude(model_3d='').exclude(model_3d__isnull=True).order_by('name')
        )
        context = {'request': request}
        return Response({
            'spots': PublicMapSpotSerializer(spots, many=True, context=context).data,
            'catch_icons': PublicMapIconSerializer(icons, many=True, context=context).data,
        })


class QRMarkerViewSet(viewsets.ModelViewSet):
    queryset = QRMarker.objects.select_related('spot').all().order_by('created_at')
    serializer_class = QRMarkerSerializer
    permission_classes = [IsAdminRole]


class TriviaQuestionViewSet(viewsets.ModelViewSet):
    """Admin CRUD for trivia questions. Filter by spot: ?spot=<id>"""
    serializer_class = TriviaQuestionAdminSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        qs = TriviaQuestion.objects.select_related(
            'spot', 'icon', 'ar_target', 'generated_by', 'reviewed_by'
        ).all()
        spot_id = self.request.query_params.get('spot')
        if spot_id:
            qs = qs.filter(spot_id=spot_id)
        return qs


class ValidateQRView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        qr_code = request.data.get('qr_code')

        if not qr_code:
            return Response(
                {'error': 'qr_code is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            marker = QRMarker.objects.select_related('spot').get(
                qr_code_string=qr_code,
                is_active=True
            )
        except QRMarker.DoesNotExist:
            return Response(
                {'valid': False, 'error': 'Invalid or inactive QR code'},
                status=status.HTTP_404_NOT_FOUND
            )

        spot = marker.spot
        user_xp = request.user.xp or 0
        user_level = level_for_xp(user_xp)
        req_level = getattr(spot, 'required_level', 1) or 1
        xp_reward = getattr(spot, 'xp_reward', 50) or 50

        # Enforce explorer level requirement
        if user_level < req_level:
            return Response({
                'valid': False,
                'locked': True,
                'required_level': req_level,
                'user_level': user_level,
                'spot_name': spot.name,
                'error': f'This spot is locked! In order for you to unlock, reach Level {req_level} by collecting more XP in other features (Your Level: {user_level}).'
            }, status=status.HTTP_403_FORBIDDEN)

        _, created = QRScan.objects.get_or_create(user=request.user, qr_marker=marker)
        already_scanned = not created

        if created:
            QRMarker.objects.filter(pk=marker.pk).update(scan_count=F('scan_count') + 1)
            # Award custom XP for scanning this spot
            request.user.__class__.objects.filter(pk=request.user.pk).update(xp=F('xp') + xp_reward)
            request.user.refresh_from_db(fields=['xp'])
            UserActivityLog.objects.create(
                user=request.user,
                activity_type='scan',
                title=f"scanned QR Code at {spot.name}"
            )

        image_url = request.build_absolute_uri(spot.image.url) if spot.image else None
        image2_url = request.build_absolute_uri(spot.image2.url) if getattr(spot, 'image2', None) else None
        image3_url = request.build_absolute_uri(spot.image3.url) if getattr(spot, 'image3', None) else None
        has_trivia = TriviaQuestion.objects.filter(spot=spot).exists()

        return Response({
            'valid': True,
            'already_scanned': already_scanned,
            'unlock_type': marker.unlock_type,
            'bonus_creature': marker.bonus_creature,
            'has_trivia': has_trivia,
            'xp_awarded': xp_reward if created else 0,
            'spot': {
                'id': spot.id,
                'name': spot.name,
                'hook': spot.hook,
                'image': image_url,
                'image2': image2_url,
                'image3': image3_url,
                'required_level': req_level,
                'xp_reward': xp_reward,
                'description': spot.description,
                'historical': {
                    'label': 'HISTORICAL BACKGROUND',
                    'body': spot.historical_background,
                },
                'cultural': {
                    'label': 'CULTURAL SIGNIFICANCE',
                    'body': spot.cultural_significance,
                },
                'funFact': {
                    'label': 'FUN FACT',
                    'body': spot.fun_fact,
                },
                'location': spot.location_name,
                'video_url': spot.video_url or None,
            }
        }, status=status.HTTP_200_OK)


class UserQRScansView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        scans = QRScan.objects.filter(
            user=request.user
        ).select_related('qr_marker__spot').order_by('-scanned_at')

        data = [{
            'spot_name': scan.qr_marker.spot.name,
            'scanned_at': scan.scanned_at,
            'unlock_type': scan.qr_marker.unlock_type,
        } for scan in scans]

        # For "x / y QR codes scanned": y is every active QR code, so it grows
        # when an admin adds one; x counts only scans of codes still active.
        return Response({
            'scans': data,
            'total': len(data),
            'total_markers': QRMarker.objects.filter(is_active=True).count(),
            'active_scanned': scans.filter(qr_marker__is_active=True).count(),
        })


class SpotTriviaView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, spot_id):
        spot = get_object_or_404(CulturalSpot, pk=spot_id)
        # Each spot's quiz is taken once; after that the questions are not served again.
        done = _quiz_attempt(request.user, spot)
        if done:
            return Response({
                'spot_id': spot.id,
                'spot_name': spot.name,
                'questions': [],
                'already_taken': True,
                'attempt': _attempt_data(done),
                'message': 'You already took this quiz.',
            }, status=status.HTTP_200_OK)

        all_questions = list(TriviaQuestion.objects.filter(spot=spot, status='approved'))

        if not all_questions:
            # Fallback to any questions created for this spot if approved filter is empty
            all_questions = list(TriviaQuestion.objects.filter(spot=spot))

        if not all_questions:
            return Response({
                'spot_id': spot.id,
                'spot_name': spot.name,
                'questions': [],
                'message': 'No trivia questions available for this spot yet.'
            }, status=status.HTTP_200_OK)

        random.shuffle(all_questions)
        serializer = TriviaQuestionSerializer(all_questions, many=True)
        return Response({
            'spot_id': spot.id,
            'spot_name': spot.name,
            'questions': serializer.data,
        }, status=status.HTTP_200_OK)


def _quiz_attempt(user, spot):
    return TriviaAttempt.objects.filter(user=user, spot=spot).order_by('attempted_at').first()


def _attempt_data(attempt):
    return {
        'score': attempt.score,
        'total': attempt.total,
        'passed': attempt.passed,
        'attempted_at': attempt.attempted_at,
    }


class QuizCompletionView(APIView):
    """GET: whether the player already took this spot's quiz.
    POST {score, total}: record the finished quiz once (the app grades and awards
    XP per answer, like the rest of the quiz flow). A second POST is refused (409)."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, spot_id):
        spot = get_object_or_404(CulturalSpot, pk=spot_id)
        done = _quiz_attempt(request.user, spot)
        return Response({'taken': bool(done), 'attempt': _attempt_data(done) if done else None})

    def post(self, request, spot_id):
        spot = get_object_or_404(CulturalSpot, pk=spot_id)
        try:
            score = int(request.data.get('score'))
            total = int(request.data.get('total'))
        except (TypeError, ValueError):
            return Response({'detail': 'score and total are required numbers.'}, status=status.HTTP_400_BAD_REQUEST)
        if total <= 0 or not 0 <= score <= total:
            return Response({'detail': 'score must be between 0 and total.'}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            # Lock the spot row so two quick submits cannot both record an attempt.
            CulturalSpot.objects.select_for_update().filter(pk=spot.pk).first()
            done = _quiz_attempt(request.user, spot)
            if done:
                return Response({'detail': 'You already took this quiz.', 'attempt': _attempt_data(done)},
                                status=status.HTTP_409_CONFLICT)
            attempt = TriviaAttempt.objects.create(
                user=request.user, spot=spot, score=score, total=total,
                passed=(score / total) >= PASS_THRESHOLD,
            )
        return Response({'taken': True, 'attempt': _attempt_data(attempt)}, status=status.HTTP_201_CREATED)


class TriviaAnswerThrottle(UserRateThrottle):
    scope = 'trivia_check'
    rate = '60/min'


class TriviaCheckView(APIView):
    """POST {choice_index}: tells the app if one answer is right.

    Returns {correct, explanation}; the explanation only comes back with a
    right answer, matching what the quiz screen shows.
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [TriviaAnswerThrottle]

    def post(self, request, pk):
        question = get_object_or_404(TriviaQuestion, pk=pk)
        try:
            choice_index = int(request.data.get('choice_index'))
        except (TypeError, ValueError):
            return Response({'error': 'choice_index must be a number.'}, status=status.HTTP_400_BAD_REQUEST)
        correct = choice_index == question.correct_index
        return Response({
            'correct': correct,
            'explanation': question.explanation if correct else '',
        }, status=status.HTTP_200_OK)


class SubmitTriviaView(APIView):
    """
    POST body: {"answers": [{"question_id": 1, "choice_index": 0}, ...]}
    Awards badge + XP on first passing attempt (>=60% correct).
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, spot_id):
        spot = get_object_or_404(CulturalSpot, pk=spot_id)
        answers = request.data.get('answers', [])

        if not answers:
            return Response(
                {'error': 'answers list is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        score = 0
        results = []

        for item in answers:
            question_id = item.get('question_id')
            choice_index = item.get('choice_index')

            try:
                q = TriviaQuestion.objects.get(pk=question_id, spot=spot)
                correct = (choice_index == q.correct_index)
                if correct:
                    score += 1
                results.append({'question_id': question_id, 'correct': correct})
            except TriviaQuestion.DoesNotExist:
                results.append({'question_id': question_id, 'correct': False})

        total = len(answers)
        passed = total > 0 and (score / total) >= PASS_THRESHOLD

        TriviaAttempt.objects.create(
            user=request.user, spot=spot,
            score=score, total=total, passed=passed
        )

        xp_earned = 0
        badge_awarded = False

        if passed:
            badge, created = SpotBadge.objects.get_or_create(user=request.user, spot=spot)
            if created:
                request.user.__class__.objects.filter(pk=request.user.pk).update(
                    xp=F('xp') + XP_PER_QUIZ
                )
                request.user.refresh_from_db(fields=['xp'])
                xp_earned = XP_PER_QUIZ
                badge_awarded = True
                UserActivityLog.objects.create(
                    user=request.user,
                    activity_type='badge',
                    title=f"unlocked \"{spot.name}\" Badge"
                )

        return Response({
            'score': score,
            'total': total,
            'passed': passed,
            'results': results,
            'badge_awarded': badge_awarded,
            'xp_earned': xp_earned,
            'total_xp': request.user.xp,
        })


class GenerateAITriviaView(APIView):
    """
    GET /api/qr/spots/<spot_id>/ai-trivia/
    Generates 5 unique trivia questions for the spot using Gemini.
    Each call returns a fresh set so every user gets a different experience.
    """
    permission_classes = [IsReviewer]

    def get(self, request, spot_id):
        spot = get_object_or_404(CulturalSpot, pk=spot_id)
        
        try:
            count = int(request.GET.get('count', 5))
        except ValueError:
            count = 5

        client = Groq(api_key=settings.GROQ_API_KEY)

        prompt = f"""You are a cultural trivia generator for a Philippine tourism app called LAKBAY.

Generate exactly {count} multiple-choice trivia questions strictly based on the cultural spot details provided below:

Spot Name: {spot.name}
Tagline / Creature: {spot.hook or 'N/A'}
Location: {spot.location_name}
Description / Lore: {spot.description}
Historical Background: {spot.historical_background}
Cultural Significance: {spot.cultural_significance}
Fun Fact: {spot.fun_fact or 'N/A'}

Rules:
- Questions MUST be strictly derived from the Description, Historical Background, Cultural Significance, and Fun Fact provided above.
- Do NOT generate generic or unverified questions outside the provided details.
- Each question must have exactly 4 choices with only one correct answer.
- Distribute questions across the Lore/Description, History, Cultural Significance, and Fun Fact sections.
- Vary the difficulty (mix easy, medium, hard).
- Return ONLY valid JSON with no markdown formatting or extra text.

Required JSON format:
{{
  "questions": [
    {{
      "question": "Question text here?",
      "choices": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "correct_index": 0,
      "explanation": "Short explanation citing the source detail from the text above."
    }}
  ]
}}"""

        try:
            response = client.chat.completions.create(
                model='openai/gpt-oss-120b',
                messages=[{'role': 'user', 'content': prompt}],
                temperature=0.7,
            )
            raw = response.choices[0].message.content.strip()
            
            # Robust JSON extraction
            if '```' in raw:
                import re
                match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', raw, re.DOTALL)
                if match:
                    raw = match.group(1)
                else:
                    raw = raw.split('```')[1]
                    if raw.startswith('json'):
                        raw = raw[4:]

            raw = raw.strip()
            start = raw.find('{')
            end = raw.rfind('}')
            if start != -1 and end != -1:
                raw = raw[start:end+1]

            data = json.loads(raw)
            questions_created = []
            for q in data.get('questions', [])[:count]:
                idx = q.get('correct_index', 0)
                if len(q.get('choices', [])) != 4: continue
                
                new_q = TriviaQuestion.objects.create(
                    spot=spot,
                    question=q['question'],
                    choices=q['choices'],
                    correct_index=idx,
                    explanation=q.get('explanation', ''),
                    status='pending',
                    generated_by=request.user
                )
                questions_created.append(new_q)
                
            serializer = TriviaQuestionAdminSerializer(questions_created, many=True)
            return Response({'message': f'Generated {len(questions_created)} pending questions.', 'questions': serializer.data})
        except Exception as e:
            print("AI Generation Error:", str(e))
            return Response(
                {'error': f'AI generation failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class GenerateARAITriviaView(APIView):
    """
    GET /api/qr/ar-targets/<target_id>/ai-trivia/
    Generates 5 unique trivia questions for an AR target using Groq.
    """
    permission_classes = [IsReviewer]

    def get(self, request, target_id):
        target = get_object_or_404(ARTarget, pk=target_id)
        
        try:
            count = int(request.GET.get('count', 5))
        except ValueError:
            count = 5

        client = Groq(api_key=settings.GROQ_API_KEY)

        prompt = f"""You are a cultural trivia generator for a Philippine tourism app called LAKBAY.

Generate exactly {count} multiple-choice trivia questions about this AR target from Zamboanga City:

Name: {target.name}
Description: {target.description}

Rules:
- Each question must have exactly 4 choices
- Questions must be factual and based on the info above
- Vary the difficulty (mix easy, medium, hard)
- Do NOT repeat the same question type
- Return ONLY valid JSON, no markdown, no explanation

Required JSON format:
{{
  "questions": [
    {{
      "question": "Question text here?",
      "choices": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "correct_index": 0,
      "explanation": "Short explanation of the correct answer."
    }}
  ]
}}"""

        try:
            response = client.chat.completions.create(
                model='openai/gpt-oss-120b',
                messages=[{'role': 'user', 'content': prompt}],
                temperature=0.7,
            )
            raw = response.choices[0].message.content.strip()
            if '```' in raw:
                import re
                match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', raw, re.DOTALL)
                if match:
                    raw = match.group(1)
                else:
                    raw = raw.split('```')[1]
                    if raw.startswith('json'):
                        raw = raw[4:]
            raw = raw.strip()
            start = raw.find('{')
            end = raw.rfind('}')
            if start != -1 and end != -1:
                raw = raw[start:end+1]

            data = json.loads(raw)
            questions_created = []
            for q in data.get('questions', [])[:count]:
                idx = q.get('correct_index', 0)
                if len(q.get('choices', [])) != 4: continue
                
                new_q = TriviaQuestion.objects.create(
                    ar_target=target,
                    question=q['question'],
                    choices=q['choices'],
                    correct_index=idx,
                    explanation=q.get('explanation', ''),
                    status='pending',
                    generated_by=request.user
                )
                questions_created.append(new_q)
                
            serializer = TriviaQuestionAdminSerializer(questions_created, many=True)
            return Response({'message': f'Generated {len(questions_created)} pending questions.', 'questions': serializer.data})
        except Exception as e:
            return Response(
                {'error': f'AI generation failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class GenerateIconAITriviaView(APIView):
    """
    GET /api/qr/catch-icons/<icon_id>/ai-trivia/
    Generates 5 trivia questions about a cultural icon using Groq AI.
    """
    permission_classes = [IsReviewer]

    def get(self, request, icon_id):
        icon = get_object_or_404(CulturalIcon, pk=icon_id)
        
        try:
            count = int(request.GET.get('count', 5))
        except ValueError:
            count = 5

        client = Groq(api_key=settings.GROQ_API_KEY)

        prompt = f"""You are a cultural trivia generator for a Philippine tourism app called LAKBAY.

Generate exactly {count} multiple-choice trivia questions about this cultural icon from Zamboanga City:

Name: {icon.name}
About: {icon.about}
Cultural Significance: {icon.significance}
Tagline: {icon.tagline}

Rules:
- Each question must have exactly 4 choices
- Questions must be factual and based on the info above
- Vary the difficulty (mix easy, medium, hard)
- Do NOT repeat the same question type
- Return ONLY valid JSON, no markdown, no explanation

Required JSON format:
{{
  "questions": [
    {{
      "question": "Question text here?",
      "choices": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "correct_index": 0,
      "explanation": "Short explanation of the correct answer."
    }}
  ]
}}"""

        try:
            response = client.chat.completions.create(
                model='openai/gpt-oss-120b',
                messages=[{'role': 'user', 'content': prompt}],
                temperature=0.7,
            )
            raw = response.choices[0].message.content.strip()
            if '```' in raw:
                import re
                match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', raw, re.DOTALL)
                if match:
                    raw = match.group(1)
                else:
                    raw = raw.split('```')[1]
                    if raw.startswith('json'):
                        raw = raw[4:]
            raw = raw.strip()
            start = raw.find('{')
            end = raw.rfind('}')
            if start != -1 and end != -1:
                raw = raw[start:end+1]

            data = json.loads(raw)
            questions_created = []
            for q in data.get('questions', [])[:count]:
                idx = q.get('correct_index', 0)
                if len(q.get('choices', [])) != 4: continue
                
                new_q = TriviaQuestion.objects.create(
                    icon=icon,
                    question=q['question'],
                    choices=q['choices'],
                    correct_index=idx,
                    explanation=q.get('explanation', ''),
                    status='pending',
                    generated_by=request.user
                )
                questions_created.append(new_q)
                
            serializer = TriviaQuestionAdminSerializer(questions_created, many=True)
            return Response({'message': f'Generated {len(questions_created)} pending questions.', 'questions': serializer.data})
        except Exception as e:
            return Response(
                {'error': f'AI generation failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


def model_viewer_page(request):
    """Serves the 3-D model viewer HTML page for the mobile WebView.
    Query param: ?url=<glb_url>
    No authentication required — it's a static page, not an API endpoint.
    """
    model_url = request.GET.get('url', '').strip()
    if not model_url:
        return HttpResponseBadRequest('Missing ?url parameter')

    safe_url = escape(model_url)

    html = f"""<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no">
  <style>
    *{{margin:0;padding:0;box-sizing:border-box;}}
    html,body{{width:100%;height:100%;background:transparent;overflow:hidden;}}

    canvas{{position:absolute;top:0;left:0;width:100%!important;height:100%!important;}}

    .disc{{
      position:absolute;bottom:10%;left:50%;
      transform:translateX(-50%);
      width:120px;height:20px;
      background:radial-gradient(ellipse,rgba(233,30,140,0.45) 0%,transparent 70%);
      border-radius:50%;
      animation:discPulse 3s ease-in-out infinite;
      pointer-events:none;
      z-index:10;
    }}
    @keyframes discPulse{{
      0%,100%{{transform:translateX(-50%) scaleX(1);opacity:0.5;}}
      50%{{transform:translateX(-50%) scaleX(1.3);opacity:0.2;}}
    }}

    .ring{{
      position:absolute;bottom:10%;left:50%;
      border-radius:50%;border-style:solid;
      animation:ringPulse 3s ease-in-out infinite;
      pointer-events:none;
      z-index:10;
    }}
    .ring1{{width:130px;height:22px;border-width:2px;border-color:rgba(233,30,140,0.35);animation-delay:0s;}}
    .ring2{{width:165px;height:28px;border-width:1px;border-color:rgba(180,79,232,0.2);animation-delay:0.5s;}}
    @keyframes ringPulse{{
      0%,100%{{transform:translateX(-50%) scaleX(1);opacity:1;}}
      50%{{transform:translateX(-50%) scaleX(1.2);opacity:0.3;}}
    }}

    .particle{{
      position:absolute;top:50%;left:50%;
      width:5px;height:5px;
      background:#e91e8c;border-radius:50%;
      margin:-2.5px 0 0 -2.5px;
      animation:orbit linear infinite;
      pointer-events:none;
      z-index:10;
    }}
    @keyframes orbit{{
      from{{transform:rotate(var(--a)) translateX(var(--r)) scale(var(--s));opacity:var(--o);}}
      50%{{opacity:calc(var(--o)*0.3);}}
      to{{transform:rotate(calc(var(--a) + 360deg)) translateX(var(--r)) scale(var(--s));opacity:var(--o);}}
    }}
  </style>
</head>
<body>
  <div class="disc"></div>
  <div class="ring ring1"></div>
  <div class="ring ring2"></div>

  <script type="importmap">
  {{
    "imports": {{
      "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
    }}
  }}
  </script>

  <script type="module">
    import * as THREE from 'three';
    import {{ GLTFLoader }} from 'three/addons/loaders/GLTFLoader.js';

    // ── Renderer ──────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({{ antialias: true, alpha: true }});
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    // ── Scene / Camera ────────────────────────────────────────────────────────
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0.3, 2.8);

    // ── Lighting ──────────────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xffffff, 2.5));
    const sun = new THREE.DirectionalLight(0xffffff, 3.0);
    sun.position.set(4, 8, 6);
    scene.add(sun);
    const back = new THREE.DirectionalLight(0xffffff, 1.5);
    back.position.set(-4, 4, -4);
    scene.add(back);
    const fill = new THREE.DirectionalLight(0xe91e8c, 0.4);
    fill.position.set(0, -4, 4);
    scene.add(fill);

    // ── Load GLB ──────────────────────────────────────────────────────────────
    let model = null;
    let floatClock = 0;

    new GLTFLoader().load(
      '{safe_url}',
      (gltf) => {{
        model = gltf.scene;

        // Fix materials — ensure vertex colors and textures render correctly
        model.traverse((child) => {{
          if (child.isMesh) {{
            const mat = child.material;
            if (mat) {{
              mat.needsUpdate = true;
              if (child.geometry.attributes.color) mat.vertexColors = true;
            }}
          }}
        }});

        // Auto-fit to viewport (larger target size)
        const box    = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size   = box.getSize(new THREE.Vector3());
        const scale  = 2.4 / Math.max(size.x, size.y, size.z);
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));

        scene.add(model);

        if (window.ReactNativeWebView)
          window.ReactNativeWebView.postMessage(JSON.stringify({{type:'MODEL_LOADED'}}));
      }},
      undefined,
      () => {{
        if (window.ReactNativeWebView)
          window.ReactNativeWebView.postMessage(JSON.stringify({{type:'MODEL_ERROR'}}));
      }}
    );

    // ── CSS particles ─────────────────────────────────────────────────────────
    for (var i = 0; i < 30; i++) {{
      var p     = document.createElement('div');
      p.className = 'particle';
      var ang   = (i / 30) * 360;
      var rad   = (55 + Math.random() * 60).toFixed(0) + 'px';
      var dur   = (3  + Math.random() * 5 ).toFixed(2) + 's';
      var delay = (-Math.random() * 8     ).toFixed(2) + 's';
      var sc    = (0.5 + Math.random() * 0.9).toFixed(2);
      var op    = (0.35 + Math.random() * 0.65).toFixed(2);
      p.style.cssText = '--a:'+ang+'deg;--r:'+rad+';--s:'+sc+';--o:'+op+
        ';animation-duration:'+dur+';animation-delay:'+delay;
      document.body.appendChild(p);
    }}

    // ── Animate ───────────────────────────────────────────────────────────────
    const clock = new THREE.Clock();
    (function animate() {{
      requestAnimationFrame(animate);
      const dt = clock.getDelta();
      floatClock += dt;
      if (model) {{
        model.rotation.y += dt * 0.45;
        model.position.y  = Math.sin(floatClock * 1.1) * 0.12;
      }}
      renderer.render(scene, camera);
    }})();

    // ── Resize ────────────────────────────────────────────────────────────────
    window.addEventListener('resize', () => {{
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }});
  </script>
</body>
</html>"""

    response = HttpResponse(html, content_type='text/html; charset=utf-8')
    response['X-Frame-Options'] = 'ALLOWALL'
    response['Access-Control-Allow-Origin'] = '*'
    return response

from django.utils import timezone

class IconTriviaView(APIView):
    """Mobile endpoint to fetch approved trivia for a Catch icon"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, icon_id):
        icon = get_object_or_404(CulturalIcon, pk=icon_id)
        all_questions = list(TriviaQuestion.objects.filter(icon=icon, status='approved'))

        if not all_questions:
            all_questions = list(TriviaQuestion.objects.filter(icon=icon))

        if not all_questions:
            return Response({
                'icon_id': icon.id,
                'icon_name': icon.name,
                'questions': [],
                'message': 'No trivia questions available for this icon yet.'
            }, status=status.HTTP_200_OK)

        random.shuffle(all_questions)
        serializer = TriviaQuestionSerializer(all_questions, many=True)
        return Response({
            'icon_id': icon.id,
            'icon_name': icon.name,
            'questions': serializer.data,
        }, status=status.HTTP_200_OK)


class SubmitIconTriviaView(APIView):
    """Mobile endpoint to submit Catch trivia answers"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, icon_id):
        icon = get_object_or_404(CulturalIcon, pk=icon_id)
        answers = request.data.get('answers', [])

        if not answers:
            return Response({'error': 'answers list is required'}, status=status.HTTP_400_BAD_REQUEST)

        score = 0
        results = []

        for item in answers:
            question_id = item.get('question_id')
            choice_index = item.get('choice_index')

            try:
                q = TriviaQuestion.objects.get(pk=question_id, icon=icon)
                correct = (choice_index == q.correct_index)
                if correct: score += 1
                results.append({'question_id': question_id, 'correct': correct})
            except TriviaQuestion.DoesNotExist:
                results.append({'question_id': question_id, 'correct': False})

        total = len(answers)
        passed = total > 0 and (score / total) >= PASS_THRESHOLD

        if passed:
            request.user.__class__.objects.filter(pk=request.user.pk).update(xp=F('xp') + XP_PER_QUIZ)
            request.user.refresh_from_db(fields=['xp'])

        return Response({
            'score': score,
            'total': total,
            'passed': passed,
            'results': results,
            'xp_earned': XP_PER_QUIZ if passed else 0,
            'total_xp': request.user.xp,
        })


class TriviaReviewListView(APIView):
    """Tourist Guide dashboard - List pending quizzes"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in ['admin', 'tourist_guide']:
            return Response(status=status.HTTP_403_FORBIDDEN)
            
        pending = (
            TriviaQuestion.objects.filter(status='pending')
            .select_related('spot', 'icon', 'ar_target', 'generated_by', 'reviewed_by')
            .order_by('-updated_at')
        )
        serializer = TriviaQuestionAdminSerializer(pending, many=True)
        return Response(serializer.data)


class TriviaReviewActionView(APIView):
    """Tourist Guide dashboard - Approve/Reject/Edit a quiz"""
    permission_classes = [permissions.IsAuthenticated]

    def put(self, request, pk):
        if request.user.role not in ['admin', 'tourist_guide']:
            return Response(status=status.HTTP_403_FORBIDDEN)
            
        q = get_object_or_404(TriviaQuestion, pk=pk)
        
        action = request.data.get('action') # 'approve', 'reject', 'edit'
        if action not in ('approve', 'reject', 'edit'):
            return Response({'error': 'Invalid action'}, status=status.HTTP_400_BAD_REQUEST)

        # Approve/reject carry the reviewer's edits too, so they are saved with the decision.
        q.question = request.data.get('question', q.question)
        q.choices = request.data.get('choices', q.choices)
        q.correct_index = request.data.get('correct_index', q.correct_index)
        q.explanation = request.data.get('explanation', q.explanation)

        if action == 'edit':
            q.save()
            return Response(TriviaQuestionAdminSerializer(q).data)

        q.status = 'approved' if action == 'approve' else 'rejected'
        q.reviewed_by = request.user
        q.review_date = timezone.now()
        q.save()
        return Response({'status': q.status})


class LogActivityView(APIView):
    """
    Mobile endpoint to log user activities (catch, ar visit, etc.).
    POST /api/qr/log-activity/
    Body: {"activity_type": "catch"|"ar", "title": "caught Curacha Spirit in AR"}
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        activity_type = request.data.get('activity_type', 'scan')
        title = (request.data.get('title') or '').strip()
        if not title:
            return Response({'error': 'title is required'}, status=status.HTTP_400_BAD_REQUEST)

        # De-duplicate identical logs within 15 seconds
        cutoff = timezone.now() - datetime.timedelta(seconds=15)
        exists = UserActivityLog.objects.filter(
            user=request.user,
            activity_type=activity_type,
            title=title,
            created_at__gte=cutoff
        ).exists()

        if not exists:
            UserActivityLog.objects.create(
                user=request.user,
                activity_type=activity_type,
                title=title
            )

        return Response({'status': 'ok'})


COLLECTION_TITLE_NAME = re.compile(r'"(.+)"')


def _file_url(request, f):
    if not f:
        return None
    try:
        url = f.url
    except ValueError:
        return None
    return request.build_absolute_uri(url) if url.startswith('/') else url


class MyCollectionView(APIView):
    """
    The user's AR discoveries and caught models, rebuilt from their activity
    log so a collection survives logout, session expiry and reinstalls.
    Items are matched by the name quoted in the log title, e.g.
    'discovered "Name" in AR Exhibit' / 'caught "Name" in AR'.
    GET /api/qr/my-collection/ -> {"ar": [...], "catch": [...]}
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        logs = (UserActivityLog.objects
                .filter(user=request.user, activity_type__in=['ar', 'catch'])
                .order_by('created_at'))
        first_seen = {'ar': {}, 'catch': {}}
        for log in logs:
            m = COLLECTION_TITLE_NAME.search(log.title or '')
            if not m:
                continue
            name = m.group(1).strip()
            key = name.lower()
            if name and key not in first_seen[log.activity_type]:
                first_seen[log.activity_type][key] = (name, log.created_at)

        ar_by_name = {t.name.lower(): t for t in ARTarget.objects.select_related('spot')}
        icon_by_name = {i.name.lower(): i for i in CulturalIcon.objects.all()}
        spot_by_name = {s.name.lower(): s for s in CulturalSpot.objects.all()}

        ar_items = []
        for key, (name, when) in first_seen['ar'].items():
            t = ar_by_name.get(key)
            if t is None:
                continue
            ar_items.append({
                'id': t.id,
                'name': t.name,
                'building': t.building,
                'rarity': t.rarity,
                'slot_number': t.slot_number,
                'spot_name': t.spot.name if t.spot else '',
                'hint': t.hint or '',
                'model_3d': _file_url(request, t.model_3d),
                'source': 'ar',
                'date_collected': when.isoformat(),
            })

        catch_items = []
        for key, (name, when) in first_seen['catch'].items():
            icon = icon_by_name.get(key)
            spot = spot_by_name.get(key)
            if icon is None and spot is None:
                continue
            catch_items.append({
                'id': icon.id if icon else f'spot-icon-{spot.id}',
                'name': icon.name if icon else spot.name,
                'model_3d': _file_url(request, (icon.model_3d if icon and icon.model_3d else None) or (spot.model_3d if spot else None)),
                'color': icon.color if icon else '#10B981',
                'tagline': (icon.tagline if icon else '') or (spot.location_name if spot else ''),
                'date_caught': when.isoformat(),
            })

        return Response({'ar': ar_items, 'catch': catch_items})


class DashboardStatsView(APIView):
    """
    Admin-only endpoint that returns aggregated dashboard stats.
    GET /api/qr/dashboard-stats/
    """
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        from django.db.models import Count, Sum
        from accounts.models import CustomUser

        # ── Stat cards ──────────────────────────────────────────────────────
        total_users    = CustomUser.objects.filter(is_staff=False).count()
        total_qr_scans = QRMarker.objects.aggregate(t=Sum('scan_count'))['t'] or 0
        total_catches  = UserActivityLog.objects.filter(activity_type='catch').count()
        total_ar_visits = UserActivityLog.objects.filter(activity_type='ar').count() + QRScan.objects.count()

        from django.db.models.functions import Coalesce

        # ── Per-spot scan counts for bar chart ──────────────────────────────
        spot_scans = (
            CulturalSpot.objects
            .annotate(scan_total=Coalesce(Sum('qr_markers__scan_count'), 0))
            .values('id', 'name', 'is_featured', 'scan_total')
            .order_by('-scan_total', 'name')
        )
        spot_visits = [
            {
                'id': s['id'],
                'name': s['name'],
                'is_featured': s['is_featured'],
                'visits': s['scan_total'],
            }
            for s in spot_scans
        ]

        # ── Recent activity feed ───────────────────────────────────────────
        activity_logs = (
            UserActivityLog.objects
            .select_related('user')
            .order_by('-created_at')[:15]
        )
        activity = []
        for log in activity_logs:
            user_name = log.user.get_full_name() or log.user.username or log.user.email
            activity.append({
                'type': log.activity_type,
                'text': f"{user_name} {log.title}",
                'time': log.created_at.isoformat(),
            })

        # Backfill with QRScan if activity log has few items
        if len(activity) < 5:
            existing_times = {a['time'] for a in activity}
            recent_scans = (
                QRScan.objects
                .select_related('user', 'qr_marker__spot')
                .order_by('-scanned_at')[:10]
            )
            for scan in recent_scans:
                iso_time = scan.scanned_at.isoformat()
                if iso_time in existing_times:
                    continue
                spot_name = scan.qr_marker.spot.name if scan.qr_marker and scan.qr_marker.spot else 'Unknown Spot'
                user_name = scan.user.get_full_name() or scan.user.username or scan.user.email
                activity.append({
                    'type': 'scan',
                    'text': f'{user_name} scanned QR Code at {spot_name}',
                    'time': iso_time,
                })
            activity = sorted(activity, key=lambda x: x['time'], reverse=True)[:15]

        return Response({
            'total_users':     total_users,
            'total_qr_scans':  total_qr_scans,
            'total_catches':   total_catches,
            'total_ar_visits': total_ar_visits,
            'spot_visits':     spot_visits,
            'recent_activity': activity,
        })



VIDEO_FOLDER = 'lakbay/videos'
VIDEO_EAGER = 'f_mp4,q_auto,vc_h264'


class VideoUploadSignatureView(APIView):
    """Signs a direct browser-to-Cloudinary video upload so large files never pass through this server."""
    permission_classes = [IsAdminRole]

    def post(self, request):
        import time
        import cloudinary
        from cloudinary.utils import api_sign_request

        cfg = cloudinary.config()
        if not (cfg.cloud_name and cfg.api_key and cfg.api_secret):
            return Response({'error': 'Video uploads are not configured on the server.'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        params = {
            'timestamp': int(time.time()),
            'folder': VIDEO_FOLDER,
            'eager': VIDEO_EAGER,
            'eager_async': 'true',
        }
        return Response({
            **params,
            'signature': api_sign_request(params, cfg.api_secret),
            'api_key': cfg.api_key,
            'cloud_name': cfg.cloud_name,
            'upload_url': f'https://api.cloudinary.com/v1_1/{cfg.cloud_name}/video/upload',
        })
