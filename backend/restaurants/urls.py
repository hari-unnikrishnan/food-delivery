from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import RestaurantCategoryViewSet, RestaurantViewSet

router = DefaultRouter()
router.register('categories', RestaurantCategoryViewSet, basename='restaurant-category')
router.register('', RestaurantViewSet, basename='restaurant')

urlpatterns = [
    path('', include(router.urls)),
]
