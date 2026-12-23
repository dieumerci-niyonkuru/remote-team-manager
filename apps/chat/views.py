"""Chat: channels, direct messages, messages and threads.

Everything here is scoped to the conversations a person is in. A change to a
message (new, edited, deleted, reacted to, pinned) is pushed to every open chat
window in that conversation over /ws/chat/<room id>/, so nobody has to reload
to see it.
"""
import hashlib
import logging
import mimetypes
import os
import re
import uuid
from datetime import timedelta

from django.db import IntegrityError
from django.db.models import Count, Max, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from apps.accounts.models import User
from apps.workspaces.models import WorkspaceMember
from . import unfurl
from .models import ChatRoom, LinkPreview, Message, MessageReaction, RoomRead, SavedMessage
from .serializers import ChatRoomSerializer, MessageSerializer, channel_admin, display_name

log = logging.getLogger(__name__)

CHANNEL_TYPES = ('group', 'workspace')
MAX_NAME = 80
MAX_DESCRIPTION = 500
MAX_GUIDELINES = 4000
MAX_MESSAGE = 10000
PAGE = 50
MAX_PAGE = 100
DM_NOTICE_GAP = timedelta(minutes=10)
# What open chat windows hear when a channel's settings change.
ROOM_LIVE_FIELDS = ('id', 'name', 'description', 'guidelines', 'kind', 'is_private', 'posting', 'is_archived', 'project', 'project_name')


def as_id(value):
    """A whole number from a query or body value, or None."""
    try:
        number = int(str(value).strip())
    except (TypeError, ValueError):
        return None
    return number if number > 0 else None


def bad(text, code=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': text}, status=code)


def broadcast(room_id, event):
    """Tell every open chat window in the room. Best effort: a missing channel
    layer must never fail the request that changed the message."""
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        layer = get_channel_layer()
        if layer is not None:
            async_to_sync(layer.group_send)(f'chat_{room_id}', event)
    except Exception:
        log.debug('chat broadcast skipped', exc_info=True)


def is_manager(user, workspace_id):
    if not workspace_id:
        return False
    return WorkspaceMember.objects.filter(
        workspace_id=workspace_id, user=user, role__in=('owner', 'manager'),
    ).exists()


def role_in(user, workspace_id):
    return WorkspaceMember.objects.filter(workspace_id=workspace_id, user=user).values_list('role', flat=True).first()


def room_for(request, pk):
    """Any conversation the person is in, channel or direct message."""
    return get_object_or_404(ChatRoom.objects.distinct(), pk=as_id(pk) or 0, participants=request.user)


def message_queryset():
    return (Message.objects
            .select_related('sender', 'room', 'reply_to', 'reply_to__sender')
            .prefetch_related('reactions__user', 'read_receipts')
            .annotate(n_replies=Count('replies', filter=Q(replies__is_deleted=False), distinct=True)))


def public(data):
    """A message as everyone may see it: whether it is saved is per person."""
    out = dict(data)
    out.pop('is_saved', None)
    return out


def push_update(msg, request):
    """Re-read the message, send it to the room, and return it for the caller."""
    fresh = message_queryset().get(pk=msg.pk)
    data = MessageSerializer(fresh, context={'request': request}).data
    broadcast(msg.room_id, {'type': 'message_update', 'message': public(data)})
    return data


def clean_channel_name(raw):
    return ' '.join(str(raw or '').replace('#', ' ').split())


def name_taken(workspace_id, name, exclude=None):
    qs = ChatRoom.objects.filter(workspace_id=workspace_id, room_type__in=CHANNEL_TYPES, name__iexact=name)
    if exclude:
        qs = qs.exclude(pk=exclude)
    return qs.exists()


def reads_for(user):
    return dict(RoomRead.objects.filter(user=user).values_list('room_id', 'last_read_id'))


# A message with a web address in it.
HAS_LINK = Q(content__icontains='http://') | Q(content__icontains='https://')
FILE_KINDS = ('image', 'video', 'audio')


MAX_FILES = 10


def kind_of(file_type):
    head = (file_type or '').split('/')[0]
    return head if head in FILE_KINDS else 'document'


def files_of(msg):
    """Every file a message carries, first one first."""
    first = [{'url': msg.file_url, 'name': msg.file_name, 'type': msg.file_type, 'size': msg.file_size}] if msg.file_url else []
    return first + [f for f in (msg.extra_files or []) if isinstance(f, dict)]


def with_files(qs, kind=None, limit=100):
    """The newest messages carrying files; `kind` keeps those with at least
    one image, video, sound or other document."""
    qs = qs.exclude(file_url__isnull=True).exclude(file_url='').order_by('-id')
    if kind not in (*FILE_KINDS, 'document'):
        return list(qs[:limit])
    out = []
    for msg in qs[:limit * 5]:
        if any(kind_of(f.get('type')) == kind for f in files_of(msg)):
            out.append(msg)
            if len(out) == limit:
                break
    return out


def room_labels(room_ids, user):
    """'#name' for channels, the other people's names for direct messages."""
    labels = {}
    for room in ChatRoom.objects.filter(id__in=set(room_ids)).prefetch_related('participants'):
        if room.room_type == 'private':
            others = [p for p in room.participants.all() if p.id != user.id]
            labels[room.id] = (', '.join(display_name(p) for p in others) or 'You', room.room_type, room.workspace_id)
        else:
            labels[room.id] = (f'#{room.name}', room.room_type, room.workspace_id)
    return labels


def publish(request, room, **fields):
    """Post a message as the person, tell every open chat window, and send
    the notifications a new message brings."""
    msg = Message.objects.create(room=room, sender=request.user, **fields)
    fresh = message_queryset().get(pk=msg.pk)
    data = MessageSerializer(fresh, context={'request': request, 'saved_ids': set()}).data
    broadcast(room.id, {'type': 'chat_message', 'message': public(data)})
    if msg.reply_to_id:
        # The thread's starting message now has one more reply.
        push_update(msg.reply_to, request)
    mark_read(room, request.user, msg.id)
    notify_direct_message(room, msg)
    notify_thread(room, msg)
    return data


def mark_read(room, user, upto=None):
    last = room.messages.aggregate(m=Max('id'))['m'] or 0
    if upto:
        last = min(last, upto)
    read, _ = RoomRead.objects.get_or_create(room=room, user=user)
    if last > read.last_read_id:
        read.last_read_id = last
        read.save(update_fields=['last_read_id', 'updated_at'])
    return read.last_read_id


def room_link(room):
    return f'/chat?channel={room.id}' + (f'&ws={room.workspace_id}' if room.workspace_id else '')


def notify_thread(room, msg):
    """A reply in a channel thread tells the person who started the thread
    and everyone who replied before (not those it already mentions), at most
    once every ten minutes per thread while they haven't looked."""
    parent = msg.reply_to
    if not parent or room.room_type == 'private':
        return
    from apps.notifications.models import Notification, create_and_push_notification
    from .signals import mentioned_ids, message_link
    people = {parent.sender_id} | set(parent.replies.exclude(id=msg.id).values_list('sender_id', flat=True))
    people -= {msg.sender_id} | mentioned_ids(msg)
    people &= set(room.participants.values_list('id', flat=True))
    if not people:
        return
    link = message_link(msg)
    since = timezone.now() - DM_NOTICE_GAP
    text = msg.content[:120] if msg.content else f'Sent a file: {msg.file_name}'
    for user in User.objects.filter(id__in=people):
        if Notification.objects.filter(recipient=user, category='message', unread=True, timestamp__gte=since,
                                       deep_link__startswith=f'/chat?channel={room.id}&message={parent.id}&').exists():
            continue
        try:
            create_and_push_notification(recipient=user, actor=msg.sender, verb=f'replied in a thread in #{room.name}',
                                         description=text, category='message', deep_link=link)
        except Exception:
            log.warning('thread reply notice failed', exc_info=True)


def notify_direct_message(room, msg):
    """A direct message tells the other person, at most once every ten minutes
    while they haven't looked, so a quick back-and-forth isn't a flood."""
    if room.room_type != 'private':
        return
    from apps.notifications.models import Notification, create_and_push_notification
    link = room_link(room)
    since = timezone.now() - DM_NOTICE_GAP
    for other in room.participants.exclude(id=msg.sender_id):
        if Notification.objects.filter(recipient=other, actor=msg.sender, category='message', unread=True,
                                       deep_link=link, timestamp__gte=since).exists():
            continue
        text = msg.content[:120] if msg.content else f'Sent a file: {msg.file_name}'
        try:
            create_and_push_notification(recipient=other, actor=msg.sender, verb='sent you a message',
                                         description=text, category='message', deep_link=link)
        except Exception:
            log.warning('direct message notice failed', exc_info=True)


class ChannelViewSet(viewsets.ModelViewSet):
    """Channels in a workspace.

    Anyone in the workspace except guests can make a channel. The person who
    made it and the workspace's owners and managers are its admins: they
    change its settings, archive it and delete it. Only owners and managers
    make everyone channels (General, Announcements), which the whole
    workspace is in. Private channels can't be found or joined; a member adds
    people. An archived channel stays readable, but nobody can post in it.
    """
    serializer_class = ChatRoomSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        qs = (ChatRoom.objects.filter(room_type__in=CHANNEL_TYPES)
              .select_related('created_by', 'project').prefetch_related('participants'))
        raw_workspace = self.request.query_params.get('workspace')
        if raw_workspace:
            workspace_id = as_id(raw_workspace)
            if not workspace_id:
                return qs.none()
            qs = qs.filter(workspace_id=workspace_id)
        show_all = str(self.request.query_params.get('all', '')).lower() in ('1', 'true')
        if show_all:
            # Browsing: every channel in the person's workspaces, except
            # private ones they aren't in.
            qs = qs.filter(workspace__members=user).filter(Q(is_private=False) | Q(participants=user))
        else:
            qs = qs.filter(participants=user)
        return qs.distinct().order_by('name', 'id')

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if getattr(self, 'action', None) == 'list' and self.request.user.is_authenticated:
            ctx['reads'] = reads_for(self.request.user)
        return ctx

    def list(self, request, *args, **kwargs):
        workspace_id = as_id(request.query_params.get('workspace'))
        if workspace_id and role_in(request.user, workspace_id):
            # Everyone channels include people who joined the workspace later.
            for room in (ChatRoom.objects.filter(workspace_id=workspace_id, room_type='workspace', is_archived=False)
                         .exclude(participants=request.user)):
                room.participants.add(request.user)
        data = self.get_serializer(self.get_queryset(), many=True).data
        return Response({'data': data, 'message': ''})

    def _room(self, request, pk, member=True):
        qs = ChatRoom.objects.filter(room_type__in=CHANNEL_TYPES).distinct()
        qs = qs.filter(participants=request.user) if member else qs.filter(workspace__members=request.user)
        return get_object_or_404(qs, pk=as_id(pk) or 0)

    def _settings(self, request, room, workspace_id, creating):
        """Read and check the settings in the request. Returns (fields, error)."""
        data, out = request.data, {}
        if creating or 'name' in data:
            name = clean_channel_name(data.get('name'))
            if not name:
                return None, 'Give the channel a name.'
            if len(name) > MAX_NAME:
                return None, f'Channel names can be up to {MAX_NAME} characters.'
            if name_taken(workspace_id, name, exclude=None if creating else room.pk):
                return None, f'There is already a channel called #{name}.'
            out['name'] = name
        for key, limit, words in (('description', MAX_DESCRIPTION, 'The description'), ('guidelines', MAX_GUIDELINES, 'The guidelines')):
            if key in data:
                text = str(data.get(key) or '').strip()
                if len(text) > limit:
                    return None, f'{words} can be up to {limit} characters.'
                out[key] = text
        if 'kind' in data:
            kind = str(data.get('kind') or '')
            if kind not in dict(ChatRoom.KINDS):
                return None, 'Choose what kind of channel this is.'
            out['kind'] = kind
        if 'posting' in data:
            posting = str(data.get('posting') or '')
            if posting not in dict(ChatRoom.POSTING):
                return None, 'Choose who can post.'
            out['posting'] = posting
        if 'is_private' in data:
            out['is_private'] = str(data.get('is_private')).lower() in ('true', '1')
        if 'project' in data:
            project_id = as_id(data.get('project'))
            if project_id:
                from apps.projects.models import Project
                if not Project.objects.filter(id=project_id, workspace_id=workspace_id).exists():
                    return None, 'That project is not in this workspace.'
            out['project_id'] = project_id
        return out, None

    def create(self, request, *args, **kwargs):
        workspace_id = as_id(request.data.get('workspace'))
        role = role_in(request.user, workspace_id) if workspace_id else None
        if not role:
            return bad('Workspace not found.')
        if role == 'viewer':
            return bad("Guests can't create channels. Ask someone in the workspace to make one.", status.HTTP_403_FORBIDDEN)
        fields, error = self._settings(request, None, workspace_id, creating=True)
        if error:
            return bad(error)
        room_type = 'workspace' if str(request.data.get('room_type')) == 'workspace' else 'group'
        if room_type == 'workspace':
            if role not in ('owner', 'manager'):
                return bad('Only workspace owners and managers can make a channel for everyone.', status.HTTP_403_FORBIDDEN)
            fields['is_private'] = False
        fields.setdefault('kind', 'project' if fields.get('project_id') else 'topic')
        if fields['kind'] in ('general', 'announcements') and room_type != 'workspace':
            fields['kind'] = 'topic'
        if fields['kind'] == 'announcements':
            fields.setdefault('posting', 'admins')
        room = ChatRoom.objects.create(room_type=room_type, workspace_id=workspace_id, created_by=request.user, **fields)
        if room_type == 'workspace':
            room.participants.add(*WorkspaceMember.objects.filter(workspace_id=workspace_id).values_list('user_id', flat=True))
        room.participants.add(request.user)
        data = ChatRoomSerializer(room, context={'request': request}).data
        return Response({'data': data, 'message': f'#{room.name} is ready.'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    def starter(self, request):
        """Set up the two channels every workspace needs: #general, where
        everyone talks, and #announcements, where only admins post."""
        workspace_id = as_id(request.data.get('workspace'))
        if not workspace_id or role_in(request.user, workspace_id) not in ('owner', 'manager'):
            return bad('Only workspace owners and managers can set up channels for everyone.', status.HTTP_403_FORBIDDEN)
        made = []
        people = list(WorkspaceMember.objects.filter(workspace_id=workspace_id).values_list('user_id', flat=True))
        for name, kind, posting, description in (
            ('general', 'general', 'everyone', 'For everyone in the workspace: news, questions and hellos.'),
            ('announcements', 'announcements', 'admins', 'Official news. Only admins post here; everyone can reply in threads.'),
        ):
            if ChatRoom.objects.filter(workspace_id=workspace_id, room_type__in=CHANNEL_TYPES, kind=kind).exists() or name_taken(workspace_id, name):
                continue
            room = ChatRoom.objects.create(name=name, kind=kind, posting=posting, description=description,
                                           room_type='workspace', workspace_id=workspace_id, created_by=request.user)
            room.participants.add(*people)
            made.append(room)
        data = ChatRoomSerializer(made, many=True, context={'request': request}).data
        n = len(made)
        text = 'Your workspace already has these channels.' if not n else f'Set up {" and ".join("#" + r.name for r in made)}.'
        return Response({'data': data, 'message': text}, status=status.HTTP_201_CREATED if n else status.HTTP_200_OK)

    def update(self, request, *args, **kwargs):
        room = self._room(request, kwargs.get('pk'))
        if not channel_admin(request.user, room):
            return bad('Only channel admins can change its settings: the person who made it and workspace owners and managers.', status.HTTP_403_FORBIDDEN)
        fields, error = self._settings(request, room, room.workspace_id, creating=False)
        if error:
            return bad(error)
        if room.room_type == 'workspace':
            fields.pop('is_private', None)
        if not fields:
            return bad('Nothing to change.')
        for key, value in fields.items():
            setattr(room, key, value)
        room.save(update_fields=list(fields))
        data = ChatRoomSerializer(room, context={'request': request}).data
        broadcast(room.id, {'type': 'room_update', 'room': {k: data[k] for k in ROOM_LIVE_FIELDS}})
        return Response({'data': data, 'message': 'Channel settings saved.'})

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        room = self._room(request, kwargs.get('pk'), member=False)
        if not channel_admin(request.user, room):
            return bad('Only channel admins can delete it: the person who made it and workspace owners and managers.', status.HTTP_403_FORBIDDEN)
        room_id, name = room.id, room.name
        room.delete()
        broadcast(room_id, {'type': 'room_deleted', 'room_id': room_id})
        return Response({'data': {'id': room_id}, 'message': f'#{name} was deleted.'})

    def _set_archived(self, request, pk, archived):
        room = self._room(request, pk, member=False)
        if not channel_admin(request.user, room):
            return bad('Only channel admins can archive a channel.', status.HTTP_403_FORBIDDEN)
        room.is_archived = archived
        room.archived_at = timezone.now() if archived else None
        room.save(update_fields=['is_archived', 'archived_at'])
        data = ChatRoomSerializer(room, context={'request': request}).data
        broadcast(room.id, {'type': 'room_update', 'room': {k: data[k] for k in ROOM_LIVE_FIELDS}})
        text = f'#{room.name} is archived. Its messages stay here to read.' if archived else f'#{room.name} is open again.'
        return Response({'data': data, 'message': text})

    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        return self._set_archived(request, pk, True)

    @action(detail=True, methods=['post'])
    def unarchive(self, request, pk=None):
        return self._set_archived(request, pk, False)

    @action(detail=True, methods=['post'])
    def join(self, request, pk=None):
        # Not self.get_object(): the default list only has channels the person
        # is already in. Joining needs membership of the channel's workspace.
        room = get_object_or_404(
            ChatRoom.objects.filter(room_type__in=CHANNEL_TYPES, workspace__members=request.user).distinct(),
            pk=as_id(pk) or 0,
        )
        if room.is_private and not room.participants.filter(id=request.user.id).exists():
            return bad('That channel could not be found.', status.HTTP_404_NOT_FOUND)
        if room.is_archived:
            return bad(f'#{room.name} is archived, so nobody can join it.')
        room.participants.add(request.user)
        mark_read(room, request.user)
        data = ChatRoomSerializer(room, context={'request': request}).data
        return Response({'message': f'You joined #{room.name}.', 'data': data})

    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        room = self._room(request, pk)
        if room.room_type == 'workspace':
            return bad(f'Everyone in the workspace is in #{room.name}, so it can\u2019t be left.')
        room.participants.remove(request.user)
        return Response({'message': f'You left #{room.name}.', 'data': {'id': room.id}})

    @action(detail=True, methods=['post'])
    def add(self, request, pk=None):
        """Add people from the workspace to a channel."""
        room = self._room(request, pk)
        if room.is_archived:
            return bad(f'#{room.name} is archived.')
        ids = [as_id(v) for v in (request.data.get('user_ids') or [])]
        ids = [i for i in ids if i]
        if not ids:
            return bad('Choose who to add.')
        members = set(WorkspaceMember.objects.filter(workspace_id=room.workspace_id, user_id__in=ids)
                      .values_list('user_id', flat=True))
        if len(members) != len(set(ids)):
            return bad('You can only add people from this workspace.')
        room.participants.add(*members)
        data = ChatRoomSerializer(room, context={'request': request}).data
        n = len(members)
        return Response({'data': data, 'message': f'Added {n} {"person" if n == 1 else "people"} to #{room.name}.'})

    @action(detail=True, methods=['post'])
    def read(self, request, pk=None):
        room = room_for(request, pk)
        last = mark_read(room, request.user, as_id(request.data.get('message_id')))
        return Response({'message': 'Marked as read.', 'data': {'last_read_id': last}})

    @action(detail=True, methods=['get'])
    def pinned(self, request, pk=None):
        room = room_for(request, pk)
        msgs = message_queryset().filter(room=room, is_pinned=True, is_deleted=False).order_by('-id')
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})

    @action(detail=True, methods=['get'])
    def files(self, request, pk=None):
        """Files shared in the conversation, newest first (`type`: image,
        video, audio or document)."""
        room = room_for(request, pk)
        msgs = with_files(message_queryset().filter(room=room, is_deleted=False), request.query_params.get('type'))
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})

    @action(detail=True, methods=['get'])
    def links(self, request, pk=None):
        """Messages with web links in the conversation, newest first."""
        room = room_for(request, pk)
        msgs = message_queryset().filter(room=room, is_deleted=False).filter(HAS_LINK).order_by('-id')[:100]
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})

    @action(detail=True, methods=['post'])
    def unread(self, request, pk=None):
        """Mark the conversation unread from a message on, to come back to later."""
        room = room_for(request, pk)
        msg_id = as_id(request.data.get('message_id'))
        if not msg_id or not room.messages.filter(id=msg_id).exists():
            return bad('That message could not be found.', status.HTTP_404_NOT_FOUND)
        RoomRead.objects.update_or_create(room=room, user=request.user, defaults={'last_read_id': msg_id - 1})
        return Response({'data': {'last_read_id': msg_id - 1}, 'message': 'Marked as unread.'})

    @action(detail=True, methods=['get'])
    def search(self, request, pk=None):
        room = room_for(request, pk)
        q = request.query_params.get('q', '').strip()
        if not q:
            return Response({'data': []})
        msgs = (message_queryset().filter(room=room, is_deleted=False)
                .filter(Q(content__icontains=q) | Q(file_name__icontains=q)).order_by('-id')[:50])
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})


class DirectMessageViewSet(viewsets.ModelViewSet):
    serializer_class = ChatRoomSerializer
    permission_classes = [permissions.IsAuthenticated]
    # A direct message is never deleted as a whole: that would take the other
    # person's copy of the conversation with it.
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return (ChatRoom.objects.filter(room_type='private', participants=self.request.user)
                .prefetch_related('participants').distinct())

    def list(self, request, *args, **kwargs):
        rooms = list(self.get_queryset())
        workspace_id = as_id(request.query_params.get('workspace'))
        if request.query_params.get('workspace') and not workspace_id:
            rooms = []
        elif workspace_id:
            # This workspace's conversations, plus older ones (made before
            # direct messages belonged to a workspace) with people in it.
            member_ids = set(WorkspaceMember.objects.filter(workspace_id=workspace_id).values_list('user_id', flat=True))
            rooms = [r for r in rooms if r.workspace_id == workspace_id or (
                r.workspace_id is None and all(p.id in member_ids for p in r.participants.all()))]
        ctx = {'request': request, 'reads': reads_for(request.user)}
        data = ChatRoomSerializer(rooms, many=True, context=ctx).data
        data = sorted(data, key=lambda r: (r['last_message'] or {}).get('created_at') or r['created_at'], reverse=True)
        return Response({'data': data, 'message': ''})

    def create(self, request, *args, **kwargs):
        other_id = as_id(request.data.get('user_id') or request.data.get('recipient'))
        if not other_id:
            return bad('Choose who to message.')
        other = User.objects.filter(id=other_id).first()
        if not other:
            return bad('That person could not be found.', status.HTTP_404_NOT_FOUND)
        me = request.user
        workspace_id = as_id(request.data.get('workspace'))
        if workspace_id:
            in_workspace = set(WorkspaceMember.objects.filter(workspace_id=workspace_id, user_id__in={me.id, other.id})
                               .values_list('user_id', flat=True))
            if in_workspace != {me.id, other.id}:
                return bad('You can only message people in your workspace.', status.HTTP_403_FORBIDDEN)
        elif other.id != me.id and not WorkspaceMember.objects.filter(user=other, workspace__members=me).exists():
            return bad('You can only message people in your workspace.', status.HTTP_403_FORBIDDEN)

        size = 1 if other.id == me.id else 2
        # Count everyone in the room before narrowing to these two people:
        # counted after, it would only count the rows that matched.
        existing = (ChatRoom.objects.filter(room_type='private')
                    .annotate(n=Count('participants', distinct=True)).filter(n=size)
                    .filter(participants=me).filter(participants=other))
        if workspace_id:
            existing = existing.filter(Q(workspace_id=workspace_id) | Q(workspace__isnull=True))
        room = existing.order_by('id').first()
        created = room is None
        if created:
            room = ChatRoom.objects.create(room_type='private', workspace_id=workspace_id, created_by=me)
            room.participants.add(me, other)
        data = ChatRoomSerializer(room, context={'request': request}).data
        return Response({'data': data, 'message': ''}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class LinkPreviewThrottle(UserRateThrottle):
    scope = 'link_preview'
    rate = '60/min'


PREVIEW_KEEP = timedelta(days=7)   # a page's preview is read again after a week
PREVIEW_RETRY = timedelta(days=1)  # a page without one is tried again the next day
NO_PREVIEW = {'ok': False, 'title': '', 'description': '', 'image': '', 'site_name': ''}


def link_preview(url):
    """The kept preview of a link, reading the page when there's none yet or
    it's old. Private and internal addresses are refused by unfurl."""
    key = hashlib.sha256(url.encode('utf-8')).hexdigest()
    row = LinkPreview.objects.filter(key=key).first()
    now = timezone.now()
    if row and now - row.fetched_at < (PREVIEW_KEEP if row.ok else PREVIEW_RETRY):
        return row
    try:
        data = unfurl.read_preview(url)
        fields = {'ok': True, **{k: str(data.get(k) or '') for k in ('title', 'description', 'image', 'site_name')}}
    except unfurl.Blocked:
        fields = dict(NO_PREVIEW)
    except Exception:
        log.exception('Link preview failed')
        fields = dict(NO_PREVIEW)
    fields['title'] = fields['title'][:200]
    fields['description'] = fields['description'][:300]
    fields['image'] = fields['image'][:1000]
    fields['site_name'] = fields['site_name'][:80]
    try:
        row, _ = LinkPreview.objects.update_or_create(key=key, defaults={'url': url[:1000], 'fetched_at': now, **fields})
    except IntegrityError:  # someone else saved it at the same moment
        row = LinkPreview.objects.get(key=key)
    return row


class MessageViewSet(viewsets.ModelViewSet):
    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return message_queryset().filter(room__participants=self.request.user).order_by('-id')

    def list(self, request, *args, **kwargs):
        """The newest messages in a conversation, oldest first, a page at a
        time. `before=<message id>` gives the page before that message.
        Thread replies only show in their thread, not in the conversation."""
        room = room_for(request, request.query_params.get('channel') or request.query_params.get('thread'))
        try:
            limit = min(max(int(request.query_params.get('limit', PAGE)), 1), MAX_PAGE)
        except (TypeError, ValueError):
            limit = PAGE
        qs = message_queryset().filter(room=room, reply_to__isnull=True)
        before = as_id(request.query_params.get('before'))
        if before:
            qs = qs.filter(id__lt=before)
        rows = list(qs.order_by('-id')[:limit + 1])
        has_more = len(rows) > limit
        rows = list(reversed(rows[:limit]))
        saved = set(SavedMessage.objects.filter(user=request.user, message_id__in=[m.id for m in rows])
                    .values_list('message_id', flat=True))
        data = MessageSerializer(rows, many=True, context={'request': request, 'saved_ids': saved}).data
        last_read = RoomRead.objects.filter(room=room, user=request.user).values_list('last_read_id', flat=True).first() or 0
        return Response({'data': data, 'has_more': has_more, 'last_read_id': last_read, 'message': ''})

    def create(self, request, *args, **kwargs):
        room_id = as_id(request.data.get('room') or request.data.get('channel'))
        room = ChatRoom.objects.filter(id=room_id or 0, participants=request.user).first()
        if not room:
            return bad('That conversation could not be found.', status.HTTP_404_NOT_FOUND)
        if room.is_archived:
            return bad(f'#{room.name} is archived, so nobody can post in it.')
        content = str(request.data.get('content') or '').strip()
        if len(content) > MAX_MESSAGE:
            return bad(f'Messages can be up to {MAX_MESSAGE:,} characters.')

        # One file (`attachment`) or several (`attachments`), all uploaded by
        # the person sending the message.
        raw = request.data.get('attachments')
        raw = raw if isinstance(raw, list) else [request.data.get('attachment')] if request.data.get('attachment') else []
        ids = [as_id(v) for v in raw]
        if any(i is None for i in ids):
            return bad('That file could not be found. Try attaching it again.')
        ids = list(dict.fromkeys(ids))
        if len(ids) > MAX_FILES:
            return bad(f'A message can carry up to {MAX_FILES} files.')
        files = []
        if ids:
            from apps.communications.models import FileAttachment
            found = {a.id: a for a in FileAttachment.objects.filter(id__in=ids, uploaded_by=request.user)}
            for attachment_id in ids:
                attachment = found.get(attachment_id)
                if not attachment or not attachment.file:
                    return bad('That file could not be found. Try attaching it again.')
                url = attachment.file.url
                name = (attachment.filename or os.path.basename(attachment.file.name))[:255]
                files.append({
                    'url': url if url.startswith('http') else request.build_absolute_uri(url),
                    'name': name,
                    'type': (mimetypes.guess_type(name)[0] or 'application/octet-stream')[:50],
                    'size': attachment.file_size or None,
                })
        if not content and not files:
            return bad('Write a message or attach a file.')

        reply_to = None
        raw_reply = as_id(request.data.get('reply_to') or request.data.get('reply_to_id'))
        if raw_reply:
            reply_to = Message.objects.filter(id=raw_reply, room=room).first()
            if reply_to is None:
                return bad('The message you are replying to is gone.')
            if reply_to.reply_to_id:
                # Threads are one level deep: a reply to a reply joins the same thread.
                reply_to = reply_to.reply_to
        if not reply_to and room.posting == 'admins' and not channel_admin(request.user, room):
            return bad(f'Only channel admins can post in #{room.name}. You can reply in threads.', status.HTTP_403_FORBIDDEN)

        first = files[0] if files else {}
        data = publish(request, room, content=content, reply_to=reply_to,
                       file_url=first.get('url'), file_name=first.get('name'), file_type=first.get('type'),
                       file_size=first.get('size'), extra_files=files[1:])
        return Response({'data': data, 'message': ''}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def forward(self, request, pk=None):
        """Share a message in another conversation of the same workspace, with
        an optional note. The copy quotes the message and says who wrote it
        and where; any file comes along. Mentions inside the quote don't
        notify anyone again."""
        msg = self.get_object()
        if msg.is_deleted:
            return bad("A deleted message can't be forwarded.")
        target = ChatRoom.objects.filter(id=as_id(request.data.get('room')) or 0, participants=request.user).first()
        if not target:
            return bad('Choose a conversation you are in.', status.HTTP_404_NOT_FOUND)
        source = msg.room
        if source.workspace_id and target.workspace_id and source.workspace_id != target.workspace_id:
            return bad('Messages can only be forwarded inside the same workspace.')
        if target.is_archived:
            return bad(f'#{target.name} is archived, so nobody can post in it.')
        if target.posting == 'admins' and not channel_admin(request.user, target):
            return bad(f'Only channel admins can post in #{target.name}.', status.HTTP_403_FORBIDDEN)
        note = str(request.data.get('comment') or '').strip()
        where = f'#{source.name}' if source.room_type != 'private' else 'a direct message'
        quote = (msg.content or '').replace('@', '@\u200b')
        room_left = MAX_MESSAGE - len(note) - 200
        if room_left < 0:
            return bad(f'Messages can be up to {MAX_MESSAGE:,} characters.')
        if len(quote) > room_left:
            quote = quote[:room_left].rstrip() + '…'
        lines = [f'> {line}' if line.strip() else '>' for line in quote.splitlines()] if quote else []
        lines.append(f'> _Forwarded from {display_name(msg.sender)} in {where}_')
        content = (f'{note}\n\n' if note else '') + '\n'.join(lines)
        data = publish(request, target, content=content, file_url=msg.file_url, file_name=msg.file_name,
                       file_type=msg.file_type, file_size=msg.file_size, extra_files=list(msg.extra_files or []))
        return Response({'data': data, 'message': 'Message forwarded.'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def shared(self, request):
        """Files, links or pinned messages from every conversation the person
        is in, newest first: `kind` is files, links or pins; `type` narrows
        files to image, video, audio or document; `q` searches text and file
        names; `workspace` keeps to one workspace."""
        kind = request.query_params.get('kind', 'files')
        if kind not in ('files', 'links', 'pins'):
            return bad('Choose files, links or pins.')
        qs = message_queryset().filter(room__participants=request.user, is_deleted=False)
        raw_workspace = request.query_params.get('workspace')
        if raw_workspace:
            workspace_id = as_id(raw_workspace) or 0
            qs = qs.filter(Q(room__workspace_id=workspace_id) | Q(room__workspace__isnull=True))
        q = request.query_params.get('q', '').strip()[:100]
        if q:
            qs = qs.filter(Q(content__icontains=q) | Q(file_name__icontains=q) | Q(extra_files__icontains=q))
        if kind == 'files':
            rows = with_files(qs, request.query_params.get('type'))
        else:
            rows = list((qs.filter(HAS_LINK) if kind == 'links' else qs.filter(is_pinned=True)).order_by('-id')[:100])
        saved = set(SavedMessage.objects.filter(user=request.user, message_id__in=[m.id for m in rows])
                    .values_list('message_id', flat=True))
        labels = room_labels([m.room_id for m in rows], request.user)
        out = []
        for msg, data in zip(rows, MessageSerializer(rows, many=True, context={'request': request, 'saved_ids': saved}).data):
            label, room_type, workspace = labels.get(msg.room_id, ('', '', None))
            data.update({'room_id': msg.room_id, 'room_label': label, 'room_type': room_type, 'workspace': workspace})
            out.append(data)
        return Response({'data': out, 'message': ''})

    @action(detail=True, methods=['post'])
    def react(self, request, pk=None):
        msg = self.get_object()
        if msg.is_deleted:
            return bad("You can't react to a deleted message.")
        if msg.room.is_archived:
            return bad(f'#{msg.room.name} is archived.')
        emoji = str(request.data.get('emoji') or '').strip()
        if not emoji or len(emoji) > 32:
            return bad('Choose an emoji.')
        reaction, created = MessageReaction.objects.get_or_create(message=msg, user=request.user, emoji=emoji)
        if not created:
            reaction.delete()
        data = push_update(msg, request)
        return Response({'data': data, 'action': 'added' if created else 'removed', 'message': ''})

    @action(detail=True, methods=['post'])
    def pin(self, request, pk=None):
        msg = self.get_object()
        if msg.is_deleted:
            return bad("A deleted message can't be pinned.")
        if msg.room.is_archived:
            return bad(f'#{msg.room.name} is archived.')
        if msg.room.posting == 'admins' and not channel_admin(request.user, msg.room):
            return bad(f'Only channel admins can pin messages in #{msg.room.name}.', status.HTTP_403_FORBIDDEN)
        if msg.reply_to_id and not msg.is_pinned:
            return bad('Only messages in the conversation can be pinned, not replies in a thread.')
        msg.is_pinned = not msg.is_pinned
        msg.save(update_fields=['is_pinned'])
        data = push_update(msg, request)
        return Response({'message': 'Message pinned.' if msg.is_pinned else 'Message unpinned.',
                         'is_pinned': msg.is_pinned, 'data': data})

    @action(detail=True, methods=['post'], url_path='save')
    def save_for_later(self, request, pk=None):
        msg = self.get_object()
        saved = SavedMessage.objects.filter(user=request.user, message=msg).first()
        if saved:
            saved.delete()
        elif msg.is_deleted:
            return bad("A deleted message can't be saved.")
        else:
            SavedMessage.objects.create(user=request.user, message=msg)
        return Response({'data': {'id': msg.id, 'is_saved': not saved},
                         'message': 'Removed from saved items.' if saved else 'Saved for later.'})

    @action(detail=False, methods=['get'])
    def saved(self, request):
        """The person's saved messages, newest first, in conversations they're still in."""
        rows = (SavedMessage.objects.filter(user=request.user, message__is_deleted=False,
                                            message__room__participants=request.user)
                .select_related('message__room').distinct())
        raw_workspace = request.query_params.get('workspace')
        if raw_workspace:
            workspace_id = as_id(raw_workspace) or 0
            rows = rows.filter(Q(message__room__workspace_id=workspace_id) | Q(message__room__workspace__isnull=True))
        rows = list(rows.order_by('-created_at')[:200])
        msgs = {m.id: m for m in message_queryset().filter(id__in=[r.message_id for r in rows])}
        rooms = {r.message.room_id: r.message.room for r in rows}
        people = {room.id: [p for p in room.participants.all() if p.id != request.user.id]
                  for room in rooms.values() if room.room_type == 'private'}
        out = []
        for row in rows:
            msg = msgs.get(row.message_id)
            if not msg:
                continue
            room = rooms[msg.room_id]
            data = MessageSerializer(msg, context={'request': request, 'saved_ids': {msg.id}}).data
            if room.room_type == 'private':
                others = people.get(room.id) or []
                label = ', '.join(display_name(p) for p in others) or 'You'
            else:
                label = f'#{room.name}'
            data.update({'saved_at': row.created_at.isoformat(), 'room_id': room.id, 'room_label': label,
                         'room_type': room.room_type, 'workspace': room.workspace_id})
            out.append(data)
        return Response({'data': out, 'message': ''})

    @action(detail=True, methods=['get'])
    def thread(self, request, pk=None):
        msg = self.get_object()
        replies = list(message_queryset().filter(reply_to=msg, is_deleted=False).order_by('id'))
        saved = set(SavedMessage.objects.filter(user=request.user, message_id__in=[r.id for r in replies])
                    .values_list('message_id', flat=True))
        ctx = {'request': request, 'saved_ids': saved}
        return Response({'data': MessageSerializer(replies, many=True, context=ctx).data,
                         'parent': MessageSerializer(msg, context={'request': request}).data, 'message': ''})

    def partial_update(self, request, *args, **kwargs):
        msg = self.get_object()
        if msg.sender_id != request.user.id:
            return bad('You can only edit your own messages.', status.HTTP_403_FORBIDDEN)
        if msg.is_deleted:
            return bad("A deleted message can't be edited.")
        if msg.room.is_archived:
            return bad(f'#{msg.room.name} is archived.')
        content = str(request.data.get('content') or '').strip()
        if not content and not msg.file_url:
            return bad("A message can't be empty. Delete it instead.")
        if len(content) > MAX_MESSAGE:
            return bad(f'Messages can be up to {MAX_MESSAGE:,} characters.')
        if content != msg.content:
            msg.content = content
            msg.is_edited = True
            msg.save(update_fields=['content', 'is_edited', 'updated_at'])
        data = push_update(msg, request)
        return Response({'data': data, 'message': 'Message edited.'})

    def destroy(self, request, *args, **kwargs):
        msg = self.get_object()
        if msg.room.is_archived:
            return bad(f'#{msg.room.name} is archived.')
        if msg.sender_id != request.user.id:
            # Workspace owners and managers can remove messages from channels,
            # never from someone else's direct messages.
            if msg.room.room_type == 'private' or not is_manager(request.user, msg.room.workspace_id):
                return bad('You can only delete your own messages.', status.HTTP_403_FORBIDDEN)
        if not msg.is_deleted:
            msg.is_deleted = True
            msg.is_pinned = False
            msg.content = ''
            msg.file_url = msg.file_name = msg.file_type = msg.file_size = None
            msg.extra_files = []
            msg.save(update_fields=['is_deleted', 'is_pinned', 'content', 'file_url', 'file_name', 'file_type',
                                    'file_size', 'extra_files', 'updated_at'])
            msg.reactions.all().delete()
            SavedMessage.objects.filter(message=msg).delete()
            push_update(msg, request)
            if msg.reply_to_id:
                push_update(msg.reply_to, request)
        return Response({'data': {'id': msg.id}, 'message': 'Message deleted.'})

    @action(detail=True, methods=['get'], throttle_classes=[LinkPreviewThrottle])
    def preview(self, request, pk=None):
        """The preview card of a link in this message: {url, title,
        description, image, site_name}, or null when the page has none. Only
        links that are in the message can be previewed through it."""
        msg = self.get_object()
        url = str(request.query_params.get('url') or '').strip()
        if not url or msg.is_deleted or url not in (msg.content or ''):
            return bad('That link isn\u2019t in this message.')
        row = link_preview(url)
        if not row.ok:
            return Response({'data': None})
        return Response({'data': {'url': url, 'title': row.title, 'description': row.description,
                                  'image': row.image, 'site_name': row.site_name}})


class CallRoomViewSet(viewsets.GenericViewSet):
    """Call links. See apps.chat.signaling.call_access for who may join."""
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'])
    def initiate(self, request):
        """Start a call: claims a meeting link for you, and lets the people
        you invite join it. Calls from chat follow the chat's members."""
        from apps.presence.models import visible_user_ids
        from .models import CallRoom
        from .signaling import CHAT_CALL, MAX_KEY, call_access
        room_id = str(request.data.get('room_id') or f'room-{uuid.uuid4().hex[:10]}')
        if len(room_id) > MAX_KEY or not re.fullmatch(r'[\w-]+', room_id):
            return Response({'error': 'That call link is not valid.'}, status=status.HTTP_400_BAD_REQUEST)
        allowed, _title = call_access(request.user, room_id, claim=True)
        if not allowed:
            return Response({'error': "You can't start or join this call."}, status=status.HTTP_403_FORBIDDEN)
        raw = request.data.get('user_ids') or []
        wanted = {int(i) for i in raw if str(i).isdigit()} if isinstance(raw, list) else set()
        invited = sorted(wanted & visible_user_ids(request.user) - {request.user.id})
        if invited and not CHAT_CALL.match(room_id):
            row = CallRoom.objects.filter(key=room_id).first()
            if row is not None:
                row.invited.add(*invited)
        return Response({
            'data': {
                'room_id': room_id,
                'call_url': f'/call/{room_id}',
                'invited_users': invited,
            }
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def check(self, request):
        """Whether you may join a call, and its title, before you join."""
        from .signaling import call_access
        room_id = str(request.query_params.get('room') or '')
        allowed, title = call_access(request.user, room_id)
        return Response({'data': {'allowed': allowed, 'title': title}})
