from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from datetime import timedelta
import secrets
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from products.models import FoodItem
from products.serializers import FoodItemSerializer
from restaurants.models import Restaurant
from restaurants.serializers import RestaurantSerializer
from .models import Address, CustomerProfile, PasswordResetCode
from .permissions import IsAdminRole
from .serializers import (
    AddressSerializer,
    CustomTokenObtainPairSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def get(self, request, *args, **kwargs):
        return Response(
            {
                'detail': 'Send a POST request with username, email, and password to register a customer account.',
                'required_fields': ['username', 'email', 'password'],
                'optional_fields': ['full_name', 'first_name', 'last_name', 'phone', 'confirm_password'],
            },
            status=status.HTTP_200_OK,
        )


class AuthLoginThrottle(AnonRateThrottle):
    scope = 'auth_login'


class PasswordResetThrottle(AnonRateThrottle):
    scope = 'password_reset'


class PasswordResetVerifyThrottle(AnonRateThrottle):
    scope = 'password_reset_verify'


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        if not email:
            return Response({'email': ['This field is required.']}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if settings.EMAIL_BACKEND == 'django.core.mail.backends.console.EmailBackend':
            delivery_channel = 'console'
            detail = (
                'Email delivery is using the Django console. If this account can reset its password, '
                'the verification code is printed in the backend terminal.'
            )
        elif settings.EMAIL_BACKEND == 'django.core.mail.backends.dummy.EmailBackend':
            delivery_channel = 'unavailable'
            detail = 'Email delivery is not configured on this server. Configure SMTP to request a reset code.'
        else:
            delivery_channel = 'email'
            detail = 'If this account can reset its password by email, a verification code has been sent.'

        if user and user.has_usable_password() and delivery_channel != 'unavailable':
            now = timezone.now()
            code = f'{secrets.randbelow(1_000_000):06d}'
            with transaction.atomic():
                PasswordResetCode.objects.filter(
                    user=user,
                    used_at__isnull=True,
                ).update(used_at=now)
                PasswordResetCode.objects.create(
                    user=user,
                    code_hash=make_password(code),
                    expires_at=now + timedelta(minutes=10),
                )
                send_mail(
                    'Your ZestCraft password reset code',
                    f'Your password reset code is {code}. It expires in 10 minutes.\n\n'
                    'If you did not request this code, you can ignore this email.',
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    fail_silently=False,
                )

        return Response({'detail': detail, 'delivery_channel': delivery_channel})


class PasswordResetCodeConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetVerifyThrottle]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        code = (request.data.get('code') or '').strip()
        password = request.data.get('password')
        confirm_password = request.data.get('confirm_password')

        if not email or not code or not password or not confirm_password:
            return Response(
                {'detail': 'Email, verification code, and both password fields are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if password != confirm_password:
            return Response({'confirm_password': ['Passwords do not match.']}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        with transaction.atomic():
            reset_code = PasswordResetCode.objects.select_for_update().filter(
                user__email__iexact=email,
                user__is_active=True,
                user__password__isnull=False,
                used_at__isnull=True,
            ).order_by('-created_at').first()

            if (
                reset_code is None
                or reset_code.expires_at <= now
                or reset_code.attempts >= 5
                or not reset_code.user.has_usable_password()
            ):
                return Response(
                    {'detail': 'The verification code is invalid or expired. Request a new code.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not check_password(code, reset_code.code_hash):
                reset_code.attempts += 1
                reset_code.save(update_fields=['attempts'])
                return Response(
                    {'detail': 'The verification code is invalid or expired. Request a new code.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                validate_password(password, user=reset_code.user)
            except DjangoValidationError as exc:
                return Response({'password': exc.messages}, status=status.HTTP_400_BAD_REQUEST)

            reset_code.user.set_password(password)
            reset_code.user.save(update_fields=['password'])
            reset_code.used_at = now
            reset_code.save(update_fields=['used_at'])

        return Response({'detail': 'Your password has been reset. You can now sign in.'})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, uidb64, token):
        password = request.data.get('password')
        confirm_password = request.data.get('confirm_password')
        if not password or not confirm_password:
            return Response({'detail': 'Enter and confirm your new password.'}, status=status.HTTP_400_BAD_REQUEST)
        if password != confirm_password:
            return Response({'confirm_password': ['Passwords do not match.']}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user_id = force_str(urlsafe_base64_decode(uidb64))
            user = User._default_manager.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if user is None or not default_token_generator.check_token(user, token):
            return Response(
                {'detail': 'This password reset link is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            return Response({'password': exc.messages}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(password)
        user.save(update_fields=['password'])
        return Response({'detail': 'Your password has been reset. You can now sign in.'})


class CustomLoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthLoginThrottle]


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthLoginThrottle]

    def post(self, request):
        token = request.data.get('credential') or request.data.get('id_token')
        if not token:
            return Response({'detail': 'Google ID token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        client_id = getattr(settings, 'GOOGLE_CLIENT_ID', '')
        if not client_id or client_id == 'your_google_client_id':
            return Response(
                {'detail': 'Google OAuth Client ID is not configured on the server.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            idinfo = google_id_token.verify_oauth2_token(
                token,
                google_requests.Request(),
                client_id,
            )
        except Exception:
            return Response({'detail': 'Invalid or expired Google token.'}, status=status.HTTP_401_UNAUTHORIZED)

        if idinfo.get('iss') not in ('accounts.google.com', 'https://accounts.google.com'):
            return Response({'detail': 'Invalid Google token issuer.'}, status=status.HTTP_401_UNAUTHORIZED)

        if not idinfo.get('email_verified'):
            return Response({'detail': 'Google email address is not verified.'}, status=status.HTTP_400_BAD_REQUEST)

        email = idinfo['email'].strip().lower()
        user = User.objects.filter(email__iexact=email).first()

        if user:
            if user.role == 'admin' or user.is_superuser:
                return Response(
                    {'detail': 'Administrator accounts must sign in using username and password.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not user.is_active:
                return Response({'detail': 'Account is disabled.'}, status=status.HTTP_403_FORBIDDEN)
            if not user.avatar_url and idinfo.get('picture'):
                user.avatar_url = idinfo['picture']
                user.save(update_fields=['avatar_url'])
        else:
            base_username = email.split('@')[0][:24] or 'customer'
            username = base_username
            idx = 1
            while User.objects.filter(username__iexact=username).exists():
                username = f"{base_username}_{idx}"
                idx += 1

            user = User(
                username=username,
                email=email,
                first_name=idinfo.get('given_name', ''),
                last_name=idinfo.get('family_name', ''),
                avatar_url=idinfo.get('picture', ''),
                role='customer',
                is_staff=False,
                is_superuser=False,
                is_verified=True,
            )
            user.set_unusable_password()
            user.save()

        CustomerProfile.objects.get_or_create(user=user)
        refresh = RefreshToken.for_user(user)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user_id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
            'user': UserSerializer(user).data,
        })


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        CustomerProfile.objects.get_or_create(user=request.user)
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        user = request.user
        for field in ('first_name', 'last_name', 'phone', 'avatar_url', 'email'):
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save()
        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        for pfield in ('bio', 'preferred_cuisine', 'date_of_birth'):
            if pfield in request.data:
                setattr(profile, pfield, request.data[pfield])
        profile.save()
        return Response(UserSerializer(user).data)


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        items = profile.wishlist.select_related('restaurant', 'category').all()
        return Response(FoodItemSerializer(items, many=True).data)

    def post(self, request):
        food_id = request.data.get('food_item_id')
        try:
            food = FoodItem.objects.get(pk=food_id)
        except FoodItem.DoesNotExist:
            return Response({'detail': 'Food item not found.'}, status=status.HTTP_404_NOT_FOUND)
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        if profile.wishlist.filter(pk=food.pk).exists():
            profile.wishlist.remove(food)
            added = False
        else:
            profile.wishlist.add(food)
            added = True
        return Response({'added': added, 'wishlist_ids': list(profile.wishlist.values_list('id', flat=True))})


class RestaurantWishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        restaurants = profile.wishlisted_restaurants.all()
        return Response(RestaurantSerializer(restaurants, many=True).data)

    def post(self, request):
        restaurant_id = request.data.get('restaurant_id')
        try:
            restaurant = Restaurant.objects.get(pk=restaurant_id)
        except (Restaurant.DoesNotExist, TypeError, ValueError):
            return Response({'detail': 'Restaurant not found.'}, status=status.HTTP_404_NOT_FOUND)

        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        if profile.wishlisted_restaurants.filter(pk=restaurant.pk).exists():
            profile.wishlisted_restaurants.remove(restaurant)
            added = False
        else:
            profile.wishlisted_restaurants.add(restaurant)
            added = True
        return Response({
            'added': added,
            'restaurant_wishlist_ids': list(profile.wishlisted_restaurants.values_list('id', flat=True)),
        })


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class AdminUserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-date_joined')
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]

    @action(detail=True, methods=['patch'])
    def toggle_active(self, request, pk=None):
        user = self.get_object()
        user.is_active = not user.is_active
        user.save()
        return Response(UserSerializer(user).data)
