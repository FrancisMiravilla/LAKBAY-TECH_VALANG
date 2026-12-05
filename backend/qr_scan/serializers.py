import base64
import uuid
from django.core.files.base import ContentFile
from rest_framework import serializers
from .models import CulturalSpot, QRMarker, QRScan, TriviaQuestion, TriviaAttempt, CulturalIcon, ARTarget, MilestoneBadge
from .glb_utils import strip_incompatible_extensions
from .reviews import rounded_average, latest_comment
class Base64ImageField(serializers.ImageField):
    def to_internal_value(self, data):
        if isinstance(data, str) and data.startswith('data:image'):
            format, imgstr = data.split(';base64,') 
            ext = format.split('/')[-1]
            data = ContentFile(base64.b64decode(imgstr), name=f"{uuid.uuid4().hex}.{ext}")
        return super().to_internal_value(data)

MAX_MODEL_MB = 15
MAX_MODEL_BYTES = MAX_MODEL_MB * 1024 * 1024


class Base64FileField(serializers.FileField):
    def to_internal_value(self, data):
        if isinstance(data, str) and data.startswith('data:'):
            # Format: data:<mime_type>;base64,<data>
            format, filestr = data.split(';base64,')
            ext = 'glb'
            raw = base64.b64decode(filestr)
            if len(raw) > MAX_MODEL_BYTES:
                raise serializers.ValidationError(
                    f"3D model is too large ({len(raw) / 1024 / 1024:.1f} MB). The limit is {MAX_MODEL_MB} MB per model."
                )
            # Strip glTF material extensions Viro's mobile AR loader can't parse
            raw = strip_incompatible_extensions(raw)
            if raw.startswith(b'BLENDER'):
                raise serializers.ValidationError(
                    "Invalid 3D model: This file is a Blender project (.blend). Please open Blender and go to File > Export > glTF 2.0 (.glb) and upload the exported .glb file."
                )
            if not raw.startswith(b'glTF'):
                raise serializers.ValidationError(
                    "Invalid 3D model format: File must be an exported glTF 2.0 binary (.glb) model."
                )
            data = ContentFile(raw, name=f"{uuid.uuid4().hex}.{ext}")
        return super().to_internal_value(data)


class CulturalSpotSerializer(serializers.ModelSerializer):
    image = Base64ImageField(required=False, allow_null=True)
    image2 = Base64ImageField(required=False, allow_null=True)
    image3 = Base64ImageField(required=False, allow_null=True)
    model_3d = Base64FileField(required=False, allow_null=True)
    rating_avg = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    latest_comment = serializers.SerializerMethodField()

    class Meta:
        model = CulturalSpot
        fields = '__all__'

    def get_rating_avg(self, obj):
        return rounded_average(getattr(obj, 'rating_avg', None))

    def get_rating_count(self, obj):
        return getattr(obj, 'rating_count', 0) or 0

    def get_latest_comment(self, obj):
        return latest_comment(obj)

    def validate_video_url(self, value):
        value = (value or '').strip()
        if value and not value.lower().startswith(('https://', 'http://')):
            raise serializers.ValidationError("The video link must start with https://")
        if any(ch in value for ch in '<>"\'`\\') or any(ch.isspace() for ch in value):
            raise serializers.ValidationError("The video link contains characters that are not allowed.")
        return value


class QRMarkerSerializer(serializers.ModelSerializer):
    spot = CulturalSpotSerializer(read_only=True)
    spot_id = serializers.PrimaryKeyRelatedField(
        queryset=CulturalSpot.objects.all(), source='spot', write_only=True
    )

    class Meta:
        model = QRMarker
        fields = ('id', 'qr_code_string', 'spot', 'spot_id', 'bonus_creature', 'unlock_type', 'is_active', 'scan_count', 'created_at')


class QRScanSerializer(serializers.ModelSerializer):
    class Meta:
        model = QRScan
        fields = ('id', 'qr_marker', 'scanned_at')


class TriviaQuestionSerializer(serializers.ModelSerializer):
    """Mobile trivia serializer. The answer and explanation stay on the server
    (see TriviaCheckView) so they can't be read from the network traffic."""
    class Meta:
        model = TriviaQuestion
        fields = ('id', 'question', 'choices')


class TriviaQuestionAdminSerializer(serializers.ModelSerializer):
    """Admin/Guide-only — includes correct_index and workflow fields."""
    spot_id = serializers.PrimaryKeyRelatedField(
        queryset=CulturalSpot.objects.all(), source='spot', write_only=True, required=False, allow_null=True
    )
    spot_name = serializers.CharField(source='spot.name', read_only=True)
    icon_id = serializers.PrimaryKeyRelatedField(
        queryset=CulturalIcon.objects.all(), source='icon', write_only=True, required=False, allow_null=True
    )
    icon_name = serializers.CharField(source='icon.name', read_only=True)
    ar_target_id = serializers.PrimaryKeyRelatedField(
        queryset=ARTarget.objects.all(), source='ar_target', write_only=True, required=False, allow_null=True
    )
    ar_target_name = serializers.CharField(source='ar_target.name', read_only=True)
    generated_by_name = serializers.CharField(source='generated_by.full_name', read_only=True)
    reviewed_by_name = serializers.CharField(source='reviewed_by.full_name', read_only=True)

    class Meta:
        model = TriviaQuestion
        fields = (
            'id', 'spot_id', 'spot_name', 'icon_id', 'icon_name', 'ar_target_id', 'ar_target_name',
            'question', 'choices', 'correct_index', 'explanation',
            'status', 'generated_by', 'generated_by_name', 
            'reviewed_by', 'reviewed_by_name', 'review_date', 'updated_at'
        )


class TriviaAttemptSerializer(serializers.ModelSerializer):
    spot_name = serializers.CharField(source='spot.name', read_only=True)

    class Meta:
        model = TriviaAttempt
        fields = '__all__'



class CulturalIconSerializer(serializers.ModelSerializer):
    model_3d = Base64FileField(required=False, allow_null=True)

    class Meta:
        model = CulturalIcon
        fields = '__all__'


class PublicMapSpotSerializer(serializers.ModelSerializer):
    """Read-only spot fields the public landing-page map needs."""

    class Meta:
        model = CulturalSpot
        fields = [
            'id', 'name', 'description', 'location_name', 'latitude', 'longitude',
            'feature_types', 'required_level', 'model_3d', 'image',
        ]
        read_only_fields = fields


class PublicMapIconSerializer(serializers.ModelSerializer):
    class Meta:
        model = CulturalIcon
        fields = ['id', 'name', 'model_3d']
        read_only_fields = fields


class ARTargetSerializer(serializers.ModelSerializer):
    spot_id = serializers.PrimaryKeyRelatedField(
        queryset=CulturalSpot.objects.all(), source='spot', write_only=True, required=False, allow_null=True
    )
    spot_name = serializers.CharField(source='spot.name', read_only=True, allow_null=True, default=None)
    image = Base64ImageField(required=False, allow_null=True)
    model_3d = Base64FileField(required=False, allow_null=True)

    class Meta:
        model = ARTarget
        fields = (
            'id', 'name', 'description', 'building', 'slot_number',
            'rarity', 'hint', 'is_object', 'image', 'model_3d',
            'spot_id', 'spot_name', 'created_at',
        )


class MilestoneBadgeSerializer(serializers.ModelSerializer):
    badge_image = Base64ImageField(required=False, allow_null=True)

    class Meta:
        model = MilestoneBadge
        fields = (
            'id', 'name', 'tagline', 'tier', 'min_xp', 'max_xp',
            'icon', 'color', 'badge_image', 'created_at'
        )
