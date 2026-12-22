from rest_framework import serializers
from .models import ChatRoom, Message, MessageReaction, RoomRead, SavedMessage
from apps.accounts.models import User
from apps.workspaces.models import WorkspaceMember


def channel_admin(user, room, cache=None):
    """Who can change a channel's settings, archive or delete it, and post
    where only admins can: the person who made it, and the workspace's owners
    and managers. Direct messages have no admins."""
    if room.room_type == 'private' or not user or not user.is_authenticated:
        return False
    if room.created_by_id == user.id:
        return True
    if not room.workspace_id:
        return False
    if cache is not None and room.workspace_id in cache:
        return cache[room.workspace_id]
    ok = WorkspaceMember.objects.filter(workspace_id=room.workspace_id, user=user, role__in=('owner', 'manager')).exists()
    if cache is not None:
        cache[room.workspace_id] = ok
    return ok


def display_name(user):
    """The name people see. Usernames are email addresses here, so they are
    never shown to other people in place of a name."""
    if not user:
        return ''
    return user.get_full_name() or user.first_name or user.username.split('@')[0]


def headline_of(user):
    """The short line under a name on a profile card: the person's headline,
    or else the first line of their bio."""
    text = (user.headline or '').strip()
    if not text:
        text = next((line.strip() for line in (user.bio or '').splitlines() if line.strip()), '')
        if len(text) > 120:
            text = text[:117].rstrip() + '…'
    return text


class UserMiniSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()
    full_name = serializers.SerializerMethodField()
    headline = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'username', 'first_name', 'last_name', 'full_name', 'avatar_url', 'headline', 'timezone', 'location')

    def get_avatar_url(self, obj):
        request = self.context.get('request')
        if obj.avatar and request:
            return request.build_absolute_uri(obj.avatar.url)
        return None

    def get_full_name(self, obj):
        return display_name(obj)

    def get_headline(self, obj):
        return headline_of(obj)


class MessageReactionSerializer(serializers.ModelSerializer):
    user = UserMiniSerializer(read_only=True)

    class Meta:
        model = MessageReaction
        fields = ('id', 'emoji', 'user', 'created_at')


class ReplyToSerializer(serializers.ModelSerializer):
    sender = UserMiniSerializer(read_only=True)

    class Meta:
        model = Message
        fields = ('id', 'content', 'sender', 'created_at')


class MessageSerializer(serializers.ModelSerializer):
    """One message. Reactions, replies and read receipts come from the
    prefetched rows when the view loaded them, so a page of 50 messages is a
    handful of queries rather than several per message."""
    sender = UserMiniSerializer(read_only=True)
    sender_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source='sender', write_only=True, required=False
    )
    reactions = serializers.SerializerMethodField()
    reply_to = ReplyToSerializer(read_only=True)
    reply_to_id = serializers.PrimaryKeyRelatedField(
        queryset=Message.objects.all(), source='reply_to', write_only=True, required=False, allow_null=True
    )
    read_by_count = serializers.SerializerMethodField()
    reaction_summary = serializers.SerializerMethodField()
    reply_count = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            'id', 'room', 'sender', 'sender_id', 'content',
            'reply_to', 'reply_to_id',
            'is_read', 'is_edited', 'is_deleted', 'is_pinned',
            'file_url', 'file_name', 'file_type', 'file_size', 'extra_files',
            'reactions', 'reaction_summary', 'read_by_count', 'reply_count', 'is_saved',
            'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'sender', 'is_edited')

    def _reactions(self, obj):
        return [] if obj.is_deleted else list(obj.reactions.all())

    def get_reactions(self, obj):
        return MessageReactionSerializer(self._reactions(obj), many=True, context=self.context).data

    def get_reaction_summary(self, obj):
        """Group reactions by emoji with a count and the names of who reacted."""
        summary = {}
        for r in self._reactions(obj):
            entry = summary.setdefault(r.emoji, {'emoji': r.emoji, 'count': 0, 'users': []})
            entry['count'] += 1
            entry['users'].append(display_name(r.user))
        return list(summary.values())

    def get_read_by_count(self, obj):
        return len(obj.read_receipts.all())

    def get_reply_count(self, obj):
        """Replies in this message's thread that haven't been deleted."""
        annotated = getattr(obj, 'n_replies', None)
        if annotated is not None:
            return annotated
        return obj.replies.filter(is_deleted=False).count()

    def get_is_saved(self, obj):
        saved_ids = self.context.get('saved_ids')
        if saved_ids is not None:
            return obj.id in saved_ids
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return SavedMessage.objects.filter(user=request.user, message=obj).exists()

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if obj.is_deleted:
            # Nothing of a deleted message is sent on: not its words, not its file.
            data.update({'content': '', 'file_url': None, 'file_name': None, 'file_type': None, 'file_size': None,
                         'extra_files': [], 'is_pinned': False})
        return data


class ChatRoomSerializer(serializers.ModelSerializer):
    participants = UserMiniSerializer(many=True, read_only=True)
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    member_count = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    project_name = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()
    can_post = serializers.SerializerMethodField()

    class Meta:
        model = ChatRoom
        fields = (
            'id', 'name', 'room_type', 'workspace', 'description', 'guidelines',
            'kind', 'is_private', 'posting', 'is_archived', 'archived_at', 'project', 'project_name',
            'participants', 'member_count', 'created_by', 'created_by_name', 'created_at',
            'last_message', 'unread_count', 'can_manage', 'can_post',
        )
        read_only_fields = ('id', 'created_at', 'created_by')

    def _admin(self, obj):
        request = self.context.get('request')
        cache = self.context.setdefault('_admin_by_workspace', {})
        return channel_admin(request.user if request else None, obj, cache)

    def get_can_manage(self, obj):
        return self._admin(obj)

    def get_can_post(self, obj):
        """Whether this person can start a new message here (replies in
        threads are open to everyone in the channel unless it is archived)."""
        if obj.is_archived:
            return False
        return obj.posting != 'admins' or self._admin(obj)

    def get_project_name(self, obj):
        return obj.project.name if obj.project_id and obj.project else None

    def get_last_message(self, obj):
        msg = obj.messages.filter(is_deleted=False, reply_to__isnull=True).select_related('sender').order_by('-id').first()
        if msg:
            return {
                'id': msg.id,
                'content': (msg.content or msg.file_name or '')[:80],
                'sender': display_name(msg.sender),
                'sender_id': msg.sender_id,
                'created_at': msg.created_at.isoformat(),
            }
        return None

    def get_unread_count(self, obj):
        """Messages from other people after the last one this person read."""
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return 0
        reads = self.context.get('reads')
        if reads is not None:
            last = reads.get(obj.id, 0)
        else:
            last = RoomRead.objects.filter(room=obj, user=request.user).values_list('last_read_id', flat=True).first() or 0
        return (obj.messages.filter(id__gt=last, is_deleted=False, reply_to__isnull=True)
                .exclude(sender=request.user).count())

    def get_member_count(self, obj):
        return len(obj.participants.all())

    def get_created_by_name(self, obj):
        return display_name(obj.created_by) if obj.created_by_id else None
