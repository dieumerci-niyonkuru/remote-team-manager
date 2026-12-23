"""Who's here, and how they want to be reached.

`status` is the connection: 'online' while a RemoTeam tab is open (with a
heartbeat in the last 5 minutes), 'offline' once the last one closes.
`away` is the person's own choice and stays until they change it. Their
status line (custom_status and status_icon) can clear itself at
status_expires_at, and they can pause notifications until a time, or every
evening and weekend through their working hours (on the user).

People only see the presence of those they share a workspace with.
"""
from datetime import timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.db import models
from django.utils.timezone import now

ONLINE_WINDOW = timedelta(minutes=5)
STATUS_ICONS = ('meeting', 'commuting', 'lunch', 'focus', 'sick', 'holiday', 'remote')


class Presence(models.Model):
    # Away used to be a status here too; it's now its own setting (`away`),
    # so going offline and coming back doesn't lose it.
    STATUS_CHOICES = (
        ('online', 'Online'),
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
    status_emoji = models.CharField(max_length=10, blank=True, default='')  # no longer used
    away = models.BooleanField(default=False)
    status_icon = models.CharField(max_length=20, blank=True, default='')
    status_expires_at = models.DateTimeField(null=True, blank=True)
    notifications_paused_until = models.DateTimeField(null=True, blank=True)

    def is_online(self):
        return self.status != 'offline' and (now() - self.last_activity) < ONLINE_WINDOW

    def effective_status(self):
        if not self.is_online():
            return 'offline'
        return 'away' if self.away else 'online'

    def status_line(self):
        """(text, icon), or ('', '') when there's none or it has cleared."""
        if not self.custom_status or (self.status_expires_at and self.status_expires_at <= now()):
            return '', ''
        return self.custom_status, self.status_icon

    def paused_by_hand(self):
        return bool(self.notifications_paused_until and self.notifications_paused_until > now())

    def __str__(self):
        return f"{self.user.username} — {self.effective_status()}"


def zone_of(user):
    try:
        return ZoneInfo(user.timezone) if user.timezone else dt_timezone.utc
    except (ZoneInfoNotFoundError, ValueError):
        return dt_timezone.utc


def working_now(user, at=None):
    """True or False by the person's working hours, in their time zone; None
    when they haven't set any."""
    start, end = getattr(user, 'work_start', None), getattr(user, 'work_end', None)
    if not start or not end:
        return None
    local = (at or now()).astimezone(zone_of(user))
    if str(local.isoweekday()) not in (user.work_days or ''):
        return False
    t = local.time().replace(tzinfo=None)
    if start < end:
        return start <= t < end
    return t >= start or t < end  # hours that run past midnight


def is_paused(user, presence=None):
    """Whether notifications should arrive quietly for this person now."""
    if presence is None:
        presence = getattr(user, 'presence', None)
    if presence is not None and presence.paused_by_hand():
        return True
    return bool(getattr(user, 'pause_outside_hours', False)) and working_now(user) is False


def ring_refusal(user, presence=None, at=None):
    """Why a call shouldn't ring this person now, or '' when it may.
    'not_taking_calls': they set calls to ring no one.
    'outside_hours': they take calls only in their working hours.
    'paused': they paused notifications (or it's outside their hours and
    they asked for quiet then), so calls stay quiet too."""
    choice = getattr(user, 'calls_from', '') or 'everyone'
    if choice == 'nobody':
        return 'not_taking_calls'
    if choice == 'working' and working_now(user, at) is False:
        return 'outside_hours'
    if is_paused(user, presence):
        return 'paused'
    return ''


def work_of(user):
    if not (user.work_start and user.work_end):
        return None
    return {'start': user.work_start.strftime('%H:%M'), 'end': user.work_end.strftime('%H:%M'),
            'days': user.work_days or '', 'timezone': user.timezone or ''}


def public_presence(user):
    """What the people someone works with see about them."""
    p = getattr(user, 'presence', None)  # None when they've never been online
    text, icon = p.status_line() if p else ('', '')
    return {
        'status': p.effective_status() if p else 'offline',
        'status_text': text,
        'status_icon': icon,
        'status_expires_at': p.status_expires_at.isoformat() if (text and p.status_expires_at) else None,
        'paused': is_paused(user, p),
        'notifications_paused_until': p.notifications_paused_until.isoformat() if (p and p.paused_by_hand()) else None,
        'working_now': working_now(user),
        'work': work_of(user),
    }


def visible_user_ids(user):
    """Everyone who shares a workspace with user, and user."""
    from apps.workspaces.models import WorkspaceMember
    mine = WorkspaceMember.objects.filter(user=user).values('workspace_id')
    ids = set(WorkspaceMember.objects.filter(workspace_id__in=mine).values_list('user_id', flat=True))
    ids.add(user.id)
    return ids


def roster_entry(p):
    text, icon = p.status_line()
    return {
        'id': p.user.id,
        'first_name': p.user.first_name,
        'last_name': p.user.last_name,
        'status': p.effective_status(),
        'status_text': text,
        'status_icon': icon,
        'paused': is_paused(p.user, p),
    }


def get_online_users_data(for_user=None):
    """Who's online now. With for_user, only people who share a workspace with
    them. Shared by PresenceViewSet.online_users (REST) and PresenceConsumer
    (WebSocket), so both report the same roster."""
    presences = (Presence.objects.filter(last_activity__gte=now() - ONLINE_WINDOW)
                 .exclude(status='offline').select_related('user'))
    if for_user is not None:
        presences = presences.filter(user_id__in=visible_user_ids(for_user))
    return [roster_entry(p) for p in presences]
