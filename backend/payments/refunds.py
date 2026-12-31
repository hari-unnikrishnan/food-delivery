from .models import Payment, Transaction
from .razorpay import RazorpayError, refund_razorpay_payment


def request_payment_refund(payment):
    if payment.method != 'upi_qr' or payment.status != 'completed':
        raise RazorpayError('This payment is not eligible for a Razorpay refund.')

    payment_id = payment.gateway_response.get('razorpay_payment_id')
    if not payment_id:
        raise RazorpayError('Razorpay payment reference is missing.')

    result = refund_razorpay_payment(payment_id, int(payment.amount * 100))
    gateway_status = result.get('status')
    if gateway_status not in ('processed', 'pending') or not result.get('id'):
        raise RazorpayError('Razorpay did not accept the refund request.')

    payment.status = 'refunded' if gateway_status == 'processed' else 'refund_pending'
    payment.gateway_response = {
        **payment.gateway_response,
        'razorpay_refund_id': result['id'],
        'razorpay_refund_status': gateway_status,
    }
    payment.save(update_fields=['status', 'gateway_response'])
    payment.transactions.filter(transaction_type='charge').update(status='refunded')
    Transaction.objects.create(
        payment=payment,
        order=payment.order,
        user=payment.user,
        transaction_type='refund',
        amount=payment.amount,
        currency=payment.currency,
        status='completed' if gateway_status == 'processed' else 'pending',
        notes=f"Razorpay refund {result['id']}",
    )
    return payment
