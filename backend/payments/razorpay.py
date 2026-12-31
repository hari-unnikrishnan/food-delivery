import hashlib
import hmac

import requests
from django.conf import settings


RAZORPAY_API_URL = 'https://api.razorpay.com/v1'


class RazorpayError(Exception):
    pass


def _request(method, endpoint, payload=None):
    key_id = settings.RAZORPAY_KEY_ID
    key_secret = settings.RAZORPAY_KEY_SECRET
    if not key_id or not key_secret:
        raise RazorpayError('Razorpay credentials are not configured.')

    try:
        response = requests.request(
            method,
            f'{RAZORPAY_API_URL}{endpoint}',
            json=payload,
            auth=(key_id, key_secret),
            timeout=15,
        )
        response.raise_for_status()
        return response.json()
    except (requests.RequestException, ValueError) as error:
        raise RazorpayError('Razorpay request failed.') from error


def create_razorpay_order(amount_paise, receipt, user_id):
    result = _request(
        'POST',
        '/orders',
        {
            'amount': amount_paise,
            'currency': 'INR',
            'receipt': receipt,
            'notes': {'customer_id': str(user_id)},
        },
    )
    if not result.get('id'):
        raise RazorpayError('Razorpay did not return an order ID.')
    return {
        'order_id': result['id'],
        'key_id': settings.RAZORPAY_KEY_ID,
        'amount': amount_paise,
        'currency': 'INR',
    }


def verify_checkout_signature(order_id, payment_id, signature):
    message = f'{order_id}|{payment_id}'.encode()
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode(),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def fetch_razorpay_payment(payment_id):
    return _request('GET', f'/payments/{payment_id}')


def capture_razorpay_payment(payment_id, amount_paise):
    return _request(
        'POST',
        f'/payments/{payment_id}/capture',
        {'amount': amount_paise, 'currency': 'INR'},
    )


def refund_razorpay_payment(payment_id, amount_paise):
    return _request(
        'POST',
        f'/payments/{payment_id}/refund',
        {'amount': amount_paise},
    )
