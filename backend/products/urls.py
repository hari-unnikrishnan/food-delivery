from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import FoodCategoryViewSet, FoodItemViewSet

router = DefaultRouter()
router.register('categories', FoodCategoryViewSet, basename='food-category')
router.register('items', FoodItemViewSet, basename='food-item')

urlpatterns = [
    path('', include(router.urls)),
]
