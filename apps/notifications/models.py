from django.db import models
from django.conf import settings
from django.contrib.contenttypes.models import ContentType
from django.contrib.contenttypes.fields import GenericForeignKey


class Notification(models.Model):
    PRIORITY_CHOICES = (
        ('low', 'Low'),
        ('normal', 'Normal'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    )
    CATEGORY_CHOICES = (
        ('mention', 'Mention'),
        ('message', 'Message'),
        ('task', 'Task'),
        ('project', 'Project'),
        ('invite', 'Invitation'),
        ('system', 'System'),
        ('reaction', 'Reaction'),
        ('comment', 'Comment'),
        ('time_off', 'Time off'),
        ('time', 'Time tracking'),
        ('game', 'Game Room'),
        ('hiring', 'Hiring'),
        ('poll', 'Polls'),
        ('survey', 'Surveys'),
        ('call', 'Calls'),
    )

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications_sent',
        null=True,
        blank=True,
    )
    verb = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='normal')
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='system')
    deep_link = models.CharField(max_length=500, blank=True, default='')
    target_content_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    target_object_id = models.PositiveIntegerField(null=True, blank=True)
    target = GenericForeignKey('target_content_type', 'target_object_id')
    timestamp = models.DateTimeField(auto_now_add=True)
    unread = models.BooleanField(default=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"[{self.category}] {self.recipient} — {self.verb}"


def create_and_push_notification(recipient, actor=None, verb='', description='',
                                  category='system', priority='normal', deep_link='', quiet=None):
    """Creates a Notification row and pushes it live to the recipient's
    notify_<id> WebSocket group. The only path that should create a
    Notification — NotificationConsumer only delivers what comes through here.

    Returns None, creating nothing, when the recipient turned this kind of
    notification off. While they've paused notifications (or it's outside
    their working hours and they asked for quiet then), it's pushed with
    quiet=True: it goes in their list without a pop-up. Pass quiet=True to
    send it that way regardless.
    """
    if category in (getattr(recipient, 'notify_off', None) or []):
        return None
    if quiet is None:
        try:
            from apps.presence.models import is_paused
            quiet = is_paused(recipient)
        except Exception:
            quiet = False
    notif = Notification.objects.create(
        recipient=recipient, actor=actor, verb=verb, description=description,
        category=category, priority=priority, deep_link=deep_link,
    )
    try:
        from asgiref.sync import async_to_sync
        from channels.layers import get_channel_layer
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f'notify_{recipient.id}',
                {
                    'type': 'send_notification',
                    'notification': {
                        'id': notif.id,
                        'verb': notif.verb,
                        'description': notif.description,
                        'category': notif.category,
                        'priority': notif.priority,
                        'deep_link': notif.deep_link,
                        'timestamp': notif.timestamp.isoformat(),
                        'unread': True,
                        'actor_id': actor.id if actor else None,
                        # Usernames are email addresses: never in place of a name.
                        'actor_name': (actor.get_full_name() or actor.username.split('@')[0]) if actor else None,
                        'quiet': quiet,
                    },
                },
            )
    except Exception:
        pass
    return notif


def notify_member_joined(invite, user):
    """Tell whoever sent an invite that the person joined."""
    inviter = invite.invited_by
    if not inviter or inviter.id == user.id:
        return
    create_and_push_notification(
        recipient=inviter, actor=user,
        verb=f'joined {invite.workspace.name}',
        description='Accepted your invitation',
        category='invite',
        deep_link=f'/team?ws={invite.workspace_id}',
    )
    from apps.integrations.delivery import notify_workspace
    notify_workspace(invite.workspace_id, 'member_joined', f'{user.full_name} joined {invite.workspace.name}',
                     f'{user.full_name} accepted an invitation from {inviter.full_name}.', link='/team')


class Invite(models.Model):
    """An invitation to a workspace.

    With an email it's for that one person and works once. Without one it's a
    link to share: anyone with it can join until it expires or, when
    `max_uses` is set, until that many people have joined.
    """
    workspace = models.ForeignKey(
        'workspaces.Workspace',
        on_delete=models.CASCADE,
        related_name='invites',
    )
    email = models.EmailField(blank=True, default='')
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, default='viewer')
    token = models.CharField(max_length=64, unique=True)
    note = models.CharField(max_length=300, blank=True, default='')
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    uses = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    accepted = models.BooleanField(default=False)

    def __str__(self):
        return f"Invite {self.email or 'link'} to {self.workspace}"


class InviteUse(models.Model):
    """Someone who joined through an invitation (who used a shared link)."""
    invite = models.ForeignKey(Invite, on_delete=models.CASCADE, related_name='joins')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='invite_joins')
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-joined_at']
        unique_together = ('invite', 'user')
