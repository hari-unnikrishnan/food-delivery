from django.utils.text import slugify
from rest_framework import serializers
from .models import FoodCategory, FoodImage, FoodItem


class FoodCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodCategory
        fields = ['id', 'restaurant', 'name', 'slug', 'image_url', 'description', 'is_active']
        read_only_fields = ['id', 'slug']

    def create(self, validated_data):
        base_slug = slugify(validated_data['name'])
        slug = base_slug
        idx = 1
        while FoodCategory.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1
        validated_data['slug'] = slug
        return super().create(validated_data)


class FoodImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodImage
        fields = ['id', 'image_url', 'alt_text', 'is_primary']


class FoodItemSerializer(serializers.ModelSerializer):
    restaurant_name = serializers.CharField(source='restaurant.name', read_only=True)
    restaurant_delivery_time = serializers.IntegerField(source='restaurant.delivery_time_mins', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    effective_price = serializers.DecimalField(max_digits=8, decimal_places=2, read_only=True)
    images = FoodImageSerializer(many=True, read_only=True)

    class Meta:
        model = FoodItem
        fields = [
            'id', 'restaurant', 'restaurant_name', 'restaurant_delivery_time',
            'category', 'category_name', 'name', 'slug', 'description',
            'price', 'discount_price', 'effective_price', 'image_url',
            'is_veg', 'is_available', 'is_featured', 'stock_quantity',
            'prep_time_mins', 'calories', 'rating', 'total_reviews',
            'images', 'created_at',
        ]
        read_only_fields = ['id', 'slug', 'rating', 'total_reviews', 'created_at']

    def create(self, validated_data):
        base_slug = slugify(validated_data['name'])
        slug = base_slug
        idx = 1
        while FoodItem.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1
        validated_data['slug'] = slug
        return super().create(validated_data)
