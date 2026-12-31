from decimal import Decimal, InvalidOperation
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsAdminRole, IsDeliveryPartner
from analytics.models import Notification
from .models import DeliveryAssignment, DeliveryPartner
from .serializers import DeliveryAssignmentSerializer, DeliveryPartnerSerializer
from .sms import log_customer_sms


def _route_coordinate(value, fallback, minimum, maximum):
    try:
        coordinate = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return Decimal(fallback) if fallback is not None else None
    if not coordinate.is_finite() or not minimum <= coordinate <= maximum:
        return Decimal(fallback) if fallback is not None else None
    return coordinate


def _simulated_route_point(assignment, progress):
    restaurant = assignment.order.restaurant
    address = assignment.order.delivery_address_snapshot or {}
    start_lat = _route_coordinate(restaurant.latitude, '12.975000', -90, 90)
    start_lng = _route_coordinate(restaurant.longitude, '77.605000', -180, 180)
    end_lat = _route_coordinate(address.get('latitude'), '12.971600', -90, 90)
    end_lng = _route_coordinate(address.get('longitude'), '77.594600', -180, 180)
    fraction = Decimal(progress) / Decimal('100')
    return (
        (start_lat + (end_lat - start_lat) * fraction).quantize(Decimal('0.000001')),
        (start_lng + (end_lng - start_lng) * fraction).quantize(Decimal('0.000001')),
    )


class DeliveryPartnerViewSet(viewsets.ModelViewSet):
    serializer_class = DeliveryPartnerSerializer

    def get_permissions(self):
        if self.action in ('me', 'toggle_availability'):
            return [IsDeliveryPartner()]
        return [IsAdminRole()]

    def get_queryset(self):
        return DeliveryPartner.objects.select_related('user').all().order_by('-created_at')

    @action(detail=False, methods=['get', 'patch'])
    def me(self, request):
        partner, _ = DeliveryPartner.objects.get_or_create(user=request.user)
        if request.method == 'PATCH':
            ser = DeliveryPartnerSerializer(partner, data=request.data, partial=True)
            ser.is_valid(raise_exception=True)
            ser.save()
            return Response(ser.data)
        return Response(DeliveryPartnerSerializer(partner).data)

    @action(detail=False, methods=['post'])
    def toggle_availability(self, request):
        partner, _ = DeliveryPartner.objects.get_or_create(user=request.user)
        partner.is_available = not partner.is_available
        partner.save(update_fields=['is_available'])
        return Response(DeliveryPartnerSerializer(partner).data)


class DeliveryAssignmentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = DeliveryAssignmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = DeliveryAssignment.objects.select_related('order', 'order__restaurant', 'partner', 'partner__user')
        scope = self.request.query_params.get('scope')
        if user.role == 'admin' or user.is_superuser:
            return qs
        if user.role == 'delivery':
            if scope == 'available':
                return qs.filter(status='pending', partner__isnull=True).exclude(order__status='cancelled')
            return qs.filter(partner__user=user)
        return qs.filter(order__customer=user)

    @action(detail=True, methods=['post'], permission_classes=[IsDeliveryPartner])
    def accept(self, request, pk=None):
        assignment = self.get_object()
        if assignment.partner is not None or assignment.status != 'pending':
            return Response({'detail': 'Order already claimed.'}, status=status.HTTP_400_BAD_REQUEST)
        partner, _ = DeliveryPartner.objects.get_or_create(user=request.user)
        assignment.partner = partner
        assignment.status = 'accepted'
        assignment.route_progress = 0
        assignment.current_lat = assignment.order.restaurant.latitude
        assignment.current_lng = assignment.order.restaurant.longitude
        assignment.save()
        if assignment.order.status == 'pending':
            assignment.order.status = 'confirmed'
            assignment.order.save(update_fields=['status'])
        Notification.objects.create(
            user=assignment.order.customer,
            title='Delivery Partner Assigned',
            message=f'{request.user.username} accepted your order {assignment.order.order_number}.',
            notification_type='delivery',
            link=f'/track/{assignment.order.id}',
        )
        return Response(DeliveryAssignmentSerializer(assignment).data)

    @action(detail=True, methods=['post'], permission_classes=[IsDeliveryPartner])
    def confirm_pickup(self, request, pk=None):
        assignment = self.get_object()
        if not assignment.partner or assignment.partner.user != request.user:
            return Response({'detail': 'Not assigned to you.'}, status=status.HTTP_403_FORBIDDEN)
        if assignment.status != 'accepted':
            return Response({'detail': 'Only accepted deliveries can be picked up.'}, status=status.HTTP_400_BAD_REQUEST)
        assignment.status = 'picked_up'
        assignment.pickup_time = timezone.now()
        assignment.route_progress = 0
        assignment.current_lat = assignment.order.restaurant.latitude
        assignment.current_lng = assignment.order.restaurant.longitude
        assignment.save()
        assignment.order.status = 'on_the_way'
        assignment.order.save(update_fields=['status'])
        log_customer_sms(
            assignment.order,
            'pickup',
            f'Your order {assignment.order.order_number} has been picked up and is on the way.',
        )
        return Response(DeliveryAssignmentSerializer(assignment).data)

    @action(detail=True, methods=['post'], permission_classes=[IsDeliveryPartner])
    def confirm_delivery(self, request, pk=None):
        assignment = self.get_object()
        if not assignment.partner or assignment.partner.user != request.user:
            return Response({'detail': 'Not assigned to you.'}, status=status.HTTP_403_FORBIDDEN)
        if assignment.status != 'picked_up':
            return Response({'detail': 'Only picked-up deliveries can be marked delivered.'}, status=status.HTTP_400_BAD_REQUEST)
        assignment.status = 'delivered'
        assignment.delivery_time = timezone.now()
        assignment.route_progress = 100
        assignment.current_lat, assignment.current_lng = _simulated_route_point(assignment, 100)
        assignment.save()

        assignment.order.status = 'delivered'
        assignment.order.save(update_fields=['status'])
        if hasattr(assignment.order, 'payment') and assignment.order.payment.status == 'pending':
            assignment.order.payment.status = 'completed'
            assignment.order.payment.save(update_fields=['status'])

        partner = assignment.partner
        partner.total_deliveries += 1
        partner.total_earnings = (partner.total_earnings or Decimal('0')) + assignment.delivery_fee_earned
        partner.save(update_fields=['total_deliveries', 'total_earnings'])
        log_customer_sms(
            assignment.order,
            'delivered',
            f'Your order {assignment.order.order_number} has been delivered. Enjoy your meal!',
        )
        return Response(DeliveryAssignmentSerializer(assignment).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def update_location(self, request, pk=None):
        assignment = self.get_object()
        mode = request.data.get('tracking_mode', assignment.tracking_mode)
        lat = request.data.get('lat')
        lng = request.data.get('lng')
        progress = request.data.get('route_progress')

        if mode == 'simulated':
            if assignment.status not in ('picked_up', 'in_transit'):
                return Response(
                    {'detail': 'The simulated route can only move after pickup.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            previous_progress = assignment.route_progress
            assignment.tracking_mode = 'simulated'
            assignment.route_progress = min(100, previous_progress + 15)
            assignment.current_lat, assignment.current_lng = _simulated_route_point(
                assignment,
                assignment.route_progress,
            )
            if previous_progress < 85 <= assignment.route_progress:
                log_customer_sms(
                    assignment.order,
                    'near_destination',
                    f'Your order {assignment.order.order_number} is nearing its destination.',
                )
        elif mode == 'gps':
            if not assignment.partner or assignment.partner.user != request.user:
                return Response(
                    {'detail': 'Only the assigned delivery partner can submit live GPS coordinates.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if lat is None or lng is None:
                return Response({'detail': 'Both latitude and longitude are required.'}, status=status.HTTP_400_BAD_REQUEST)
            assignment.current_lat = _route_coordinate(lat, None, -90, 90)
            assignment.current_lng = _route_coordinate(lng, None, -180, 180)
            if assignment.current_lat is None or assignment.current_lng is None:
                return Response({'detail': 'Latitude or longitude is outside the valid range.'}, status=status.HTTP_400_BAD_REQUEST)
            assignment.tracking_mode = 'gps'
            if progress is not None:
                try:
                    assignment.route_progress = max(0, min(100, int(progress)))
                except (TypeError, ValueError):
                    return Response({'detail': 'Route progress must be an integer from 0 to 100.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({'detail': 'Tracking mode must be simulated or gps.'}, status=status.HTTP_400_BAD_REQUEST)

        assignment.save()
        return Response(DeliveryAssignmentSerializer(assignment).data)


class TrackOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, order_id):
        try:
            assignment = DeliveryAssignment.objects.select_related(
                'order', 'order__restaurant', 'partner', 'partner__user'
            ).get(order_id=order_id)
        except DeliveryAssignment.DoesNotExist:
            return Response({'detail': 'Tracking info not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(DeliveryAssignmentSerializer(assignment).data)
