from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from .models import Restaurant, RestaurantCategory

User = get_user_model()


class RestaurantCreationTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username='restaurant_admin',
            password='Safe-Admin-Pass-53!',
            role='admin',
        )
        self.owner = User.objects.create_user(
            username='restaurant_owner',
            password='Safe-Owner-Pass-53!',
            role='restaurant',
        )
        self.other_owner = User.objects.create_user(
            username='other_restaurant_owner',
            password='Safe-Other-Pass-53!',
            role='restaurant',
        )
        self.category = RestaurantCategory.objects.create(
            name='Test Cuisine',
            slug='test-cuisine',
        )
        self.payload = {
            'name': 'New Test Kitchen',
            'category': self.category.pk,
            'address': '42 Market Street',
            'city': 'Bengaluru',
            'state': 'Karnataka',
            'phone': '+91 80000 12345',
        }

    def test_admin_can_create_restaurant_for_selected_owner_with_state(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            '/api/restaurants/',
            {**self.payload, 'owner': self.owner.pk},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        restaurant = Restaurant.objects.get(pk=response.data['id'])
        self.assertEqual(restaurant.owner, self.owner)
        self.assertEqual(restaurant.state, 'Karnataka')

    def test_restaurant_owner_cannot_assign_new_restaurant_to_another_owner(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            '/api/restaurants/',
            {**self.payload, 'owner': self.other_owner.pk},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        restaurant = Restaurant.objects.get(pk=response.data['id'])
        self.assertEqual(restaurant.owner, self.owner)
