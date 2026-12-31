from decimal import Decimal
from rest_framework import serializers
from products.serializers import FoodItemSerializer
from .models import Cart, CartItem, Coupon, Order, OrderItem, Review


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = [
            'id', 'code', 'description', 'discount_type', 'discount_value',
            'min_order_amount', 'max_discount', 'valid_from', 'valid_until',
            'usage_limit', 'used_count', 'is_active',
        ]


class CartItemSerializer(serializers.ModelSerializer):
    food_item_detail = FoodItemSerializer(source='food_item', read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ['id', 'food_item', 'food_item_detail', 'quantity', 'special_instructions', 'line_total']

    def get_line_total(self, obj):
        return str((obj.food_item.effective_price * obj.quantity).quantize(Decimal('0.01')))


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    restaurant_name = serializers.CharField(source='restaurant.name', read_only=True)
    coupon_code = serializers.CharField(source='coupon.code', read_only=True)
    summary = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id', 'restaurant', 'restaurant_name', 'coupon', 'coupon_code', 'items', 'summary', 'updated_at']

    def get_summary(self, obj):
        items = obj.items.select_related('food_item').all()
        subtotal = sum((item.food_item.effective_price * item.quantity for item in items), Decimal('0.00'))
        delivery_fee = obj.restaurant.delivery_fee if (obj.restaurant and items) else Decimal('0.00')
        discount = obj.coupon.compute_discount(subtotal) if obj.coupon else Decimal('0.00')
        taxable = max(subtotal - discount, Decimal('0.00'))
        tax_amount = (taxable * Decimal('0.08')).quantize(Decimal('0.01'))
        total = (taxable + tax_amount + delivery_fee).quantize(Decimal('0.01'))
        return {
            'item_count': sum(i.quantity for i in items),
            'subtotal': str(subtotal.quantize(Decimal('0.01'))),
            'discount_amount': str(discount),
            'tax_amount': str(tax_amount),
            'delivery_fee': str(delivery_fee),
            'total_amount': str(total),
        }


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ['id', 'food_item', 'food_name', 'unit_price', 'quantity', 'total_price']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    restaurant_name = serializers.CharField(source='restaurant.name', read_only=True)
    restaurant_image = serializers.CharField(source='restaurant.image_url', read_only=True)
    restaurant_address = serializers.CharField(source='restaurant.address', read_only=True)
    restaurant_lat = serializers.DecimalField(source='restaurant.latitude', max_digits=9, decimal_places=6, read_only=True)
    restaurant_lng = serializers.DecimalField(source='restaurant.longitude', max_digits=9, decimal_places=6, read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_phone = serializers.CharField(source='customer.phone', read_only=True)
    customer_email = serializers.CharField(source='customer.email', read_only=True)
    payment_status = serializers.CharField(source='payment.status', read_only=True)
    payment_method = serializers.CharField(source='payment.method', read_only=True)
    payment_upi_id = serializers.SerializerMethodField()
    payment_upi_payee_name = serializers.SerializerMethodField()
    transaction_id = serializers.CharField(source='payment.transaction_id', read_only=True)
    delivery_status = serializers.CharField(source='delivery_assignment.status', read_only=True)
    tracking_mode = serializers.CharField(source='delivery_assignment.tracking_mode', read_only=True)
    route_progress = serializers.IntegerField(source='delivery_assignment.route_progress', read_only=True)
    driver_lat = serializers.DecimalField(
        source='delivery_assignment.current_lat', max_digits=9, decimal_places=6, read_only=True
    )
    driver_lng = serializers.DecimalField(
        source='delivery_assignment.current_lng', max_digits=9, decimal_places=6, read_only=True
    )
    driver_name = serializers.SerializerMethodField()
    driver_phone = serializers.CharField(source='delivery_assignment.partner.user.phone', read_only=True)
    driver_gender = serializers.CharField(source='delivery_assignment.partner.gender', read_only=True)
    driver_vehicle = serializers.CharField(source='delivery_assignment.partner.vehicle_type', read_only=True)
    driver_vehicle_number = serializers.CharField(source='delivery_assignment.partner.vehicle_number', read_only=True)
    driver_rating = serializers.DecimalField(
        source='delivery_assignment.partner.rating', max_digits=3, decimal_places=2, read_only=True
    )

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'customer', 'customer_name', 'customer_phone', 'customer_email',
            'restaurant', 'restaurant_name', 'restaurant_image', 'restaurant_address',
            'restaurant_lat', 'restaurant_lng',
            'address', 'delivery_address_snapshot', 'status',
            'subtotal', 'tax_amount', 'delivery_fee', 'discount_amount', 'total_amount',
            'coupon', 'special_instructions', 'estimated_delivery_mins',
            'items', 'payment_status', 'payment_method', 'transaction_id',
            'payment_upi_id',
            'payment_upi_payee_name',
            'delivery_status', 'tracking_mode', 'route_progress',
            'driver_lat', 'driver_lng', 'driver_name', 'driver_phone', 'driver_gender',
            'driver_vehicle', 'driver_vehicle_number', 'driver_rating',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'order_number', 'customer', 'created_at', 'updated_at']

    def get_customer_name(self, obj):
        full = f"{obj.customer.first_name} {obj.customer.last_name}".strip()
        return full or obj.customer.username

    def get_payment_upi_id(self, obj):
        payment = getattr(obj, 'payment', None)
        if payment and payment.method == 'upi_direct':
            return payment.gateway_response.get('payee_vpa')
        return None

    def get_payment_upi_payee_name(self, obj):
        payment = getattr(obj, 'payment', None)
        if payment and payment.method == 'upi_direct':
            return payment.gateway_response.get('payee_name')
        return None

    def get_driver_name(self, obj):
        assignment = getattr(obj, 'delivery_assignment', None)
        if assignment and assignment.partner:
            u = assignment.partner.user
            return f"{u.first_name} {u.last_name}".strip() or u.username
        return None


class ReviewSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    restaurant_name = serializers.CharField(source='restaurant.name', read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'user', 'username', 'restaurant', 'restaurant_name', 'food_item', 'order', 'rating', 'comment', 'created_at']
        read_only_fields = ['id', 'user', 'created_at']

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value
