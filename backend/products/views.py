from django.db.models import Q
from rest_framework import permissions, viewsets
from accounts.permissions import IsRestaurantOwner
from .models import FoodCategory, FoodItem
from .serializers import FoodCategorySerializer, FoodItemSerializer


class FoodCategoryViewSet(viewsets.ModelViewSet):
    queryset = FoodCategory.objects.filter(is_active=True)
    serializer_class = FoodCategorySerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [IsRestaurantOwner()]


class FoodItemViewSet(viewsets.ModelViewSet):
    serializer_class = FoodItemSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [IsRestaurantOwner()]

    def get_queryset(self):
        qs = FoodItem.objects.select_related('restaurant', 'category').prefetch_related('images').all()
        params = self.request.query_params
        restaurant_id = params.get('restaurant')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        category = params.get('category')
        if category:
            qs = qs.filter(category__slug=category) if not category.isdigit() else qs.filter(category_id=category)
        search = params.get('search')
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search) | Q(restaurant__name__icontains=search))
        is_veg = params.get('is_veg')
        if is_veg in ('true', 'false'):
            qs = qs.filter(is_veg=(is_veg == 'true'))
        is_featured = params.get('is_featured')
        if is_featured == 'true':
            qs = qs.filter(is_featured=True)
        min_price = params.get('min_price')
        if min_price:
            qs = qs.filter(price__gte=min_price)
        max_price = params.get('max_price')
        if max_price:
            qs = qs.filter(price__lte=max_price)
        min_rating = params.get('min_rating')
        if min_rating:
            qs = qs.filter(rating__gte=min_rating)
        mine = params.get('mine')
        if mine == 'true' and self.request.user.is_authenticated:
            qs = qs.filter(restaurant__owner=self.request.user)
        return qs
