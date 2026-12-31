from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Address, CustomerProfile

User = get_user_model()


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = [
            'id', 'label', 'street_address', 'apartment', 'city',
            'state', 'postal_code', 'country', 'latitude', 'longitude',
            'is_default', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class CustomerProfileSerializer(serializers.ModelSerializer):
    wishlist_ids = serializers.PrimaryKeyRelatedField(source='wishlist', many=True, read_only=True)
    restaurant_wishlist_ids = serializers.PrimaryKeyRelatedField(
        source='wishlisted_restaurants',
        many=True,
        read_only=True,
    )

    class Meta:
        model = CustomerProfile
        fields = [
            'bio', 'date_of_birth', 'preferred_cuisine', 'loyalty_points',
            'wishlist_ids', 'restaurant_wishlist_ids',
        ]


class UserSerializer(serializers.ModelSerializer):
    customer_profile = CustomerProfileSerializer(read_only=True)
    addresses = AddressSerializer(many=True, read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'phone', 'avatar_url', 'is_verified', 'is_active',
            'date_joined', 'customer_profile', 'addresses',
        ]
        read_only_fields = ['id', 'date_joined', 'is_verified']


class RegisterSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = [
            'full_name', 'username', 'email', 'password', 'confirm_password',
            'first_name', 'last_name', 'phone',
        ]

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value.strip()).exists():
            raise serializers.ValidationError('This username is already taken.')
        return value.strip()

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value.strip()).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value.strip().lower()

    def validate(self, attrs):
        pw = attrs.get('password')
        cpw = attrs.pop('confirm_password', None)
        if cpw is not None and pw != cpw:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        full_name = validated_data.pop('full_name', '').strip()
        if full_name and not validated_data.get('first_name'):
            parts = full_name.split(' ', 1)
            validated_data['first_name'] = parts[0]
            validated_data['last_name'] = parts[1] if len(parts) > 1 else ''
        password = validated_data.pop('password')

        # Public registration always creates a customer account only
        user = User(**validated_data, role='customer', is_staff=False, is_superuser=False)
        user.set_password(password)
        user.save()
        CustomerProfile.objects.get_or_create(user=user)
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or '').strip()
        if '@' in identifier:
            matched = User.objects.filter(email__iexact=identifier).first()
            if matched:
                attrs[self.username_field] = matched.username
        data = super().validate(attrs)
        data['user_id'] = self.user.id
        data['username'] = self.user.username
        data['email'] = self.user.email
        data['role'] = 'admin' if self.user.is_superuser else self.user.role
        data['user'] = UserSerializer(self.user).data
        return data
