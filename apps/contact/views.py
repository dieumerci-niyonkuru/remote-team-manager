import logging

from django.conf import settings
from django.core.mail import send_mail
from rest_framework import generics, permissions

from .models import ContactMessage
from .serializers import ContactMessageSerializer

logger = logging.getLogger(__name__)


class ContactMessageCreateView(generics.CreateAPIView):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = [permissions.AllowAny]

    def perform_create(self, serializer):
        instance = serializer.save()
        try:
            send_mail(
                subject=f'New contact message: {instance.subject}',
                message=f'From: {instance.name} <{instance.email}>\n\n{instance.message}',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[settings.CONTACT_RECIPIENT_EMAIL],
                fail_silently=True,
            )
        except Exception:
            logger.warning('Contact notification email failed to send')
