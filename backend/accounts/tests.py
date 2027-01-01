import re
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core import mail
from django.core.management import call_command
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from restaurants.models import Restaurant
from .models import PasswordResetCode

User = get_user_model()


class AuthenticationSecurityTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('create_initial_admin')

    def test_1_admin_login_correct_credentials(self):
        res = self.client.post('/api/auth/login/', {'username': 'admin', 'password': 'admin@1234'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)
        self.assertEqual(res.data['username'], 'admin')
        self.assertEqual(res.data['role'], 'admin')
        self.assertNotIn('password', str(res.data))

    def test_2_admin_login_incorrect_credentials(self):
        res = self.client.post('/api/auth/login/', {'username': 'admin', 'password': 'wrongpassword'})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_3_customer_registration_forces_customer_role(self):
        res = self.client.post('/api/auth/register/', {
            'full_name': 'Jane Doe',
            'username': 'jane_doe',
            'email': 'jane@example.com',
            'phone': '5551234567',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
            'role': 'admin',  # Attempted privilege escalation must be ignored
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username='jane_doe')
        self.assertEqual(user.role, 'customer')
        self.assertFalse(user.is_superuser)

    def test_3b_register_get_returns_endpoint_info(self):
        res = self.client.get('/api/auth/register/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('detail', res.data)

    def test_4_duplicate_username(self):
        self.client.post('/api/auth/register/', {
            'username': 'dup_user',
            'email': 'first@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        res = self.client.post('/api/auth/register/', {
            'username': 'dup_user',
            'email': 'second@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', res.data)

    def test_5_duplicate_email(self):
        self.client.post('/api/auth/register/', {
            'username': 'user_one',
            'email': 'same@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        res = self.client.post('/api/auth/register/', {
            'username': 'user_two',
            'email': 'same@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', res.data)

    def test_6_empty_fields(self):
        res = self.client.post('/api/auth/register/', {})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_7_password_mismatch(self):
        res = self.client.post('/api/auth/register/', {
            'username': 'mismatch_user',
            'email': 'mismatch@example.com',
            'password': 'Password@123',
            'confirm_password': 'DifferentPassword',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('confirm_password', res.data)

    def test_8_and_9_admin_dashboard_protection(self):
        # Unauthenticated blocked
        self.assertEqual(self.client.get('/api/analytics/dashboard/?scope=admin').status_code, status.HTTP_401_UNAUTHORIZED)

        # Customer blocked from admin endpoints
        self.client.post('/api/auth/register/', {
            'username': 'cust_test',
            'email': 'cust_test@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        cust_login = self.client.post('/api/auth/login/', {'username': 'cust_test', 'password': 'Password@123'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/users/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/database/overview/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin allowed
        admin_login = self.client.post('/api/auth/login/', {'username': 'admin', 'password': 'admin@1234'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/users/').status_code, status.HTTP_200_OK)

    def test_10_logout_and_token_refresh(self):
        login = self.client.post('/api/auth/login/', {'username': 'admin', 'password': 'admin@1234'})
        refresh_token = login.data['refresh']
        access_token = login.data['access']

        refreshed = self.client.post('/api/auth/token/refresh/', {'refresh': refresh_token})
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        self.assertIn('access', refreshed.data)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        profile = self.client.get('/api/auth/profile/')
        self.assertEqual(profile.status_code, status.HTTP_200_OK)
        self.assertEqual(profile.data['username'], 'admin')

        logout = self.client.post('/api/auth/logout/')
        self.assertEqual(logout.status_code, status.HTTP_200_OK)

    @override_settings(GOOGLE_CLIENT_ID='test-google-client-id.apps.googleusercontent.com')
    @patch('accounts.views.google_id_token.verify_oauth2_token')
    def test_11_google_signup_and_existing_login(self, mock_verify):
        mock_verify.return_value = {
            'iss': 'https://accounts.google.com',
            'email': 'guser@gmail.com',
            'email_verified': True,
            'given_name': 'Grace',
            'family_name': 'Hopper',
            'picture': 'https://example.com/avatar.png',
        }
        res = self.client.post('/api/auth/google/', {'credential': 'valid.google.id.token'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['role'], 'customer')
        self.assertIn('access', res.data)

        # Existing Google user logs in again without duplicating
        res2 = self.client.post('/api/auth/google/', {'credential': 'valid.google.id.token'})
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(User.objects.filter(email='guser@gmail.com').count(), 1)

    @override_settings(GOOGLE_CLIENT_ID='test-google-client-id.apps.googleusercontent.com')
    @patch('accounts.views.google_id_token.verify_oauth2_token')
    def test_12_google_invalid_token_and_admin_blocked(self, mock_verify):
        mock_verify.side_effect = ValueError('Token expired')
        bad = self.client.post('/api/auth/google/', {'credential': 'expired.token'})
        self.assertEqual(bad.status_code, status.HTTP_401_UNAUTHORIZED)

        # Admin email cannot sign in via Google
        mock_verify.side_effect = None
        mock_verify.return_value = {
            'iss': 'https://accounts.google.com',
            'email': 'admin@zestcraft.io',
            'email_verified': True,
        }
        blocked = self.client.post('/api/auth/google/', {'credential': 'admin.google.token'})
        self.assertEqual(blocked.status_code, status.HTTP_403_FORBIDDEN)

    def test_13_login_with_email_identifier(self):
        self.client.post('/api/auth/register/', {
            'username': 'email_login_user',
            'email': 'emaillogin@example.com',
            'password': 'Password@123',
            'confirm_password': 'Password@123',
        })
        res = self.client.post('/api/auth/login/', {'username': 'emaillogin@example.com', 'password': 'Password@123'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['username'], 'email_login_user')


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
)
class PasswordResetFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username='reset_customer',
            email='reset@example.com',
            password='Original-Password-82!',
        )

    def request_code(self, email=None):
        response = self.client.post(
            '/api/auth/password-reset/',
            {'email': email or self.user.email},
        )
        return response

    def get_email_code(self):
        match = re.search(r'code is (\d{6})\.', mail.outbox[-1].body)
        self.assertIsNotNone(match)
        return match.group(1)

    def test_existing_email_gets_reset_code_and_can_change_password(self):
        response = self.request_code()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)

        reset_response = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'email': self.user.email,
                'code': self.get_email_code(),
                'password': 'New-Password-93!',
                'confirm_password': 'New-Password-93!',
            },
        )
        self.assertEqual(reset_response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('New-Password-93!'))

    def test_unknown_email_uses_same_success_response_without_sending_email(self):
        response = self.client.post('/api/auth/password-reset/', {'email': 'nobody@example.com'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data['detail'],
            'If this account can reset its password by email, a verification code has been sent.',
        )
        self.assertEqual(response.data['delivery_channel'], 'email')
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend')
    @patch('accounts.views.send_mail')
    def test_console_backend_explains_where_the_code_is_written(self, send_mail_mock):
        response = self.request_code()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_channel'], 'console')
        self.assertIn('backend terminal', response.data['detail'])
        send_mail_mock.assert_called_once()

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.dummy.EmailBackend')
    @patch('accounts.views.send_mail')
    def test_unconfigured_production_email_does_not_create_or_log_a_code(self, send_mail_mock):
        response = self.request_code()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_channel'], 'unavailable')
        self.assertIn('Configure SMTP', response.data['detail'])
        self.assertFalse(PasswordResetCode.objects.filter(user=self.user).exists())
        send_mail_mock.assert_not_called()

    def test_google_only_account_does_not_receive_a_reset_code(self):
        google_user = User.objects.create_user(
            username='google_only_customer',
            email='google-only@example.com',
        )
        google_user.set_unusable_password()
        google_user.save(update_fields=['password'])

        response = self.client.post(
            '/api/auth/password-reset/',
            {'email': google_user.email},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data['detail'],
            'If this account can reset its password by email, a verification code has been sent.',
        )
        self.assertEqual(len(mail.outbox), 0)

    def test_reset_rejects_mismatched_passwords(self):
        response = self.request_code()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        reset_response = self.client.post(
            '/api/auth/password-reset/confirm/',
            {
                'email': self.user.email,
                'code': self.get_email_code(),
                'password': 'New-Password-93!',
                'confirm_password': 'Different-Password!',
            },
        )
        self.assertEqual(reset_response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reset_code_expires_after_successful_use(self):
        self.request_code()
        payload = {
            'email': self.user.email,
            'code': self.get_email_code(),
            'password': 'New-Password-93!',
            'confirm_password': 'New-Password-93!',
        }
        first = self.client.post('/api/auth/password-reset/confirm/', payload)
        second = self.client.post('/api/auth/password-reset/confirm/', payload)

        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)


class RestaurantWishlistTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User.objects.create_user(
            username='restaurant_wishlist_customer',
            email='restaurant-wishlist@example.com',
            password='Customer@123',
        )
        owner = User.objects.create_user(
            username='restaurant_wishlist_owner',
            email='restaurant-owner@example.com',
            role='restaurant',
        )
        cls.restaurant = Restaurant.objects.create(
            owner=owner,
            name='Wishlist Test Kitchen',
            slug='wishlist-test-kitchen',
            address='1 Test Street',
            city='Bengaluru',
            phone='1234567890',
        )

    def setUp(self):
        self.client.force_authenticate(user=self.customer)

    def test_restaurant_can_be_added_removed_and_listed_in_wishlist(self):
        endpoint = '/api/auth/wishlist/restaurants/'

        add_response = self.client.post(endpoint, {'restaurant_id': self.restaurant.id})
        self.assertEqual(add_response.status_code, status.HTTP_200_OK)
        self.assertTrue(add_response.data['added'])
        self.assertEqual(add_response.data['restaurant_wishlist_ids'], [self.restaurant.id])

        list_response = self.client.get(endpoint)
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertEqual([item['id'] for item in list_response.data], [self.restaurant.id])

        profile_response = self.client.get('/api/auth/profile/')
        self.assertEqual(
            profile_response.data['customer_profile']['restaurant_wishlist_ids'],
            [self.restaurant.id],
        )

        remove_response = self.client.post(endpoint, {'restaurant_id': self.restaurant.id})
        self.assertEqual(remove_response.status_code, status.HTTP_200_OK)
        self.assertFalse(remove_response.data['added'])
        self.assertEqual(remove_response.data['restaurant_wishlist_ids'], [])

    def test_wishlist_rejects_unknown_restaurant(self):
        response = self.client.post('/api/auth/wishlist/restaurants/', {'restaurant_id': 999999})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class ProductionSeedAccountTests(APITestCase):
    @override_settings(DEBUG=False)
    @patch.dict('os.environ', {'INITIAL_ADMIN_PASSWORD': 'unit-test-only-password'})
    def test_seeded_demo_accounts_cannot_log_in_in_production(self):
        call_command('seed_data')

        for username in ('alex_customer', 'chef_marco', 'rider_sam'):
            with self.subTest(username=username):
                user = User.objects.get(username=username)
                self.assertFalse(user.has_usable_password())
