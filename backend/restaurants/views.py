from django.db.models import Q
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsAdminRole, IsOwnerOrAdmin, IsRestaurantOwner, ReadOnlyOrAdmin
from .models import Restaurant, RestaurantCategory
from .serializers import RestaurantCategorySerializer, RestaurantSerializer


class RestaurantCategoryViewSet(viewsets.ModelViewSet):
    queryset = RestaurantCategory.objects.all()
    serializer_class = RestaurantCategorySerializer
    permission_classes = [ReadOnlyOrAdmin]


class RestaurantViewSet(viewsets.ModelViewSet):
    serializer_class = RestaurantSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        if self.action == 'create':
            return [IsRestaurantOwner()]
        if self.action in ('update', 'partial_update', 'destroy', 'toggle_open'):
            return [IsOwnerOrAdmin()]
        if self.action == 'approve':
            return [IsAdminRole()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Restaurant.objects.select_related('category', 'owner').all()
        user = self.request.user
        if self.action == 'list' and not (user.is_authenticated and user.role == 'admin'):
            mine = self.request.query_params.get('mine')
            if mine == 'true' and user.is_authenticated:
                qs = qs.filter(owner=user)
            else:
                qs = qs.filter(is_approved=True)

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(cuisine_tags__icontains=search) | Q(city__icontains=search))
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category__slug=category) if not category.isdigit() else qs.filter(category_id=category)
        city = self.request.query_params.get('city')
        if city:
            qs = qs.filter(city__iexact=city)
        min_rating = self.request.query_params.get('min_rating')
        if min_rating:
            qs = qs.filter(rating__gte=min_rating)
        is_open = self.request.query_params.get('is_open')
        if is_open in ('true', 'false'):
            qs = qs.filter(is_open=(is_open == 'true'))
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == 'admin' or user.is_superuser:
            serializer.save()
        else:
            serializer.save(owner=user)

    @action(detail=True, methods=['patch'])
    def toggle_open(self, request, pk=None):
        restaurant = self.get_object()
        restaurant.is_open = not restaurant.is_open
        restaurant.save()
        return Response(RestaurantSerializer(restaurant).data)

    @action(detail=True, methods=['patch'])
    def approve(self, request, pk=None):
        restaurant = self.get_object()
        restaurant.is_approved = not restaurant.is_approved
        restaurant.save()
        return Response(RestaurantSerializer(restaurant).data)
