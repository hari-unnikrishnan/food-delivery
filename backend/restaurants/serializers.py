from django.contrib.auth import get_user_model
from django.utils.text import slugify
from rest_framework import serializers
from .models import Restaurant, RestaurantCategory

User = get_user_model()


class RestaurantCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = RestaurantCategory
        fields = ['id', 'name', 'slug', 'icon', 'description']


class RestaurantSerializer(serializers.ModelSerializer):
    owner = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role='restaurant'),
        required=False,
    )
    category_name = serializers.CharField(source='category.name', read_only=True)
    owner_username = serializers.CharField(source='owner.username', read_only=True)

    class Meta:
        model = Restaurant
        fields = [
            'id', 'owner', 'owner_username', 'category', 'category_name',
            'name', 'slug', 'description', 'cuisine_tags', 'address', 'city', 'state',
            'phone', 'email', 'image_url', 'banner_url', 'opening_hours',
            'is_open', 'is_approved', 'delivery_time_mins', 'delivery_fee',
            'min_order_amount', 'rating', 'total_reviews', 'latitude', 'longitude',
            'created_at',
        ]
        read_only_fields = ['id', 'slug', 'rating', 'total_reviews', 'created_at']

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not (user and (getattr(user, 'role', None) == 'admin' or user.is_superuser)):
            fields['owner'].read_only = True
        elif self.instance is None:
            fields['owner'].required = True
        return fields

    def create(self, validated_data):
        base_slug = slugify(validated_data['name'])
        slug = base_slug
        idx = 1
        while Restaurant.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1
        validated_data['slug'] = slug
        return super().create(validated_data)
