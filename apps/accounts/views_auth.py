from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.core.mail import send_mail
from django.conf import settings
from .models import User
from .token_utils import revoke_all_tokens
import logging

logger = logging.getLogger(__name__)


class RequestPasswordResetView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip()
        # Emails are matched without regard to case, so "Name@Company.com"
        # finds the account made as "name@company.com".
        user = User.objects.filter(email__iexact=email, is_active=True).first() if email else None
        if user:
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            reset_url = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}/"

            try:
                send_mail(
                    subject='Reset your RemoTeam password',
                    message=(
                        f'Someone asked to reset the password for your RemoTeam account.\n\n'
                        f'Choose a new password here: {reset_url}\n\n'
                        f'This link works once and expires in 24 hours. '
                        f"If you didn't ask for this, you can ignore this email; your password stays the same."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=True,
                )
            except Exception:
                logger.warning('Email sending failed for password reset (user %s)', user.pk)
        # The answer is the same either way, so nobody can use this form to
        # find out which emails have accounts.

        return Response({'message': 'If that email exists, a reset link has been sent.'})


class ConfirmPasswordResetView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        uid = request.data.get('uid', '')
        token = request.data.get('token', '')
        new_password = str(request.data.get('new_password', ''))

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            return Response({'error': 'This reset link is not valid. Ask for a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        if not default_token_generator.check_token(user, token):
            return Response({'error': 'This reset link has expired or was already used. Ask for a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        # The reset page asks this when it opens, so an old link is caught
        # before anyone types a new password. Nothing changes.
        if request.data.get('check_only') in (True, 'true', '1', 1):
            return Response({'valid': True})

        # The same password rules as signing up: long enough, not too common,
        # not all numbers, and not too close to your name or email.
        try:
            validate_password(new_password, user=user)
        except ValidationError as exc:
            return Response({'error': ' '.join(exc.messages), 'new_password': exc.messages}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()
        # A password reset is usually triggered because the account may be
        # compromised — a stolen refresh token must not keep working for up
        # to 7 more days after the real owner locks the attacker out.
        revoke_all_tokens(user)
        return Response({'message': 'Password reset successful. You can now log in.'})
