from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from orders.models import Order
from restaurants.models import Restaurant, RestaurantCategory
from .models import DeliveryAssignment, DeliveryPartner

User = get_user_model()


class SimulatedDeliveryRouteTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username='route_customer',
            password='CustomerPass@123',
            phone='+1 555 010 0199',
        )
        owner = User.objects.create_user(
            username='route_owner',
            password='OwnerPass@123',
            role='restaurant',
        )
        category = RestaurantCategory.objects.create(name='Route Test', slug='route-test')
        restaurant = Restaurant.objects.create(
            owner=owner,
            category=category,
            name='Route Test Kitchen',
            slug='route-test-kitchen',
            address='1 Test Street',
            city='Bengaluru',
            phone='555-0100',
            latitude=Decimal('12.000000'),
            longitude=Decimal('77.000000'),
        )
        self.order = Order.objects.create(
            customer=self.customer,
            restaurant=restaurant,
            delivery_address_snapshot={
                'street_address': '2 Test Street',
                'city': 'Bengaluru',
                'latitude': '14.000000',
                'longitude': '79.000000',
            },
            subtotal=Decimal('10.00'),
            tax_amount=Decimal('0.80'),
            delivery_fee=Decimal('2.00'),
            total_amount=Decimal('12.80'),
        )
        rider = User.objects.create_user(
            username='route_rider',
            password='RiderPass@123',
            role='delivery',
        )
        partner = DeliveryPartner.objects.create(user=rider)
        self.assignment = DeliveryAssignment.objects.create(
            order=self.order,
            partner=partner,
            status='picked_up',
            route_progress=70,
        )
        self.client.force_authenticate(user=self.customer)

    def test_simulated_ping_interpolates_route_and_logs_near_destination_sms(self):
        with self.assertLogs('delivery.sms', level='WARNING') as captured:
            response = self.client.post(
                f'/api/delivery/assignments/{self.assignment.id}/update_location/',
                {'tracking_mode': 'simulated'},
                format='json',
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['route_progress'], 85)
        self.assertEqual(response.data['current_lat'], '13.700000')
        self.assertEqual(response.data['current_lng'], '78.700000')
        self.assertIn('near_destination', captured.output[0])
        self.assertIn('not sent', captured.output[0])
        self.assertIn('***0199', captured.output[0])
        self.assertNotIn('555 010 0199', captured.output[0])

        response = self.client.post(
            f'/api/delivery/assignments/{self.assignment.id}/update_location/',
            {'tracking_mode': 'simulated'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['route_progress'], 100)
        self.assertEqual(response.data['current_lat'], '14.000000')
        self.assertEqual(response.data['current_lng'], '79.000000')

    def test_simulated_route_cannot_move_before_pickup(self):
        self.assignment.status = 'accepted'
        self.assignment.save(update_fields=['status'])

        response = self.client.post(
            f'/api/delivery/assignments/{self.assignment.id}/update_location/',
            {'tracking_mode': 'simulated'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['detail'], 'The simulated route can only move after pickup.')


class DeliveryPartnerAdminDetailsTests(APITestCase):
    def test_admin_can_load_full_delivery_partner_account_details(self):
        admin = User.objects.create_user(
            username='delivery_details_admin',
            password='AdminPass@123',
            role='admin',
        )
        rider = User.objects.create_user(
            username='complete_rider',
            password='RiderPass@123',
            role='delivery',
            first_name='Hari',
            last_name='Rider',
            email='rider@example.com',
            phone='+91 90000 12345',
            is_active=True,
        )
        partner = DeliveryPartner.objects.create(
            user=rider,
            vehicle_type='bike',
            vehicle_number='KA01AB1234',
            license_number='DL-TEST-123',
            is_approved=True,
            total_deliveries=14,
            total_earnings=Decimal('350.00'),
            rating=Decimal('4.85'),
        )
        self.client.force_authenticate(user=admin)

        response = self.client.get('/api/delivery/partners/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        details = next(item for item in response.data['results'] if item['id'] == partner.id)
        self.assertEqual(details['full_name'], 'Hari Rider')
        self.assertEqual(details['username'], 'complete_rider')
        self.assertEqual(details['email'], 'rider@example.com')
        self.assertEqual(details['phone'], '+91 90000 12345')
        self.assertTrue(details['account_is_active'])
        self.assertTrue(details['account_is_verified'])
        self.assertEqual(details['vehicle_number'], 'KA01AB1234')
        self.assertEqual(details['license_number'], 'DL-TEST-123')
        self.assertEqual(details['total_deliveries'], 14)
        self.assertEqual(details['total_earnings'], '350.00')
        self.assertEqual(details['rating'], '4.85')
