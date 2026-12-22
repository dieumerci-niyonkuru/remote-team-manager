import re

from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Message

# @everyone, @channel and @here tell everyone in a channel, but only when a
# channel admin writes them; from anyone else they are plain words.
EVERYONE = re.compile(r'@(everyone|channel|here)\b', re.I)
# Usernames are email addresses app-wide, so nobody types "@jane@example.com":
# the chat shows first names, and that is what a mention is matched against,
# among the people in the same conversation.
NAMES = re.compile(r'@(\w+)')


def message_link(msg):
    """Opens the message itself; a reply opens its thread."""
    room = msg.room
    link = f'/chat?channel={room.id}&message={msg.reply_to_id or msg.id}'
    if msg.reply_to_id:
        link += f'&reply={msg.id}'
    if room.workspace_id:
        link += f'&ws={room.workspace_id}'
    return link


def mentions_everyone(msg):
    from .serializers import channel_admin
    room = msg.room
    return (room.room_type != 'private' and bool(EVERYONE.search(msg.content or ''))
            and channel_admin(msg.sender, room))


def mentioned_ids(msg):
    """The ids of the people a channel message mentions."""
    room = msg.room
    if room.room_type == 'private' or not msg.content:
        return set()
    others = list(room.participants.exclude(id=msg.sender_id))
    if mentions_everyone(msg):
        return {p.id for p in others}
    by_name = {p.first_name.lower(): p.id for p in others if p.first_name}
    return {by_name[n.lower()] for n in NAMES.findall(msg.content) if n.lower() in by_name}


@receiver(post_save, sender=Message)
def create_mention_notifications(sender, instance, created, **kwargs):
    # Direct messages already tell the other person, so mentions there would
    # only say it twice.
    if not created:
        return
    ids = mentioned_ids(instance)
    if not ids:
        return
    from apps.accounts.models import User
    from apps.notifications.models import create_and_push_notification
    room = instance.room
    verb = f'mentioned everyone in #{room.name}' if mentions_everyone(instance) else f'mentioned you in #{room.name}'
    for user in User.objects.filter(id__in=ids):
        create_and_push_notification(
            recipient=user,
            actor=instance.sender,
            verb=verb,
            description=instance.content[:140],
            category='mention',
            deep_link=message_link(instance),
        )
