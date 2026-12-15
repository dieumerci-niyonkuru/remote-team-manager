from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Message
import re


@receiver(post_save, sender=Message)
def create_mention_notifications(sender, instance, created, **kwargs):
    if not created:
        return
    content = instance.content
    mentions = re.findall(r'@(\w+)', content)
    if not mentions:
        return
    from apps.notifications.models import create_and_push_notification
    # Usernames are the user's email app-wide, so nobody actually types
    # "@jane.doe@example.com" — the UI only ever shows first_name, which is
    # what a human typing a mention matches against. Scoped to the room's
    # own participants, since that's the universe of people being mentioned.
    participants = {
        p.first_name.lower(): p
        for p in instance.room.participants.exclude(id=instance.sender_id)
        if p.first_name
    }
    for name in mentions:
        user = participants.get(name.lower())
        if user:
            create_and_push_notification(
                recipient=user,
                actor=instance.sender,
                verb=f'mentioned you in a message: "{content[:50]}"',
                category='mention',
                deep_link=f'/chat?channel={instance.room_id}' + (f'&ws={instance.room.workspace_id}' if instance.room.workspace_id else ''),
            )
