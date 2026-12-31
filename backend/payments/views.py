from django.db import transaction
from django.conf import settings
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Payment
from .razorpay import RazorpayError
from .refunds import request_payment_refund
from .serializers import PaymentSerializer


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin' or user.is_superuser:
            return Payment.objects.select_related('order', 'user').all()
        return Payment.objects.select_related('order', 'user').filter(user=user)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def checkout_config(self, request):
        return Response({
            'demo_mode': bool(settings.DEBUG and settings.PAYMENT_DEMO_MODE),
            'razorpay_enabled': bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
            'direct_upi_enabled': bool(settings.DIRECT_UPI_QR_ENABLED and settings.DIRECT_UPI_ID),
            'direct_upi_id': settings.DIRECT_UPI_ID if settings.DIRECT_UPI_QR_ENABLED else '',
            'direct_upi_payee_name': settings.DIRECT_UPI_PAYEE_NAME if settings.DIRECT_UPI_QR_ENABLED else '',
        })

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def refund(self, request, pk=None):
        payment = self.get_queryset().select_for_update().filter(pk=pk).first()
        if payment is None:
            return Response({'detail': 'Payment not found.'}, status=404)
        if request.user.role != 'admin' and not request.user.is_superuser:
            return Response({'detail': 'Admin only.'}, status=403)
        if payment.status != 'completed':
            return Response({'detail': 'Only completed payments can be refunded.'}, status=400)
        if payment.method == 'upi_direct':
            return Response(
                {'detail': 'Direct UPI refunds must be processed manually outside the app.'},
                status=400,
            )
        if payment.method == 'upi_qr':
            try:
                request_payment_refund(payment)
            except RazorpayError:
                return Response({'detail': 'Razorpay could not process the refund request.'}, status=503)
            return Response(PaymentSerializer(payment).data)
        payment.status = 'refunded'
        payment.save(update_fields=['status'])
        return Response(PaymentSerializer(payment).data)
