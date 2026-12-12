from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils.timezone import now
from .models import Presence, get_online_users_data
from .serializers import PresenceSerializer
from apps.accounts.models import User


class PresenceViewSet(viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'])
    def online_users(self, request):
        return Response({'data': get_online_users_data()})

    @action(detail=False, methods=['post'])
    def heartbeat(self, request):
        presence, _ = Presence.objects.get_or_create(user=request.user)
        presence.last_activity = now()
        if presence.status == 'offline':
            presence.status = 'online'
        presence.save(update_fields=['last_activity', 'status'])
        return Response({'status': presence.effective_status()})

    @action(detail=False, methods=['post'])
    def set_status(self, request):
        new_status = request.data.get('status', 'online')
        custom_status = request.data.get('custom_status', '')
        status_emoji = request.data.get('status_emoji', '')
        valid_statuses = ['online', 'away', 'busy', 'dnd', 'offline']
        if new_status not in valid_statuses:
            return Response({'error': f'Invalid status. Choose from: {valid_statuses}'}, status=status.HTTP_400_BAD_REQUEST)
        presence, _ = Presence.objects.get_or_create(user=request.user)
        presence.status = new_status
        presence.custom_status = custom_status
        presence.status_emoji = status_emoji
        presence.last_activity = now()
        presence.save()
        return Response({'status': new_status, 'custom_status': custom_status, 'status_emoji': status_emoji})

    @action(detail=False, methods=['get'])
    def my_status(self, request):
        presence, _ = Presence.objects.get_or_create(user=request.user)
        return Response({
            'status': presence.effective_status(),
            'custom_status': presence.custom_status,
            'status_emoji': presence.status_emoji,
            'last_activity': presence.last_activity.isoformat(),
        })
