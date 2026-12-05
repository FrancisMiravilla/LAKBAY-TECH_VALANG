from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .reports import ReportsView
from .views import (
    ValidateQRView, UserQRScansView,
    CulturalSpotViewSet, QRMarkerViewSet, TriviaQuestionViewSet,
    SpotTriviaView, SubmitTriviaView, GenerateAITriviaView,
    CulturalIconViewSet, GenerateIconAITriviaView, GenerateARAITriviaView,
    IconTriviaView, SubmitIconTriviaView,
    TriviaReviewListView, TriviaReviewActionView,
    ARTargetViewSet, MilestoneBadgeViewSet,
    DashboardStatsView, LogActivityView, MyCollectionView, PublicMapView,
    SpotReviewView, QuizCompletionView, VideoUploadSignatureView, TriviaCheckView,
)

router = DefaultRouter()
router.register(r'spots', CulturalSpotViewSet, basename='spots')
router.register(r'markers', QRMarkerViewSet, basename='markers')
router.register(r'trivia-questions', TriviaQuestionViewSet, basename='trivia-questions')
router.register(r'catch-icons', CulturalIconViewSet, basename='catch-icons')
router.register(r'ar-targets', ARTargetViewSet, basename='ar-targets')
router.register(r'milestones', MilestoneBadgeViewSet, basename='milestones')

urlpatterns = [
    path('', include(router.urls)),
    path('public-map/', PublicMapView.as_view(), name='qr_public_map'),
    path('validate/', ValidateQRView.as_view(), name='qr_validate'),
    path('video-upload-signature/', VideoUploadSignatureView.as_view(), name='qr_video_upload_signature'),
    path('my-scans/', UserQRScansView.as_view(), name='qr_my_scans'),
    path('my-collection/', MyCollectionView.as_view(), name='qr_my_collection'),
    
    # Spot Trivia (QR/AR)
    path('spots/<int:pk>/reviews/', SpotReviewView.as_view(), name='spot_reviews'),
    path('spots/<int:spot_id>/trivia/', SpotTriviaView.as_view(), name='spot_trivia'),
    path('spots/<int:spot_id>/trivia/complete/', QuizCompletionView.as_view(), name='spot_trivia_complete'),
    path('spots/<int:spot_id>/trivia/submit/', SubmitTriviaView.as_view(), name='spot_trivia_submit'),
    path('spots/<int:spot_id>/ai-trivia/', GenerateAITriviaView.as_view(), name='spot_ai_trivia'),
    
    
    # Catch Icon Trivia
    path('catch-icons/<int:icon_id>/trivia/', IconTriviaView.as_view(), name='icon_trivia'),
    path('catch-icons/<int:icon_id>/trivia/submit/', SubmitIconTriviaView.as_view(), name='icon_trivia_submit'),
    path('catch-icons/<int:icon_id>/ai-trivia/', GenerateIconAITriviaView.as_view(), name='icon_ai_trivia'),

    # AR Target Trivia
    path('ar-targets/<int:target_id>/ai-trivia/', GenerateARAITriviaView.as_view(), name='ar_ai_trivia'),
    
    # Tourist Guide Review
    path('trivia/<int:pk>/check/', TriviaCheckView.as_view(), name='trivia_check'),
    path('trivia-review/', TriviaReviewListView.as_view(), name='trivia_review_list'),
    path('trivia-review/<int:pk>/', TriviaReviewActionView.as_view(), name='trivia_review_action'),

    # Admin Dashboard Stats & Activity Logging
    path('dashboard-stats/', DashboardStatsView.as_view(), name='dashboard_stats'),
    path('reports/', ReportsView.as_view(), name='reports'),
    path('log-activity/', LogActivityView.as_view(), name='log_activity'),
]

