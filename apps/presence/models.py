from django.db import models
from django.conf import settings
from django.utils.timezone import now


class Presence(models.Model):
    STATUS_CHOICES = (
        ('online', 'Online'),
        ('away', 'Away'),
        ('busy', 'Busy'),
        ('dnd', 'Do Not Disturb'),
        ('offline', 'Offline'),
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='presence',
    )
    last_activity = models.DateTimeField(default=now)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='offline')
    custom_status = models.CharField(max_length=100, blank=True, default='')
    status_emoji = models.CharField(max_length=10, blank=True, default='')

    def is_online(self):
        from datetime import timedelta
        return (now() - self.last_activity) < timedelta(seconds=300)

    def effective_status(self):
        if self.status == 'dnd':
            return 'dnd'
        if not self.is_online():
            return 'offline'
        return self.status

    def __str__(self):
        return f"{self.user.username} — {self.effective_status()}"


def get_online_users_data():
    """Shared by PresenceViewSet.online_users (REST) and PresenceConsumer
    (WebSocket) so both ever report the exact same roster."""
    from datetime import timedelta
    threshold = now() - timedelta(minutes=5)
    presences = Presence.objects.filter(
        last_activity__gte=threshold
    ).select_related('user').exclude(status='offline')
    return [
        {
            'id': p.user.id,
            'username': p.user.username,
            'first_name': p.user.first_name,
            'last_name': p.user.last_name,
            'status': p.effective_status(),
            'custom_status': p.custom_status,
            'status_emoji': p.status_emoji,
        }
        for p in presences
    ]
