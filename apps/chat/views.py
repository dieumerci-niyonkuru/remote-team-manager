import uuid
from rest_framework import generics, viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import ChatRoom, Message, MessageReaction, ReadReceipt
from .serializers import ChatRoomSerializer, MessageSerializer
from apps.accounts.models import User


class ChannelViewSet(viewsets.ModelViewSet):
    serializer_class = ChatRoomSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        workspace_id = self.request.query_params.get('workspace')
        show_all = str(self.request.query_params.get('all', '')).lower() in ('1', 'true')
        qs = ChatRoom.objects.filter(room_type__in=['group', 'workspace'])
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        if show_all:
            # Browsing channels to find one to join — scope to workspaces the user
            # belongs to (not just ones they've already joined), never beyond that.
            qs = qs.filter(workspace__members=user)
        else:
            qs = qs.filter(participants=user)
        return qs.distinct()

    def create(self, request, *args, **kwargs):
        import logging
        log = logging.getLogger(__name__)

        name = str(request.data.get('name') or '').strip()
        if not name:
            return Response({'detail': 'Channel name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        room_type = str(request.data.get('room_type') or 'group').strip()
        if room_type not in ('group', 'private', 'workspace'):
            room_type = 'group'

        # Resolve workspace by ID — skip the serializer write path to avoid
        # DRF's raise_errors_on_nested_writes assertion on nested fields.
        workspace_id = request.data.get('workspace')
        workspace = None
        if workspace_id:
            from apps.workspaces.models import Workspace
            try:
                # members=request.user: creating a channel requires actually
                # belonging to its workspace, not just knowing its id.
                workspace = Workspace.objects.get(id=workspace_id, members=request.user)
            except (Workspace.DoesNotExist, ValueError, TypeError):
                return Response(
                    {'detail': 'Workspace not found.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            room = ChatRoom.objects.create(
                name=name,
                room_type=room_type,
                workspace=workspace,
            )
            room.participants.add(request.user)
        except Exception as exc:
            log.exception('ChatRoom creation failed: %s', exc)
            return Response(
                {'detail': 'Could not create channel. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # Serialize for response — fall back to a minimal payload on error
        try:
            out = ChatRoomSerializer(room, context={'request': request})
            return Response({'data': out.data, 'message': 'Channel created.'}, status=status.HTTP_201_CREATED)
        except Exception as exc:
            log.exception('ChatRoom response serialization failed: %s', exc)
            return Response({
                'data': {
                    'id': room.id,
                    'name': room.name,
                    'room_type': room.room_type,
                    'workspace': workspace.id if workspace else None,
                    'participants': [],
                    'created_at': room.created_at.isoformat(),
                    'last_message': None,
                    'unread_count': 0,
                    'pinned_messages': [],
                },
                'message': 'Channel created.',
            }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def join(self, request, pk=None):
        # Deliberately not self.get_object(): the default queryset only returns
        # rooms the user has already joined, so a not-yet-joined channel would
        # always 404 here. Joining only requires being a member of the room's
        # workspace, never prior participation.
        room = get_object_or_404(
            ChatRoom.objects.filter(room_type__in=['group', 'workspace'], workspace__members=request.user),
            pk=pk,
        )
        room.participants.add(request.user)
        data = ChatRoomSerializer(room, context={'request': request}).data
        return Response({'message': 'Joined channel.', 'data': data})

    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        room = self.get_object()
        room.participants.remove(request.user)
        return Response({'message': 'Left channel.'})

    @action(detail=True, methods=['post'])
    def read(self, request, pk=None):
        room = self.get_object()
        unread = Message.objects.filter(room=room, is_deleted=False).exclude(sender=request.user)
        for msg in unread:
            ReadReceipt.objects.get_or_create(message=msg, user=request.user)
        unread.update(is_read=True)
        return Response({'message': 'Marked as read.'})

    @action(detail=True, methods=['get'])
    def pinned(self, request, pk=None):
        room = self.get_object()
        msgs = room.messages.filter(is_pinned=True, is_deleted=False).order_by('-created_at')
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})

    @action(detail=True, methods=['get'])
    def search(self, request, pk=None):
        room = self.get_object()
        q = request.query_params.get('q', '').strip()
        if not q:
            return Response({'data': []})
        msgs = room.messages.filter(content__icontains=q, is_deleted=False).order_by('-created_at')[:50]
        return Response({'data': MessageSerializer(msgs, many=True, context={'request': request}).data})


class DirectMessageViewSet(viewsets.ModelViewSet):
    serializer_class = ChatRoomSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ChatRoom.objects.filter(
            room_type='private',
            participants=self.request.user,
        ).distinct()

    def create(self, request, *args, **kwargs):
        other_user_id = request.data.get('user_id') or request.data.get('recipient')
        if not other_user_id:
            return Response({'error': 'user_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            other_user = User.objects.get(id=other_user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        existing = ChatRoom.objects.filter(
            room_type='private',
            participants=request.user,
        ).filter(participants=other_user).first()

        if existing:
            serializer = self.get_serializer(existing, context={'request': request})
            return Response({'data': serializer.data})

        room = ChatRoom.objects.create(
            room_type='private',
            name=f"DM: {request.user.username} & {other_user.username}",
        )
        room.participants.add(request.user, other_user)
        serializer = self.get_serializer(room, context={'request': request})
        return Response({'data': serializer.data}, status=status.HTTP_201_CREATED)


class MessageViewSet(viewsets.ModelViewSet):
    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Message.objects.filter(
            room__participants=user,
        ).select_related('sender', 'room', 'reply_to', 'reply_to__sender').prefetch_related(
            'reactions__user', 'read_receipts__user', 'replies',
        )
        channel_id = self.request.query_params.get('channel') or self.request.query_params.get('thread')
        if channel_id:
            qs = qs.filter(room_id=channel_id)
        return qs.order_by('-created_at')

    def list(self, request, *args, **kwargs):
        # Thread replies live in the same table as top-level messages, but
        # should only show up inside their own thread panel (via the `thread`
        # action), not as separate entries in the main channel feed — the
        # parent's reply_count already summarizes them there. get_queryset()
        # itself can't exclude replies, since react/pin/edit/delete/thread all
        # look up a single message (including replies) through that same method.
        queryset = self.filter_queryset(self.get_queryset()).filter(reply_to__isnull=True)
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        room_id = request.data.get('room') or request.data.get('channel')
        content = request.data.get('content', '').strip()
        if not room_id or not content:
            return Response({'error': 'room and content are required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            room = ChatRoom.objects.get(id=room_id, participants=request.user)
        except ChatRoom.DoesNotExist:
            return Response({'error': 'Room not found or access denied.'}, status=status.HTTP_404_NOT_FOUND)

        # Accept both 'reply_to' and 'reply_to_id' for backwards compat with thread sidebar
        raw_reply_id = request.data.get('reply_to') or request.data.get('reply_to_id')
        reply_to = None
        if raw_reply_id:
            try:
                reply_to = Message.objects.get(id=raw_reply_id, room=room)
            except Message.DoesNotExist:
                pass

        message = Message.objects.create(
            room=room,
            sender=request.user,
            content=content,
            reply_to=reply_to,
            file_url=request.data.get('file_url'),
            file_name=request.data.get('file_name'),
            file_type=request.data.get('file_type'),
        )
        serializer = self.get_serializer(message, context={'request': request})
        msg_data = serializer.data

        # Messages are created over this REST endpoint (the frontend never sends
        # chat messages over the websocket itself), so this is the only place a
        # live push to other open Chat windows in the room can come from. Without
        # it, a plain top-level message only reaches other participants the next
        # time something else happens to reload the message list.
        try:
            from channels.layers import get_channel_layer
            from asgiref.sync import async_to_sync
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                f'chat_{room_id}',
                {'type': 'chat_message', 'message': dict(msg_data)},
            )
        except Exception:
            pass  # channel layer unavailable (e.g. in-memory, or WS not connected)

        return Response({'data': msg_data}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def react(self, request, pk=None):
        msg = self.get_object()
        emoji = request.data.get('emoji', '').strip()
        if not emoji:
            return Response({'error': 'emoji is required.'}, status=status.HTTP_400_BAD_REQUEST)

        reaction, created = MessageReaction.objects.get_or_create(
            message=msg, user=request.user, emoji=emoji,
        )
        if not created:
            reaction.delete()
            action_taken = 'removed'
        else:
            action_taken = 'added'

        serializer = self.get_serializer(msg, context={'request': request})
        return Response({'data': serializer.data, 'action': action_taken})

    @action(detail=True, methods=['post'])
    def pin(self, request, pk=None):
        msg = self.get_object()
        msg.is_pinned = not msg.is_pinned
        msg.save(update_fields=['is_pinned'])
        state = 'pinned' if msg.is_pinned else 'unpinned'
        return Response({'message': f'Message {state}.', 'is_pinned': msg.is_pinned})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        msg = self.get_object()
        ReadReceipt.objects.get_or_create(message=msg, user=request.user)
        msg.is_read = True
        msg.save(update_fields=['is_read'])
        return Response({'message': 'Marked as read.'})

    @action(detail=True, methods=['get'])
    def thread(self, request, pk=None):
        msg = self.get_object()
        replies = msg.replies.filter(is_deleted=False).select_related(
            'sender', 'reply_to',
        ).prefetch_related('reactions__user')
        return Response({'data': MessageSerializer(replies, many=True, context={'request': request}).data})

    def partial_update(self, request, *args, **kwargs):
        msg = self.get_object()
        if msg.sender != request.user:
            return Response({'error': "Cannot edit others' messages."}, status=status.HTTP_403_FORBIDDEN)
        new_content = request.data.get('content', '').strip()
        if not new_content:
            return Response({'error': 'Content cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        msg.content = new_content
        msg.is_edited = True
        msg.save(update_fields=['content', 'is_edited', 'updated_at'])
        return Response({'data': self.get_serializer(msg, context={'request': request}).data})

    def destroy(self, request, *args, **kwargs):
        msg = self.get_object()
        if msg.sender != request.user:
            return Response({'error': "Cannot delete others' messages."}, status=status.HTTP_403_FORBIDDEN)
        msg.is_deleted = True
        msg.content = '[This message was deleted]'
        msg.save(update_fields=['is_deleted', 'content', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class CallRoomViewSet(viewsets.GenericViewSet):
    """Creates and manages call room tokens for WebRTC sessions."""
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'])
    def initiate(self, request):
        room_id = request.data.get('room_id') or str(uuid.uuid4())[:8].upper()
        user_ids = request.data.get('user_ids', [])
        call_url = f'/call?room={room_id}'
        return Response({
            'data': {
                'room_id': room_id,
                'call_url': call_url,
                'invited_users': user_ids,
            }
        }, status=status.HTTP_201_CREATED)
