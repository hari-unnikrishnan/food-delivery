from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import CartCouponView, CartView, CouponViewSet, OrderViewSet, ReviewViewSet

router = DefaultRouter()
router.register('coupons', CouponViewSet, basename='coupon')
router.register('reviews', ReviewViewSet, basename='review')
router.register('', OrderViewSet, basename='order')

urlpatterns = [
    path('cart/', CartView.as_view(), name='cart'),
    path('cart/coupon/', CartCouponView.as_view(), name='cart-coupon'),
    path('', include(router.urls)),
]
