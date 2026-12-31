from decimal import Decimal
import uuid
from django.conf import settings
from django.db import transaction
from django.db.models import Avg, Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.models import Address
from accounts.permissions import IsAdminRole
from analytics.models import Notification
from delivery.models import DeliveryAssignment
from payments.models import Payment, Transaction
from payments.razorpay import (
    RazorpayError,
    capture_razorpay_payment,
    create_razorpay_order,
    fetch_razorpay_payment,
    verify_checkout_signature,
)
from payments.refunds import request_payment_refund
from products.models import FoodItem, Inventory
from .models import Cart, CartItem, Coupon, Order, OrderItem, Review
from .serializers import CartSerializer, CouponSerializer, OrderSerializer, ReviewSerializer

MAX_CART_ITEM_QUANTITY = 1_000_000_000
MAX_ORDER_AMOUNT = Decimal('99999999.99')


def _parse_cart_quantity(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().isdecimal():
        return int(value.strip())
    return None


def _finalize_paid_order(
    order,
    payment,
    user,
    gateway_payment_id=None,
    payment_status_marker='simulated',
    confirmation_details=None,
):
    order_items = list(order.items.select_related('food_item'))
    food_ids = [item.food_item_id for item in order_items if item.food_item_id]
    locked_food = {
        food.pk: food
        for food in FoodItem.objects.select_for_update().filter(pk__in=food_ids)
    }
    for item in order_items:
        food = locked_food.get(item.food_item_id)
        if food is None or food.stock_quantity < item.quantity:
            return f'Not enough stock remains for {item.food_name}. Contact support before retrying payment.'
    for item in order_items:
        food = locked_food[item.food_item_id]
        food.stock_quantity -= item.quantity
        food.save(update_fields=['stock_quantity'])

    payment.status = 'completed'
    if gateway_payment_id:
        payment.gateway_response = {
            **payment.gateway_response,
            'razorpay_payment_id': gateway_payment_id,
            'status': 'captured',
        }
    else:
        payment.gateway_response = {**payment.gateway_response, **(confirmation_details or {})}
        if payment.method == 'upi_sandbox':
            payment.gateway_response['demo_reference'] = f"DEMO-{uuid.uuid4().hex[:10].upper()}"
        payment.gateway_response['status'] = payment_status_marker
    payment.save(update_fields=['status', 'gateway_response'])
    payment.transactions.filter(transaction_type='charge').update(status='completed')

    if order.coupon:
        order.coupon.used_count += 1
        order.coupon.save(update_fields=['used_count'])

    DeliveryAssignment.objects.get_or_create(
        order=order,
        defaults={
            'status': 'pending',
            'delivery_fee_earned': max(order.delivery_fee, Decimal('3.00')),
            'tracking_mode': 'simulated',
            'current_lat': order.restaurant.latitude,
            'current_lng': order.restaurant.longitude,
            'route_progress': 5,
        },
    )
    Notification.objects.create(
        user=user,
        title=f'Order {order.order_number} Placed',
        message=f'Your order from {order.restaurant.name} has been received.',
        notification_type='order',
        link=f'/track/{order.id}',
    )
    Notification.objects.create(
        user=order.restaurant.owner,
        title=f'New Order {order.order_number}',
        message=f'New ₹{order.total_amount} order received from {user.username}.',
        notification_type='order',
        link='/restaurant-dashboard',
    )

    cart = Cart.objects.filter(user=user).first()
    if cart:
        current_items = sorted(cart.items.values_list('food_item_id', 'quantity'))
        purchased_items = sorted((item.food_item_id, item.quantity) for item in order_items)
        if current_items == purchased_items:
            cart.items.all().delete()
            cart.restaurant = None
            cart.coupon = None
            cart.save(update_fields=['restaurant', 'coupon', 'updated_at'])
    return None


class CouponViewSet(viewsets.ModelViewSet):
    serializer_class = CouponSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'validate_code'):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        if self.request.user.is_authenticated and self.request.user.role == 'admin':
            return Coupon.objects.all().order_by('-id')
        return Coupon.objects.filter(is_active=True).order_by('-id')

    @action(detail=False, methods=['post'])
    def validate_code(self, request):
        code = (request.data.get('code') or '').strip().upper()
        subtotal = Decimal(str(request.data.get('subtotal', '0')))
        try:
            coupon = Coupon.objects.get(code__iexact=code, is_active=True)
        except Coupon.DoesNotExist:
            return Response({'detail': 'Invalid or expired coupon code.'}, status=status.HTTP_404_NOT_FOUND)
        discount = coupon.compute_discount(subtotal)
        if discount <= 0:
            return Response(
                {'detail': f'Minimum order of ₹{coupon.min_order_amount} required for this coupon.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({'coupon': CouponSerializer(coupon).data, 'discount_amount': str(discount)})


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_cart(self, user):
        cart, _ = Cart.objects.get_or_create(user=user)
        return cart

    def get(self, request):
        cart = self._get_cart(request.user)
        return Response(CartSerializer(cart).data)

    def post(self, request):
        quantity = _parse_cart_quantity(request.data.get('quantity', 1))
        if quantity is None or quantity < 1 or quantity > MAX_CART_ITEM_QUANTITY:
            return Response(
                {'detail': f'Quantity must be a whole number from 1 to {MAX_CART_ITEM_QUANTITY:,}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cart = self._get_cart(request.user)
        food_id = request.data.get('food_item_id')
        instructions = request.data.get('special_instructions', '')
        replace_cart = bool(request.data.get('replace_cart', False))

        try:
            food = FoodItem.objects.select_related('restaurant').get(pk=food_id, is_available=True)
        except FoodItem.DoesNotExist:
            return Response({'detail': 'Food item not available.'}, status=status.HTTP_404_NOT_FOUND)

        if cart.restaurant and cart.restaurant != food.restaurant and cart.items.exists():
            if not replace_cart:
                return Response(
                    {
                        'detail': f'Your cart contains items from {cart.restaurant.name}. Clear cart to order from {food.restaurant.name}?',
                        'requires_replace': True,
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            cart.items.all().delete()
            cart.coupon = None

        item = cart.items.filter(food_item=food).first()
        if item and item.quantity + quantity > MAX_CART_ITEM_QUANTITY:
            return Response(
                {'detail': f'You can add up to {MAX_CART_ITEM_QUANTITY:,} units of one product.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cart.restaurant = food.restaurant
        cart.save()

        item, created = CartItem.objects.get_or_create(cart=cart, food_item=food, defaults={'quantity': quantity, 'special_instructions': instructions})
        if not created:
            item.quantity += quantity
            if instructions:
                item.special_instructions = instructions
            item.save()

        return Response(CartSerializer(cart).data)

    def patch(self, request):
        cart = self._get_cart(request.user)
        item_id = request.data.get('item_id')
        quantity = _parse_cart_quantity(request.data.get('quantity', 1))
        if quantity is None or quantity > MAX_CART_ITEM_QUANTITY:
            return Response(
                {'detail': f'Quantity must be a whole number no greater than {MAX_CART_ITEM_QUANTITY:,}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            item = CartItem.objects.get(pk=item_id, cart=cart)
        except CartItem.DoesNotExist:
            return Response({'detail': 'Cart item not found.'}, status=status.HTTP_404_NOT_FOUND)

        if quantity <= 0:
            item.delete()
            if not cart.items.exists():
                cart.restaurant = None
                cart.coupon = None
                cart.save()
        else:
            item.quantity = quantity
            item.save()
        return Response(CartSerializer(cart).data)

    def delete(self, request):
        cart = self._get_cart(request.user)
        item_id = request.query_params.get('item_id')
        if item_id:
            CartItem.objects.filter(pk=item_id, cart=cart).delete()
            if not cart.items.exists():
                cart.restaurant = None
                cart.coupon = None
                cart.save()
        else:
            cart.items.all().delete()
            cart.restaurant = None
            cart.coupon = None
            cart.save()
        return Response(CartSerializer(cart).data)


class CartCouponView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        code = (request.data.get('code') or '').strip().upper()
        if not code:
            cart.coupon = None
            cart.save()
            return Response(CartSerializer(cart).data)
        try:
            coupon = Coupon.objects.get(code__iexact=code, is_active=True)
        except Coupon.DoesNotExist:
            return Response({'detail': 'Invalid coupon code.'}, status=status.HTTP_404_NOT_FOUND)
        subtotal = sum((i.food_item.effective_price * i.quantity for i in cart.items.select_related('food_item')), Decimal('0.00'))
        if coupon.compute_discount(subtotal) <= 0:
            return Response({'detail': f'Coupon requires minimum order of ₹{coupon.min_order_amount}.'}, status=status.HTTP_400_BAD_REQUEST)
        cart.coupon = coupon
        cart.save()
        return Response(CartSerializer(cart).data)


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.select_related(
            'customer', 'restaurant', 'payment', 'delivery_assignment', 'delivery_assignment__partner__user'
        ).prefetch_related('items')
        scope = self.request.query_params.get('scope')
        if user.role == 'admin' or user.is_superuser:
            if scope != 'mine':
                return qs
        if user.role == 'restaurant' and scope == 'restaurant':
            return qs.filter(restaurant__owner=user).filter(
                Q(payment__status='completed') | Q(payment__method='cod')
            )
        return qs.filter(customer=user).filter(
            Q(payment__status='completed')
            | Q(payment__method='cod')
            | Q(payment__method='upi_direct', payment__status='pending')
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        items = list(cart.items.select_related('food_item', 'food_item__restaurant'))
        if not items or not cart.restaurant:
            return Response({'detail': 'Your cart is empty.'}, status=status.HTTP_400_BAD_REQUEST)
        for item in items:
            if item.food_item.stock_quantity < item.quantity:
                return Response(
                    {'detail': f'Not enough stock remains for {item.food_item.name}. Reduce the quantity and try again.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        address_id = request.data.get('address_id')
        address_snapshot = request.data.get('delivery_address')
        address_obj = None
        if address_id:
            try:
                address_obj = Address.objects.get(pk=address_id, user=request.user)
                address_snapshot = {
                    'label': address_obj.label,
                    'street_address': address_obj.street_address,
                    'apartment': address_obj.apartment,
                    'city': address_obj.city,
                    'postal_code': address_obj.postal_code,
                    'latitude': str(address_obj.latitude),
                    'longitude': str(address_obj.longitude),
                }
            except Address.DoesNotExist:
                return Response({'detail': 'Selected address not found.'}, status=status.HTTP_404_NOT_FOUND)
        elif not address_snapshot:
            return Response({'detail': 'Delivery address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        subtotal = sum((i.food_item.effective_price * i.quantity for i in items), Decimal('0.00'))
        discount = cart.coupon.compute_discount(subtotal) if cart.coupon else Decimal('0.00')
        delivery_fee = cart.restaurant.delivery_fee
        taxable = max(subtotal - discount, Decimal('0.00'))
        tax_amount = (taxable * Decimal('0.08')).quantize(Decimal('0.01'))
        total_amount = (taxable + tax_amount + delivery_fee).quantize(Decimal('0.01'))
        item_totals = [
            (item.food_item.effective_price * item.quantity).quantize(Decimal('0.01'))
            for item in items
        ]
        if (
            subtotal > MAX_ORDER_AMOUNT
            or discount > MAX_ORDER_AMOUNT
            or tax_amount > MAX_ORDER_AMOUNT
            or total_amount > MAX_ORDER_AMOUNT
            or delivery_fee > Decimal('999999.99')
            or any(item_total > MAX_ORDER_AMOUNT for item_total in item_totals)
        ):
            return Response(
                {'detail': 'This cart total is above the maximum amount the ordering system can process.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment_method = request.data.get('payment_method', 'gpay')
        razorpay_order = None
        if payment_method == 'upi_sandbox' and not (
            settings.DEBUG and settings.PAYMENT_DEMO_MODE
        ):
            return Response(
                {'detail': 'Demo payment is disabled.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if payment_method == 'upi_direct' and not (
            settings.DIRECT_UPI_QR_ENABLED and settings.DIRECT_UPI_ID
        ):
            return Response(
                {'detail': 'Direct UPI checkout is not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if payment_method == 'upi_qr':
            receipt = f'zc-{uuid.uuid4().hex[:20]}'
            try:
                razorpay_order = create_razorpay_order(
                    int(total_amount * 100),
                    receipt,
                    request.user.id,
                )
            except RazorpayError:
                if not settings.DEBUG:
                    return Response(
                        {'detail': 'Secure UPI checkout is unavailable. Check Razorpay configuration and try again.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
                razorpay_order = None

        order = Order.objects.create(
            customer=request.user,
            restaurant=cart.restaurant,
            address=address_obj,
            delivery_address_snapshot=address_snapshot,
            status='pending',
            subtotal=subtotal,
            tax_amount=tax_amount,
            delivery_fee=delivery_fee,
            discount_amount=discount,
            total_amount=total_amount,
            coupon=cart.coupon,
            special_instructions=request.data.get('special_instructions', ''),
            estimated_delivery_mins=cart.restaurant.delivery_time_mins,
        )

        for ci in items:
            unit_price = ci.food_item.effective_price
            OrderItem.objects.create(
                order=order,
                food_item=ci.food_item,
                food_name=ci.food_item.name,
                unit_price=unit_price,
                quantity=ci.quantity,
                total_price=(unit_price * ci.quantity).quantize(Decimal('0.01')),
            )
            if payment_method not in ('upi_qr', 'upi_sandbox', 'upi_direct') and ci.food_item.stock_quantity >= ci.quantity:
                ci.food_item.stock_quantity -= ci.quantity
                ci.food_item.save(update_fields=['stock_quantity'])

        if cart.coupon and payment_method not in ('upi_qr', 'upi_sandbox', 'upi_direct'):
            cart.coupon.used_count += 1
            cart.coupon.save(update_fields=['used_count'])

        payment_status = 'pending' if payment_method in ('cod', 'upi_sandbox', 'upi_direct') or (payment_method == 'upi_qr' and razorpay_order is not None) else 'completed'
        payment_meta = request.data.get('payment_meta') or {}
        if payment_method == 'upi_qr' and razorpay_order is not None:
            safe_meta = {'mode': 'razorpay', 'razorpay_order_id': razorpay_order['order_id']}
        elif payment_method == 'upi_qr':
            safe_meta = {'mode': 'sandbox_qr', 'qr_ref': f"UPIQR-{uuid.uuid4().hex[:8].upper()}"}
        elif payment_method == 'upi_sandbox':
            safe_meta = {'mode': 'demo'}
        elif payment_method == 'upi_direct':
            safe_meta = {
                'mode': 'direct_upi',
                'payee_vpa': settings.DIRECT_UPI_ID,
                'payee_name': settings.DIRECT_UPI_PAYEE_NAME,
            }
        else:
            safe_meta = {
                'mode': 'sandbox',
                'token': f"tok_sandbox_{uuid.uuid4().hex[:10]}",
                'note': 'Sandbox gateway — no card details stored',
            }
        if payment_method == 'gpay' and payment_meta.get('upi_id'):
            safe_meta['upi_id'] = str(payment_meta['upi_id'])[:60]
        elif payment_method in ('card', 'sandbox_card') and payment_meta.get('card_network'):
            safe_meta['card_network'] = str(payment_meta['card_network'])[:30]

        payment_obj = Payment.objects.create(
            order=order,
            user=request.user,
            amount=total_amount,
            method=payment_method,
            status=payment_status,
            currency='INR',
            gateway_response=safe_meta,
        )
        Transaction.objects.create(
            payment=payment_obj,
            order=order,
            user=request.user,
            transaction_type='charge',
            amount=total_amount,
            status=payment_status,
            notes=f'Order {order.order_number} ({payment_method})',
            currency='INR',
        )

        if (payment_method == 'upi_qr' and razorpay_order is not None) or payment_method in ('upi_sandbox', 'upi_direct'):
            response_data = OrderSerializer(order).data
            if payment_method == 'upi_qr':
                response_data['razorpay'] = razorpay_order
            elif payment_method == 'upi_sandbox':
                response_data['demo_payment'] = True
            else:
                response_data['direct_upi'] = {
                    'upi_id': settings.DIRECT_UPI_ID,
                    'payee_name': settings.DIRECT_UPI_PAYEE_NAME,
                    'amount': str(total_amount),
                }
            return Response(response_data, status=status.HTTP_201_CREATED)

        DeliveryAssignment.objects.create(
            order=order,
            status='pending',
            delivery_fee_earned=max(delivery_fee, Decimal('3.00')),
            tracking_mode='simulated',
            current_lat=cart.restaurant.latitude,
            current_lng=cart.restaurant.longitude,
            route_progress=5,
        )

        Notification.objects.create(
            user=request.user,
            title=f'Order {order.order_number} Placed',
            message=f'Your order from {cart.restaurant.name} has been received.',
            notification_type='order',
            link=f'/track/{order.id}',
        )
        Notification.objects.create(
            user=cart.restaurant.owner,
            title=f'New Order {order.order_number}',
            message=f'New ₹{total_amount} order received from {request.user.username}.',
            notification_type='order',
            link='/restaurant-dashboard',
        )

        cart.items.all().delete()
        cart.restaurant = None
        cart.coupon = None
        cart.save()

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def verify_payment(self, request, pk=None):
        order = Order.objects.select_for_update().filter(pk=pk, customer=request.user).first()
        if order is None:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            payment = Payment.objects.select_for_update().get(order=order, user=request.user)
        except Payment.DoesNotExist:
            return Response({'detail': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        if payment.method != 'upi_qr':
            return Response({'detail': 'This order does not use Razorpay UPI.'}, status=status.HTTP_400_BAD_REQUEST)
        if order.status == 'cancelled':
            return Response({'detail': 'This order was cancelled and cannot be paid.'}, status=status.HTTP_400_BAD_REQUEST)

        gateway_order_id = payment.gateway_response.get('razorpay_order_id')
        gateway_payment_id = str(request.data.get('razorpay_payment_id', ''))
        supplied_order_id = str(request.data.get('razorpay_order_id', ''))
        signature = str(request.data.get('razorpay_signature', ''))
        if not gateway_payment_id or not supplied_order_id or not signature:
            return Response({'detail': 'Razorpay payment details are incomplete.'}, status=status.HTTP_400_BAD_REQUEST)
        if supplied_order_id != gateway_order_id:
            return Response({'detail': 'Razorpay order does not match this checkout.'}, status=status.HTTP_400_BAD_REQUEST)
        if payment.status == 'completed':
            if payment.gateway_response.get('razorpay_payment_id') == gateway_payment_id:
                return Response(OrderSerializer(order).data)
            return Response({'detail': 'This order has already been paid.'}, status=status.HTTP_409_CONFLICT)
        if payment.status != 'pending' or not verify_checkout_signature(
            gateway_order_id,
            gateway_payment_id,
            signature,
        ):
            return Response({'detail': 'Razorpay payment signature is invalid.'}, status=status.HTTP_400_BAD_REQUEST)

        amount_paise = int(payment.amount * 100)
        try:
            gateway_payment = fetch_razorpay_payment(gateway_payment_id)
            if (
                gateway_payment.get('order_id') != gateway_order_id
                or gateway_payment.get('amount') != amount_paise
                or gateway_payment.get('currency') != 'INR'
            ):
                return Response({'detail': 'Razorpay payment does not match the order total.'}, status=status.HTTP_400_BAD_REQUEST)
            if gateway_payment.get('status') == 'authorized':
                gateway_payment = capture_razorpay_payment(gateway_payment_id, amount_paise)
            if gateway_payment.get('status') != 'captured':
                return Response({'detail': 'Razorpay has not captured this payment yet.'}, status=status.HTTP_402_PAYMENT_REQUIRED)
        except RazorpayError:
            return Response(
                {'detail': 'Could not verify payment with Razorpay. Retry verification before placing another order.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        finalization_error = _finalize_paid_order(order, payment, request.user, gateway_payment_id)
        if finalization_error:
            return Response({'detail': finalization_error}, status=status.HTTP_409_CONFLICT)

        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def simulate_payment(self, request, pk=None):
        if not settings.DEBUG or not settings.PAYMENT_DEMO_MODE:
            return Response({'detail': 'Demo payment is disabled.'}, status=status.HTTP_404_NOT_FOUND)

        order = Order.objects.select_for_update().filter(pk=pk, customer=request.user).first()
        if order is None:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            payment = Payment.objects.select_for_update().get(order=order, user=request.user)
        except Payment.DoesNotExist:
            return Response({'detail': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        if payment.method != 'upi_sandbox':
            return Response({'detail': 'This order is not using demo payment.'}, status=status.HTTP_400_BAD_REQUEST)
        if order.status == 'cancelled':
            return Response({'detail': 'This order was cancelled and cannot be paid.'}, status=status.HTTP_400_BAD_REQUEST)
        if payment.status == 'completed' and payment.gateway_response.get('mode') == 'demo':
            return Response(OrderSerializer(order).data)
        if payment.status != 'pending':
            return Response({'detail': 'Demo payment cannot be completed in its current state.'}, status=status.HTTP_400_BAD_REQUEST)

        finalization_error = _finalize_paid_order(order, payment, request.user)
        if finalization_error:
            return Response({'detail': finalization_error}, status=status.HTTP_409_CONFLICT)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def confirm_manual_payment(self, request, pk=None):
        if request.user.role != 'admin' and not request.user.is_superuser:
            return Response({'detail': 'Admin only.'}, status=status.HTTP_403_FORBIDDEN)
        order = Order.objects.select_for_update().filter(pk=pk).first()
        if order is None:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
        if order.status == 'cancelled':
            return Response({'detail': 'Cancelled orders cannot be confirmed as paid.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            payment = Payment.objects.select_for_update().get(order=order)
        except Payment.DoesNotExist:
            return Response({'detail': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        if payment.method != 'upi_direct':
            return Response({'detail': 'This order does not use direct UPI.'}, status=status.HTTP_400_BAD_REQUEST)
        if payment.status != 'pending':
            return Response({'detail': 'This payment is no longer pending.'}, status=status.HTTP_409_CONFLICT)

        confirmation_details = {
            'manual_confirmed_by': request.user.username,
            'manual_confirmed_at': timezone.now().isoformat(),
        }
        finalization_error = _finalize_paid_order(
            order,
            payment,
            order.customer,
            payment_status_marker='manually_confirmed',
            confirmation_details=confirmation_details,
        )
        if finalization_error:
            return Response({'detail': finalization_error}, status=status.HTTP_409_CONFLICT)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.customer != request.user and request.user.role != 'admin':
            return Response({'detail': 'Not authorized.'}, status=status.HTTP_403_FORBIDDEN)
        if order.status not in ('pending', 'confirmed'):
            return Response({'detail': 'Order can no longer be cancelled.'}, status=status.HTTP_400_BAD_REQUEST)
        payment = Payment.objects.select_for_update().filter(order=order).first()
        if payment and payment.method == 'upi_direct' and payment.status == 'pending':
            return Response(
                {'detail': 'Pending direct UPI orders may already have been paid. Contact an administrator to cancel them safely.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if payment and payment.status == 'completed':
            if payment.method == 'upi_qr':
                try:
                    request_payment_refund(payment)
                except RazorpayError:
                    return Response(
                        {'detail': 'Razorpay could not process the refund request. The order was not cancelled; please retry or contact support.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
            elif payment.method == 'upi_direct':
                return Response(
                    {'detail': 'Direct UPI refunds must be handled manually before cancelling this paid order.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            else:
                payment.status = 'refunded'
                payment.save(update_fields=['status'])

        order.status = 'cancelled'
        order.save(update_fields=['status', 'updated_at'])
        order.refresh_from_db()
        if hasattr(order, 'delivery_assignment'):
            order.delivery_assignment.status = 'cancelled'
            order.delivery_assignment.save(update_fields=['status'])
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['patch'])
    def update_status(self, request, pk=None):
        order = self.get_object()
        user = request.user
        if user.role not in ('restaurant', 'admin') or (user.role == 'restaurant' and order.restaurant.owner != user):
            return Response({'detail': 'Not authorized to update order status.'}, status=status.HTTP_403_FORBIDDEN)
        new_status = request.data.get('status')
        valid = dict(Order.STATUS_CHOICES)
        if new_status not in valid:
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
        order.status = new_status
        order.save(update_fields=['status', 'updated_at'])
        Notification.objects.create(
            user=order.customer,
            title=f'Order {order.order_number} Update',
            message=f'Status changed to {valid[new_status]}.',
            notification_type='order',
            link=f'/track/{order.id}',
        )
        return Response(OrderSerializer(order).data)


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Review.objects.select_related('user', 'restaurant', 'food_item').all()
        restaurant_id = self.request.query_params.get('restaurant')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        food_id = self.request.query_params.get('food_item')
        if food_id:
            qs = qs.filter(food_item_id=food_id)
        return qs

    def perform_create(self, serializer):
        review = serializer.save(user=self.request.user)
        if review.restaurant:
            agg = review.restaurant.reviews.aggregate(avg=Avg('rating'))
            review.restaurant.rating = round(agg['avg'] or 5.0, 2)
            review.restaurant.total_reviews = review.restaurant.reviews.count()
            review.restaurant.save(update_fields=['rating', 'total_reviews'])
        if review.food_item:
            agg = review.food_item.reviews.aggregate(avg=Avg('rating'))
            review.food_item.rating = round(agg['avg'] or 5.0, 2)
            review.food_item.total_reviews = review.food_item.reviews.count()
            review.food_item.save(update_fields=['rating', 'total_reviews'])
