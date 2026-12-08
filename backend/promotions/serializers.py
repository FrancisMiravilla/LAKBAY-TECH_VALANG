from rest_framework import serializers
from accounts.permissions import is_admin
from qr_scan.reviews import rounded_average
from . import lifecycle
from .models import Wallet, CoinBundle, UserPromotion, Transaction, AppSetting

class WalletSerializer(serializers.ModelSerializer):
    class Meta:
        model = Wallet
        fields = ['balance', 'updated_at']

class CoinBundleSerializer(serializers.ModelSerializer):
    class Meta:
        model = CoinBundle
        fields = ['id', 'name', 'description', 'coins_amount', 'price_php', 'image', 'is_active']

class UserPromotionSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    rating_avg = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    days_left = serializers.SerializerMethodField()
    renewal_due = serializers.SerializerMethodField()
    owner = serializers.SerializerMethodField()

    class Meta:
        model = UserPromotion
        fields = (
            'id', 'user_name', 'owner', 'spot_name', 'description',
            'image_file', 'image_file2', 'image_file3', 'model_3d_file', 'latitude', 'longitude',
            'is_place',
            'status', 'rejection_reason', 'created_at', 'updated_at',
            'rating_avg', 'rating_count', 'is_mine',
            'published_at', 'expires_at', 'reminder_sent_at', 'days_left', 'renewal_due',
        )
        read_only_fields = ['status', 'rejection_reason', 'published_at', 'expires_at', 'reminder_sent_at']

    def get_days_left(self, obj):
        return lifecycle.days_left(obj) if obj.status == 'PUBLISHED' else None

    def get_renewal_due(self, obj):
        """True when the owner should renew: expired, or inside the reminder window."""
        if obj.status == 'EXPIRED':
            return True
        left = self.get_days_left(obj)
        return left is not None and left <= self.context.setdefault(
            'reminder_days', lifecycle.setting('PROMOTION_REMINDER_DAYS'),
        )

    def get_rating_avg(self, obj):
        return rounded_average(getattr(obj, 'rating_avg', None))

    def get_rating_count(self, obj):
        return getattr(obj, 'rating_count', 0) or 0

    def get_is_mine(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return bool(user and user.is_authenticated and obj.user_id == user.id)

    def get_owner(self, obj):
        """Who posted the promotion. Admins only: the same serializer feeds the
        public promotions list, which must not expose users' emails."""
        request = self.context.get('request')
        if not is_admin(getattr(request, 'user', None)):
            return None
        u = obj.user
        photo = None
        if u.profile_photo:
            try:
                photo = u.profile_photo.url
            except ValueError:
                photo = None
        return {
            'id': u.id,
            'full_name': u.full_name or f"{u.first_name} {u.last_name}".strip(),
            'in_game_name': u.in_game_name or '',
            'email': u.email,
            'profile_photo': photo,
            'location': u.location or '',
            'visitor_type': u.visitor_type,
            'date_joined': u.date_joined,
            'is_active': u.is_active,
        }

    def get_user_name(self, obj):
        u = obj.user
        name = (u.full_name or f"{u.first_name} {u.last_name}").strip() or (u.in_game_name or '').strip()
        if name:
            return name
        # This also goes to the public promotions list, so only admins get the email.
        request = self.context.get('request')
        if is_admin(getattr(request, 'user', None)) and u.email:
            return u.email
        return 'LAKBAY Explorer'

class TransactionSerializer(serializers.ModelSerializer):
    bundle_name = serializers.CharField(source='bundle.name', read_only=True)
    
    class Meta:
        model = Transaction
        fields = ['id', 'bundle_name', 'amount_php', 'coins_to_add', 'status', 'created_at']

class AppSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppSetting
        fields = ['key', 'value', 'description']
