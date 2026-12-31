from rest_framework import serializers
from .models import DeliveryAssignment, DeliveryPartner


class DeliveryPartnerSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    full_name = serializers.SerializerMethodField()
    email = serializers.CharField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    account_is_active = serializers.BooleanField(source='user.is_active', read_only=True)
    account_is_verified = serializers.BooleanField(source='user.is_verified', read_only=True)
    account_created_at = serializers.DateTimeField(source='user.date_joined', read_only=True)

    class Meta:
        model = DeliveryPartner
        fields = [
            'id', 'user', 'username', 'full_name', 'email', 'phone',
            'account_is_active', 'account_is_verified', 'account_created_at', 'gender',
            'vehicle_type', 'vehicle_number', 'license_number',
            'is_available', 'is_approved', 'current_lat', 'current_lng',
            'total_deliveries', 'total_earnings', 'rating', 'created_at',
        ]
        read_only_fields = ['id', 'user', 'total_deliveries', 'total_earnings', 'rating', 'created_at']

    def get_full_name(self, obj):
        return obj.user.get_full_name().strip() or obj.user.username


class DeliveryAssignmentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    restaurant_name = serializers.CharField(source='order.restaurant.name', read_only=True)
    restaurant_address = serializers.CharField(source='order.restaurant.address', read_only=True)
    restaurant_lat = serializers.DecimalField(source='order.restaurant.latitude', max_digits=9, decimal_places=6, read_only=True)
    restaurant_lng = serializers.DecimalField(source='order.restaurant.longitude', max_digits=9, decimal_places=6, read_only=True)
    customer_address = serializers.JSONField(source='order.delivery_address_snapshot', read_only=True)
    order_total = serializers.DecimalField(source='order.total_amount', max_digits=10, decimal_places=2, read_only=True)
    order_status = serializers.CharField(source='order.status', read_only=True)
    partner_name = serializers.CharField(source='partner.user.username', read_only=True)
    partner_gender = serializers.CharField(source='partner.gender', read_only=True)
    partner_vehicle = serializers.CharField(source='partner.vehicle_type', read_only=True)
    partner_vehicle_number = serializers.CharField(source='partner.vehicle_number', read_only=True)
    partner_rating = serializers.DecimalField(source='partner.rating', max_digits=3, decimal_places=2, read_only=True)

    class Meta:
        model = DeliveryAssignment
        fields = [
            'id', 'order', 'order_number', 'restaurant_name', 'restaurant_address',
            'restaurant_lat', 'restaurant_lng',
            'customer_address', 'order_total', 'order_status',
            'partner', 'partner_name', 'partner_gender', 'partner_vehicle',
            'partner_vehicle_number', 'partner_rating',
            'status', 'pickup_time', 'delivery_time',
            'delivery_fee_earned', 'tracking_mode', 'current_lat', 'current_lng',
            'route_progress', 'updated_at',
        ]
