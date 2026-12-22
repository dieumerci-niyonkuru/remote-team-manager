from typing import Any, Dict, Optional
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError
from rest_framework.validators import UniqueValidator
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User

AVATAR_MAX_BYTES = 5 * 1024 * 1024


class UserSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField(read_only=True)
    remove_avatar = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'role', 'avatar', 'avatar_url', 'remove_avatar',
                  'bio', 'phone', 'headline', 'location', 'timezone', 'has_completed_onboarding')
        extra_kwargs = {
            'avatar': {'write_only': True},
            'role': {'read_only': True},
            # The sign-in name; changing it from a profile form could take
            # someone else's address as a sign-in name.
            'username': {'read_only': True},
        }

    def validate_email(self, value: str) -> str:
        value = (value or '').strip()
        if not value:
            raise serializers.ValidationError('Enter your email address.')
        taken = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            taken = taken.exclude(pk=self.instance.pk)
        if taken.exists():
            # Two accounts with one address would make signing in fail for both.
            raise serializers.ValidationError('Another account already uses this email.')
        return value

    def validate_avatar(self, value):
        if value and getattr(value, 'size', 0) > AVATAR_MAX_BYTES:
            raise serializers.ValidationError('Choose a picture under 5 MB.')
        return value

    def update(self, instance: User, validated_data: Dict[str, Any]) -> User:
        remove = validated_data.pop('remove_avatar', False)
        new_avatar = validated_data.pop('avatar', None)
        if (remove or new_avatar) and instance.avatar:
            instance.avatar.delete(save=False)  # the old picture's file goes too
        if new_avatar:
            instance.avatar = new_avatar
        elif remove:
            instance.avatar = None
        return super().update(instance, validated_data)

    def validate_headline(self, value: str) -> str:
        return ' '.join((value or '').split())

    def validate_location(self, value: str) -> str:
        return ' '.join((value or '').split())

    def validate_timezone(self, value: str) -> str:
        value = (value or '').strip()
        if not value:
            return ''
        from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise serializers.ValidationError('Choose a time zone from the list, like Africa/Kigali.')
        return value

    def get_avatar_url(self, obj: User) -> Optional[str]:
        request = self.context.get('request')
        if obj.avatar and request:
            return request.build_absolute_uri(obj.avatar.url)
        return None

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, 
        required=True, 
        validators=[validate_password],
        error_messages={'required': 'Please provide a password.'}
    )
    password2 = serializers.CharField(
        write_only=True, 
        required=True,
        error_messages={'required': 'Please confirm your password.'}
    )
    email = serializers.EmailField(
        required=True, 
        validators=[UniqueValidator(queryset=User.objects.all(), lookup='iexact', message="This email is already in use.")],
        error_messages={'required': 'Please enter your email address.', 'invalid': 'Please enter a valid email.'}
    )

    class Meta:
        model = User
        # 'role' is deliberately excluded — it must always default to 'guest'
        # at registration, never be settable by the registering client.
        fields = ('password', 'password2', 'email', 'first_name', 'last_name', 'avatar')

    def validate(self, attrs: Dict[str, Any]) -> Dict[str, Any]:
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password2": "Passwords do not match. Please try again."})
        return attrs

    def create(self, validated_data: Dict[str, Any]) -> User:
        validated_data.pop('password2')
        # Use email as username automatically
        email = validated_data.get('email')
        validated_data['username'] = email
        try:
            user = User.objects.create_user(**validated_data)
        except IntegrityError:
            # Race condition: two simultaneous registrations with the same email,
            # or the username/email unique constraint fires after UniqueValidator passed.
            raise serializers.ValidationError({
                "email": "An account with this email already exists. Please sign in instead."
            })
        return user

import logging

logger = logging.getLogger(__name__)

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    email = serializers.EmailField(required=False, help_text='User email for login (optional, will be used as username if provided)')
    username = serializers.CharField(required=False, help_text='Username for login (optional)')

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        if self.username_field in self.fields:
            self.fields[self.username_field].required = False

    def validate(self, attrs: Dict[str, Any]) -> Dict[str, Any]:
        email = attrs.get('email')
        username = attrs.get('username')
        login_value = email or username or ''
        if '@' in login_value:
            # Oldest account first if an address was ever used twice, so a
            # copied address can't stop the real owner signing in.
            u = User.objects.filter(email__iexact=login_value).order_by('id').first()
            attrs[self.username_field] = u.username if u else login_value
        elif login_value:
            attrs[self.username_field] = login_value

        data = super().validate(attrs)
        
        # Include detailed user data in response
        user_data = UserSerializer(self.user).data
        
        return {
            "data": {
                "access": data['access'],
                "refresh": data['refresh'],
                "user": user_data
            },
            "message": "Welcome back! Login successful."
        }
