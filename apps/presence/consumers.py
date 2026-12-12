import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils.timezone import now


class PresenceConsumer(AsyncWebsocketConsumer):
    """Broadcasts the live online-users roster to every connected client.

    Global in scope — matches PresenceViewSet.online_users (REST), which has
    never been workspace-scoped either. Every connect/disconnect/heartbeat
    re-sends the full roster rather than a delta, matching what
    PresenceHandler.jsx already expects (`setOnlineUsers(data.users)` replaces
    its state outright, it doesn't merge).
    """
    GROUP_NAME = 'presence_global'

    async def connect(self):
        self.user = await self._authenticate()
        if not self.user:
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(self.GROUP_NAME, self.channel_name)
        await self.accept()

        await self._mark_online()
        await self._broadcast_roster()

    async def disconnect(self, close_code):
        if not getattr(self, 'user', None):
            return
        await self.channel_layer.group_discard(self.GROUP_NAME, self.channel_name)
        # Simplification: a second open tab/connection for the same user will
        # flip them back to "online" on its own next heartbeat/reconnect, but
        # this doesn't track per-user connection counts, so closing one of two
        # simultaneous connections marks them offline until that happens.
        await self._mark_offline()
        await self._broadcast_roster()

    async def receive(self, text_data=None, bytes_data=None):
        if not getattr(self, 'user', None):
            return
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            return
        if data.get('type') == 'heartbeat':
            await self._mark_online()
            await self._broadcast_roster()

    async def presence_update(self, event):
        await self.send(text_data=json.dumps(event))

    def _get_token_from_scope(self):
        query_string = self.scope.get('query_string', b'').decode()
        for param in query_string.split('&'):
            if param.startswith('token='):
                return param[6:]
        return None

    @database_sync_to_async
    def _authenticate(self):
        user = self.scope.get('user')
        if user and user.is_authenticated:
            return user
        token = self._get_token_from_scope()
        if not token:
            return None
        try:
            from rest_framework_simplejwt.tokens import AccessToken
            from apps.accounts.models import User
            decoded = AccessToken(token)
            return User.objects.get(id=decoded['user_id'])
        except Exception:
            return None

    @database_sync_to_async
    def _mark_online(self):
        from .models import Presence
        presence, _ = Presence.objects.get_or_create(user=self.user)
        presence.last_activity = now()
        if presence.status == 'offline':
            presence.status = 'online'
        presence.save(update_fields=['last_activity', 'status'])

    @database_sync_to_async
    def _mark_offline(self):
        from .models import Presence
        Presence.objects.filter(user=self.user).update(status='offline')

    @database_sync_to_async
    def _online_users_payload(self):
        from .models import get_online_users_data
        return get_online_users_data()

    async def _broadcast_roster(self):
        users = await self._online_users_payload()
        await self.channel_layer.group_send(self.GROUP_NAME, {
            'type': 'presence_update',
            'users': users,
        })


class WorkspaceConsumer(AsyncWebsocketConsumer):
    """Broadcasts workspace-level events: task updates, presence, notifications."""

    async def connect(self):
        self.user = self.scope.get('user')
        if not self.user or not self.user.is_authenticated:
            await self.close()
            return

        workspace_id = self.scope['url_route']['kwargs']['workspace_id']
        self.group_name = f'workspace_{workspace_id}'

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Update presence
        await self.update_presence('online')

        # Notify others of join
        await self.channel_layer.group_send(self.group_name, {
            'type': 'user_presence',
            'user_id': self.user.id,
            'username': self.user.username,
            'status': 'online',
        })

    async def disconnect(self, code):
        if hasattr(self, 'group_name'):
            await self.update_presence('offline')
            await self.channel_layer.group_send(self.group_name, {
                'type': 'user_presence',
                'user_id': self.user.id,
                'username': self.user.username,
                'status': 'offline',
            })
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            return

        event_type = data.get('type')

        if event_type == 'task_update':
            await self.channel_layer.group_send(self.group_name, {
                'type': 'task_updated',
                'task': data.get('task', {}),
                'action': data.get('action', 'update'),
                'sender_id': self.user.id,
            })
        elif event_type == 'cursor_move':
            await self.channel_layer.group_send(self.group_name, {
                'type': 'cursor_moved',
                'x': data.get('x'),
                'y': data.get('y'),
                'user_id': self.user.id,
                'color': data.get('color', '#3366ff'),
            })
        elif event_type == 'heartbeat':
            await self.update_presence('online')

    async def task_updated(self, event):
        if event.get('sender_id') != self.user.id:
            await self.send(text_data=json.dumps({'type': 'task_update', **event}))

    async def user_presence(self, event):
        await self.send(text_data=json.dumps({'type': 'presence', **event}))

    async def cursor_moved(self, event):
        if event.get('user_id') != self.user.id:
            await self.send(text_data=json.dumps({'type': 'cursor', **event}))

    async def workspace_broadcast(self, event):
        await self.send(text_data=json.dumps({'type': 'broadcast', **event}))

    @database_sync_to_async
    def update_presence(self, status):
        try:
            from apps.presence.models import Presence
            Presence.objects.update_or_create(
                user=self.user,
                defaults={'status': status, 'last_activity': now()}
            )
        except Exception:
            pass
