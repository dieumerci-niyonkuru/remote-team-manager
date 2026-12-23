from django.db import models
from django.conf import settings
from apps.workspaces.models import Workspace


class ChatRoom(models.Model):
    # 'private' is a direct message; 'group' a channel people join; 'workspace'
    # a channel everyone in the workspace is in.
    ROOM_TYPES = (
        ('private', 'Private'),
        ('group', 'Group'),
        ('workspace', 'Workspace'),
    )
    # What a channel is for, which also decides where it sits in the list.
    KINDS = (
        ('general', 'General'),
        ('announcements', 'Announcements'),
        ('department', 'Department'),
        ('project', 'Project'),
        ('topic', 'Topic'),
    )
    POSTING = (
        ('everyone', 'Everyone in the channel'),
        ('admins', 'Channel admins only'),
    )

    name = models.CharField(max_length=255, blank=True, null=True)
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='chat_rooms',
        blank=True,
        null=True,
    )
    room_type = models.CharField(max_length=20, choices=ROOM_TYPES, default='group')
    participants = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='chat_rooms',
        blank=True,
    )
    # What the channel is for, and how people should use it. Shown to
    # everyone in the channel; any member can change them.
    description = models.TextField(blank=True, default='')
    guidelines = models.TextField(blank=True, default='')
    kind = models.CharField(max_length=20, choices=KINDS, default='topic')
    # Private channels can't be found or joined; people are added by a member.
    is_private = models.BooleanField(default=False)
    # Who can start new messages. Everyone in the channel can still reply in threads.
    posting = models.CharField(max_length=10, choices=POSTING, default='everyone')
    # An archived channel is kept to read, but nobody can post in it.
    is_archived = models.BooleanField(default=False)
    archived_at = models.DateTimeField(blank=True, null=True)
    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.SET_NULL,
        related_name='chat_channels',
        blank=True,
        null=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='created_chat_rooms',
        blank=True,
        null=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name or f"Room {self.id}"


class Message(models.Model):
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_messages',
    )
    content = models.TextField()
    reply_to = models.ForeignKey(
        'self',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='replies',
    )
    is_read = models.BooleanField(default=False)
    is_edited = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False)
    is_pinned = models.BooleanField(default=False)
    file_url = models.URLField(max_length=500, blank=True, null=True)
    file_name = models.CharField(max_length=255, blank=True, null=True)
    file_type = models.CharField(max_length=50, blank=True, null=True)
    file_size = models.PositiveBigIntegerField(blank=True, null=True)
    # A message can carry up to ten files: the first one is in the file_*
    # fields above, the rest here as [{"url", "name", "type", "size"}].
    extra_files = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.sender} -> {self.room}"


class MessageReaction(models.Model):
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='reactions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    emoji = models.CharField(max_length=32)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('message', 'user', 'emoji')

    def __str__(self):
        return f"{self.user} reacted {self.emoji} to message {self.message_id}"


class RoomRead(models.Model):
    """How far one person has read in one conversation: the id of the last
    message they have seen. Unread counts and the "New" line come from this."""
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name='reads')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='chat_reads')
    last_read_id = models.PositiveBigIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('room', 'user')


class SavedMessage(models.Model):
    """A message someone kept to come back to. Only they can see it."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='saved_chat_messages')
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='saved_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'message')
        ordering = ['-created_at']


class ReadReceipt(models.Model):
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name='read_receipts')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('message', 'user')


class LinkPreview(models.Model):
    """The preview card of a link shared in chat: fetched once by the server
    (apps/chat/unfurl.py) and kept, so every reader sees it without each one
    fetching the page. `ok` is False when the page had nothing to show."""
    key = models.CharField(max_length=64, unique=True)  # sha256 of the url
    url = models.CharField(max_length=1000)
    ok = models.BooleanField(default=False)
    title = models.CharField(max_length=200, blank=True)
    description = models.CharField(max_length=300, blank=True)
    image = models.CharField(max_length=1000, blank=True)
    site_name = models.CharField(max_length=80, blank=True)
    fetched_at = models.DateTimeField()


class CallRoom(models.Model):
    """Who a call link belongs to. Calls started in chat (keys like
    chat-<room id>-...) follow that chat's members and need no row; any other
    link is claimed by whoever starts or first opens it, and then it is open
    to the people who share a workspace with them and the people they ring."""
    key = models.CharField(max_length=100, unique=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='call_rooms',
    )
    invited = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='call_invites',
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.key
