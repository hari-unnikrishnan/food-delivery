import hashlib
import hmac
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from unittest.mock import patch
from accounts.models import Address
from orders.models import Cart, Order
from payments.models import Payment, Transaction
from products.models import FoodItem
from payments.razorpay import RazorpayError

User = get_user_model()


class EndToEndPlatformTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        with override_settings(DEBUG=True):
            call_command('seed_data')

    def test_public_endpoints_and_full_order_flow(self):
        # 1. Public restaurants & products
        r_res = self.client.get('/api/restaurants/')
        self.assertEqual(r_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(r_res.data['results']), 6)

        p_res = self.client.get('/api/products/items/')
        self.assertEqual(p_res.status_code, status.HTTP_200_OK)
        food_id = p_res.data['results'][0]['id']

        # 2. Customer JWT login
        login_res = self.client.post('/api/auth/login/', {'username': 'alex_customer', 'password': 'Customer@123'})
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        token = login_res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # 3. Add to cart + apply coupon
        cart_res = self.client.post('/api/orders/cart/', {'food_item_id': food_id, 'quantity': 3})
        self.assertEqual(cart_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cart_res.data['summary']['item_count'], 3)

        coupon_res = self.client.post('/api/orders/cart/coupon/', {'code': 'FIRST50'})
        self.assertEqual(coupon_res.status_code, status.HTTP_200_OK)
        self.assertGreater(Decimal(coupon_res.data['summary']['discount_amount']), Decimal('0.00'))

        # 4. Checkout
        addr_res = self.client.get('/api/auth/addresses/')
        addr_id = addr_res.data['results'][0]['id']
        order_res = self.client.post('/api/orders/', {'address_id': addr_id, 'payment_method': 'sandbox_card'})
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        order_id = order_res.data['id']
        self.assertEqual(order_res.data['payment_status'], 'completed')

        # 5. Live tracking
        track_res = self.client.get(f'/api/delivery/track/{order_id}/')
        self.assertEqual(track_res.status_code, status.HTTP_200_OK)
        self.assertEqual(track_res.data['tracking_mode'], 'simulated')


class RazorpayCheckoutTests(APITestCase):
    def setUp(self):
        call_command('seed_data')
        self.user = User.objects.get(username='alex_customer')
        self.client.force_authenticate(user=self.user)
        self.address = Address.objects.filter(user=self.user).first()
        self.food = FoodItem.objects.filter(is_available=True, stock_quantity__gt=0).first()
        self.client.post('/api/orders/cart/', {'food_item_id': self.food.id, 'quantity': 1})

    def test_cart_quantity_limit_and_checkout_stock_validation(self):
        cart = self.client.get('/api/orders/cart/').data
        cart_item_id = cart['items'][0]['id']
        max_quantity = 1_000_000_000

        limit_response = self.client.patch('/api/orders/cart/', {
            'item_id': cart_item_id,
            'quantity': max_quantity,
        })
        self.assertEqual(limit_response.status_code, status.HTTP_200_OK)
        self.assertEqual(limit_response.data['items'][0]['quantity'], max_quantity)

        overflow_response = self.client.patch('/api/orders/cart/', {
            'item_id': cart_item_id,
            'quantity': max_quantity + 1,
        })
        self.assertEqual(overflow_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('1,000,000,000', overflow_response.data['detail'])

        add_overflow_response = self.client.post('/api/orders/cart/', {
            'food_item_id': self.food.id,
            'quantity': 1,
        })
        self.assertEqual(add_overflow_response.status_code, status.HTTP_400_BAD_REQUEST)

        invalid_quantity_response = self.client.patch('/api/orders/cart/', {
            'item_id': cart_item_id,
            'quantity': '1.5',
        })
        self.assertEqual(invalid_quantity_response.status_code, status.HTTP_400_BAD_REQUEST)

        order_count = Order.objects.filter(customer=self.user).count()
        checkout_response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'sandbox_card',
        })
        self.assertEqual(checkout_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('stock', checkout_response.data['detail'].lower())
        self.assertEqual(Order.objects.filter(customer=self.user).count(), order_count)

        self.food.price = Decimal('1.00')
        self.food.discount_price = None
        self.food.stock_quantity = max_quantity
        self.food.save(update_fields=['price', 'discount_price', 'stock_quantity'])
        amount_response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'sandbox_card',
        })
        self.assertEqual(amount_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('maximum amount', amount_response.data['detail'].lower())
        self.assertEqual(Order.objects.filter(customer=self.user).count(), order_count)

    @patch('orders.views.create_razorpay_order')
    def test_upi_checkout_stays_pending_until_server_verifies_gateway_payment(self, create_gateway_order):
        create_gateway_order.return_value = {
            'order_id': 'order_test_123',
            'key_id': 'rzp_test_public',
            'amount': 1000,
            'currency': 'INR',
        }
        original_stock = self.food.stock_quantity
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_qr',
        })

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=response.data['id'])
        payment = Payment.objects.get(order=order)
        self.assertEqual(payment.status, 'pending')
        self.assertEqual(payment.currency, 'INR')
        self.assertEqual(self.food.stock_quantity, original_stock)
        self.assertEqual(response.data['razorpay']['order_id'], 'order_test_123')

        payment_id = 'pay_test_123'
        signature = hmac.new(
            b'test-secret',
            b'order_test_123|pay_test_123',
            hashlib.sha256,
        ).hexdigest()
        with override_settings(RAZORPAY_KEY_SECRET='test-secret'), \
                patch('orders.views.fetch_razorpay_payment', return_value={
                    'order_id': 'order_test_123',
                    'amount': int(payment.amount * 100),
                    'currency': 'INR',
                    'status': 'authorized',
                }), \
                patch('orders.views.capture_razorpay_payment', return_value={
                    'order_id': 'order_test_123',
                    'amount': int(payment.amount * 100),
                    'currency': 'INR',
                    'status': 'captured',
                }) as capture:
            verify_response = self.client.post(
                f'/api/orders/{order.id}/verify_payment/',
                {
                    'razorpay_order_id': 'order_test_123',
                    'razorpay_payment_id': payment_id,
                    'razorpay_signature': signature,
                },
            )

        self.assertEqual(verify_response.status_code, status.HTTP_200_OK)
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'completed')
        self.assertEqual(payment.gateway_response['razorpay_payment_id'], payment_id)
        self.food.refresh_from_db()
        self.assertEqual(self.food.stock_quantity, original_stock - 1)
        self.assertTrue(order.delivery_assignment)
        capture.assert_called_once()

    @patch('orders.views.create_razorpay_order')
    def test_upi_checkout_rejects_bad_signature_without_completing_payment(self, create_gateway_order):
        create_gateway_order.return_value = {
            'order_id': 'order_test_456',
            'key_id': 'rzp_test_public',
            'amount': 1000,
            'currency': 'INR',
        }
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_qr',
        })
        payment = Payment.objects.get(order_id=response.data['id'])

        with override_settings(RAZORPAY_KEY_SECRET='test-secret'):
            verify_response = self.client.post(
                f'/api/orders/{response.data["id"]}/verify_payment/',
                {
                    'razorpay_order_id': 'order_test_456',
                    'razorpay_payment_id': 'pay_invalid',
                    'razorpay_signature': 'invalid',
                },
            )

        self.assertEqual(verify_response.status_code, status.HTTP_400_BAD_REQUEST)
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'pending')

    @override_settings(DEBUG=True, PAYMENT_DEMO_MODE=True)
    def test_demo_upi_payment_completes_order_and_enables_tracking(self):
        config_response = self.client.get('/api/payments/checkout_config/')
        self.assertEqual(config_response.status_code, status.HTTP_200_OK)
        self.assertTrue(config_response.data['demo_mode'])

        original_stock = self.food.stock_quantity
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_sandbox',
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order_id = response.data['id']
        self.assertEqual(response.data['payment_status'], 'pending')

        completion_response = self.client.post(f'/api/orders/{order_id}/simulate_payment/')

        self.assertEqual(completion_response.status_code, status.HTTP_200_OK)
        self.assertEqual(completion_response.data['payment_status'], 'completed')
        self.assertEqual(completion_response.data['tracking_mode'], 'simulated')
        self.food.refresh_from_db()
        self.assertEqual(self.food.stock_quantity, original_stock - 1)

    @override_settings(DEBUG=False, PAYMENT_DEMO_MODE=True)
    def test_demo_payment_cannot_be_used_when_debug_is_disabled(self):
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_sandbox',
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    @override_settings(
        DIRECT_UPI_QR_ENABLED=True,
        DIRECT_UPI_ID='hariunnikrishnan16-2@okicici',
        DIRECT_UPI_PAYEE_NAME='Hari Unnikrishnan',
    )
    def test_direct_upi_order_requires_admin_confirmation_before_tracking(self):
        config_response = self.client.get('/api/payments/checkout_config/')
        self.assertEqual(config_response.status_code, status.HTTP_200_OK)
        self.assertTrue(config_response.data['direct_upi_enabled'])
        self.assertEqual(config_response.data['direct_upi_id'], 'hariunnikrishnan16-2@okicici')
        self.assertEqual(config_response.data['direct_upi_payee_name'], 'Hari Unnikrishnan')

        original_stock = self.food.stock_quantity
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_direct',
        })

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order_id = response.data['id']
        self.assertEqual(response.data['payment_status'], 'pending')
        self.assertEqual(response.data['direct_upi']['upi_id'], 'hariunnikrishnan16-2@okicici')
        self.assertEqual(response.data['direct_upi']['payee_name'], 'Hari Unnikrishnan')
        self.assertEqual(response.data['direct_upi']['amount'], response.data['total_amount'])
        self.assertEqual(self.food.stock_quantity, original_stock)
        self.assertEqual(self.client.get(f'/api/orders/{order_id}/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post(f'/api/orders/{order_id}/cancel/').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(f'/api/orders/{order_id}/confirm_manual_payment/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        admin = User.objects.get(username='admin')
        self.client.force_authenticate(user=admin)
        confirm_response = self.client.post(f'/api/orders/{order_id}/confirm_manual_payment/')

        self.assertEqual(confirm_response.status_code, status.HTTP_200_OK)
        self.assertEqual(confirm_response.data['payment_status'], 'completed')
        self.assertEqual(confirm_response.data['tracking_mode'], 'simulated')
        self.assertEqual(confirm_response.data['payment_upi_id'], 'hariunnikrishnan16-2@okicici')
        self.assertEqual(confirm_response.data['payment_upi_payee_name'], 'Hari Unnikrishnan')
        self.assertEqual(confirm_response.data['payment_method'], 'upi_direct')
        self.food.refresh_from_db()
        self.assertEqual(self.food.stock_quantity, original_stock - 1)

    @patch('orders.views.create_razorpay_order')
    @patch('payments.refunds.refund_razorpay_payment', return_value={'id': 'rfnd_test', 'status': 'pending'})
    def test_paid_upi_cancellation_records_gateway_refund_pending(self, refund_gateway, create_gateway_order):
        create_gateway_order.return_value = {
            'order_id': 'order_test_refund',
            'key_id': 'rzp_test_public',
            'amount': 1000,
            'currency': 'INR',
        }
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_qr',
        })
        order = Order.objects.get(pk=response.data['id'])
        payment = Payment.objects.get(order=order)
        payment.status = 'completed'
        payment.gateway_response = {
            **payment.gateway_response,
            'razorpay_payment_id': 'pay_test_refund',
        }
        payment.save(update_fields=['status', 'gateway_response'])

        cancel_response = self.client.post(f'/api/orders/{order.id}/cancel/')

        self.assertEqual(cancel_response.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_response.data['payment_status'], 'refund_pending')
        order.refresh_from_db()
        payment.refresh_from_db()
        self.assertEqual(order.status, 'cancelled')
        self.assertEqual(payment.status, 'refund_pending')
        self.assertEqual(
            Transaction.objects.get(payment=payment, transaction_type='refund').status,
            'pending',
        )
        refund_gateway.assert_called_once()

    @patch('orders.views.create_razorpay_order')
    @patch('orders.views.request_payment_refund', side_effect=RazorpayError('gateway unavailable'))
    def test_paid_upi_order_is_not_cancelled_when_refund_request_fails(self, refund_request, create_gateway_order):
        create_gateway_order.return_value = {
            'order_id': 'order_test_refund_failure',
            'key_id': 'rzp_test_public',
            'amount': 1000,
            'currency': 'INR',
        }
        response = self.client.post('/api/orders/', {
            'address_id': self.address.id,
            'payment_method': 'upi_qr',
        })
        order = Order.objects.get(pk=response.data['id'])
        payment = Payment.objects.get(order=order)
        payment.status = 'completed'
        payment.save(update_fields=['status'])

        cancel_response = self.client.post(f'/api/orders/{order.id}/cancel/')

        self.assertEqual(cancel_response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        order.refresh_from_db()
        self.assertEqual(order.status, 'pending')
        refund_request.assert_called_once()
