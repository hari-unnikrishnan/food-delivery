from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    AddressViewSet,
    AdminUserViewSet,
    CustomLoginView,
    GoogleAuthView,
    LogoutView,
    MeView,
    PasswordResetCodeConfirmView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RegisterView,
    RestaurantWishlistView,
    WishlistView,
)

router = DefaultRouter()
router.register('addresses', AddressViewSet, basename='address')
router.register('users', AdminUserViewSet, basename='admin-users')

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', CustomLoginView.as_view(), name='login'),
    path('password-reset/', PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password-reset/confirm/', PasswordResetCodeConfirmView.as_view(), name='password-reset-code-confirm'),
    path(
        'password-reset/<str:uidb64>/<str:token>/',
        PasswordResetConfirmView.as_view(),
        name='password-reset-confirm',
    ),
    path('google/', GoogleAuthView.as_view(), name='google-auth'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('profile/', MeView.as_view(), name='profile'),
    path('me/', MeView.as_view(), name='me'),
    path('wishlist/', WishlistView.as_view(), name='wishlist'),
    path('wishlist/restaurants/', RestaurantWishlistView.as_view(), name='restaurant-wishlist'),
    path('', include(router.urls)),
]
