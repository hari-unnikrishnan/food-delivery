from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from delivery.models import DeliveryPartner
from orders.models import Order, OrderItem
from payments.models import Payment
from products.models import FoodItem
from restaurants.models import Restaurant
from .models import Notification
from .serializers import NotificationSerializer

User = get_user_model()


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'status': 'ok'})


class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        scope = request.query_params.get('scope', user.role)
        settled_orders = Order.objects.exclude(status='cancelled').exclude(
            Q(payment__method__in=['upi_qr', 'upi_sandbox', 'upi_direct'], payment__status='pending')
        )

        if scope == 'admin' and (user.role == 'admin' or user.is_superuser):
            total_revenue = settled_orders.aggregate(s=Sum('total_amount'))['s'] or 0
            raw_order_counts = dict(
                Order.objects.values('status')
                .annotate(count=Count('id'))
                .values_list('status', 'count')
            )
            unfinished_statuses = [
                order_status
                for order_status, _ in Order.STATUS_CHOICES
                if order_status not in ('pending', 'delivered', 'cancelled')
            ]
            orders_by_status = [
                {'status': 'pending', 'count': raw_order_counts.get('pending', 0)},
                {'status': 'completed', 'count': raw_order_counts.get('delivered', 0)},
                {
                    'status': 'uncompleted',
                    'count': sum(raw_order_counts.get(order_status, 0) for order_status in unfinished_statuses),
                },
                {'status': 'cancelled', 'count': raw_order_counts.get('cancelled', 0)},
            ]
            daily_revenue = list(
                settled_orders
                .annotate(date=TruncDate('created_at'))
                .values('date')
                .annotate(revenue=Sum('total_amount'), orders=Count('id'))
                .order_by('date')[:14]
            )
            return Response({
                'total_users': User.objects.count(),
                'total_customers': User.objects.filter(role='customer').count(),
                'total_restaurants': Restaurant.objects.count(),
                'total_delivery_partners': DeliveryPartner.objects.count(),
                'total_food_items': FoodItem.objects.count(),
                'total_orders': Order.objects.count(),
                'total_revenue': str(total_revenue),
                'paid_transactions': Payment.objects.filter(status='completed').count(),
                'orders_by_status': orders_by_status,
                'daily_revenue': [
                    {'date': str(d['date']), 'revenue': float(d['revenue'] or 0), 'orders': d['orders']}
                    for d in daily_revenue
                ],
            })

        if scope == 'restaurant' and user.role in ('restaurant', 'admin'):
            my_restaurants = Restaurant.objects.filter(owner=user)
            orders_qs = Order.objects.filter(restaurant__in=my_restaurants).exclude(
                Q(payment__method='upi_qr', payment__status='pending')
            )
            revenue = orders_qs.exclude(status='cancelled').aggregate(s=Sum('total_amount'))['s'] or 0
            top_items = list(
                OrderItem.objects.filter(order__restaurant__in=my_restaurants).exclude(
                    Q(order__payment__method='upi_qr', order__payment__status='pending')
                )
                .values('food_name')
                .annotate(qty=Sum('quantity'), revenue=Sum('total_price'))
                .order_by('-qty')[:5]
            )
            return Response({
                'restaurant_count': my_restaurants.count(),
                'total_orders': orders_qs.count(),
                'pending_orders': orders_qs.filter(status='pending').count(),
                'active_orders': orders_qs.filter(status__in=['confirmed', 'preparing', 'ready']).count(),
                'delivered_orders': orders_qs.filter(status='delivered').count(),
                'total_revenue': str(revenue),
                'menu_items_count': FoodItem.objects.filter(restaurant__in=my_restaurants).count(),
                'top_items': [
                    {'name': t['food_name'], 'qty': t['qty'], 'revenue': float(t['revenue'] or 0)}
                    for t in top_items
                ],
            })

        if scope == 'delivery' and user.role in ('delivery', 'admin'):
            partner, _ = DeliveryPartner.objects.get_or_create(user=user)
            return Response({
                'total_deliveries': partner.total_deliveries,
                'total_earnings': str(partner.total_earnings),
                'rating': str(partner.rating),
                'is_available': partner.is_available,
            })

        # Default customer summary
        my_orders = Order.objects.filter(customer=user).exclude(
            Q(payment__method='upi_qr', payment__status='pending')
        )
        spent = my_orders.exclude(status='cancelled').aggregate(s=Sum('total_amount'))['s'] or 0
        return Response({
            'total_orders': my_orders.count(),
            'active_orders': my_orders.exclude(status__in=['delivered', 'cancelled']).count(),
            'total_spent': str(spent),
        })
