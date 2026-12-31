from django.core.management import call_command
from django.contrib.auth import get_user_model
from django.test import override_settings
from decimal import Decimal
from rest_framework import status
from rest_framework.test import APITestCase
from orders.models import Order
from restaurants.models import Restaurant


class DatabaseManagementTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        with override_settings(DEBUG=True):
            call_command('seed_data')

    def test_health_endpoint_and_admin_security(self):
        # 1. Public health check
        health = self.client.get('/api/health/')
        self.assertEqual(health.status_code, status.HTTP_200_OK)
        self.assertTrue(health.data['database_connected'])
        self.assertEqual(health.data['migration_status'], 'up_to_date')
        self.assertNotIn('PASSWORD', str(health.data).upper())

        # 2. Customer cannot access /api/database/
        cust_login = self.client.post('/api/auth/login/', {'username': 'alex_customer', 'password': 'Customer@123'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_login.data['access']}")
        denied = self.client.get('/api/database/overview/')
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Admin can inspect tables, relationships, migrations & perform CRUD
        admin_login = self.client.post('/api/auth/login/', {'username': 'admin', 'password': 'admin@1234'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        ov = self.client.get('/api/database/overview/')
        self.assertEqual(ov.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(ov.data['total_tables'], 20)

        tbls = self.client.get('/api/database/tables/')
        names = [t['table_name'] for t in tbls.data['tables']]
        self.assertIn('inventory', names)
        self.assertIn('transactions', names)
        self.assertIn('orders_order', names)

        rels = self.client.get('/api/database/relationships/')
        self.assertEqual(rels.status_code, status.HTTP_200_OK)
        self.assertGreater(len(rels.data['edges']), 10)

        migs = self.client.get('/api/database/migrations/')
        self.assertEqual(migs.status_code, status.HTTP_200_OK)
        self.assertGreater(len(migs.data['migrations']), 5)

        # CRUD on orders_coupon via dynamic record API
        created = self.client.post('/api/database/tables/orders_coupon/records/', {
            'code': 'DBTEST10',
            'description': 'Test coupon',
            'discount_type': 'flat',
            'discount_value': '10.00',
            'min_order_amount': '20.00',
            'usage_limit': 50,
            'used_count': 0,
            'is_active': True,
        })
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        pk = created.data['id']

        deleted = self.client.delete(f'/api/database/tables/orders_coupon/records/{pk}/')
        self.assertEqual(deleted.status_code, status.HTTP_200_OK)

        logs = self.client.get('/api/database/logs/')
        self.assertGreaterEqual(len(logs.data['logs']), 2)

    def test_admin_order_activity_groups_pending_completed_active_and_cancelled(self):
        user_model = get_user_model()
        admin = user_model.objects.get(username='admin')
        restaurant = Restaurant.objects.first()
        statuses = ['pending', 'delivered', 'preparing', 'cancelled']
        for order_status in statuses:
            Order.objects.create(
                customer=user_model.objects.get(username='alex_customer'),
                restaurant=restaurant,
                status=order_status,
                subtotal=Decimal('10.00'),
                tax_amount=Decimal('0.80'),
                delivery_fee=Decimal('2.00'),
                total_amount=Decimal('12.80'),
            )
        self.client.force_authenticate(user=admin)

        response = self.client.get('/api/analytics/dashboard/?scope=admin')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        grouped_counts = {
            entry['status']: entry['count']
            for entry in response.data['orders_by_status']
        }
        self.assertEqual(grouped_counts, {
            'pending': 1,
            'completed': 1,
            'uncompleted': 1,
            'cancelled': 1,
        })
