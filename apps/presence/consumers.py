import asyncio
import json
import time

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.utils.timezone import now


class PresenceConsumer(AsyncWebsocketConsumer):
    """Sends each open app who's online, limited to the people who share a
    workspace with whoever is signed in.

    Every connect, disconnect and heartbeat sends the full roster to the
    group, and each connection keeps only the people its user may see. That
    list is refreshed every minute, so someone who joins a workspace appears
    without a reload. PresenceHandler.jsx replaces its roster with each one it
    receives (it doesn't merge).
    """
    GROUP_NAME = 'presence_global'
    VISIBLE_FOR = 60  # seconds
    GRACE = 2  # seconds to hear from another tab before someone counts as gone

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
        # One tab closing doesn't mean they've gone. They may have another
        # open, be on their phone too, or only be refreshing the page. Any
        # other connection of theirs answers the check, and a refreshed page
        # connects again; only if nothing is heard are they offline. Their
        # away setting and status line are kept.
        closed_at = now()
        await self.channel_layer.group_send(self.GROUP_NAME, {'type': 'presence_check', 'user_id': self.user.id})
        await asyncio.sleep(self.GRACE)
        if await self._mark_offline(closed_at):
            await self._broadcast_roster()

    async def presence_check(self, event):
        if event.get('user_id') == self.user.id:
            await self._mark_online()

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
        visible = await self._visible()
        users = [u for u in event.get('users', []) if u.get('id') in visible]
        await self.send(text_data=json.dumps({'type': 'presence_update', 'users': users}))

    async def _visible(self):
        if getattr(self, '_visible_ids', None) is None or time.monotonic() - self._visible_at > self.VISIBLE_FOR:
            self._visible_ids = await self._load_visible()
            self._visible_at = time.monotonic()
        return self._visible_ids

    @database_sync_to_async
    def _load_visible(self):
        from .models import visible_user_ids
        return visible_user_ids(self.user)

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
        if presence.status != 'online':
            presence.status = 'online'
        presence.save(update_fields=['last_activity', 'status'])

    @database_sync_to_async
    def _mark_offline(self, closed_at):
        """Marks them offline unless something was heard since closed_at."""
        from .models import Presence
        return Presence.objects.filter(user=self.user, last_activity__lt=closed_at).update(status='offline') > 0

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
    """Workspace-level events: task updates and cursors, for members of that
    workspace only."""

    async def connect(self):
        self.user = self.scope.get('user')
        if not self.user or not self.user.is_authenticated:
            await self.close()
            return

        workspace_id = self.scope['url_route']['kwargs']['workspace_id']
        if not await self._is_member(workspace_id):
            await self.close(code=4004)
            return
        self.group_name = f'workspace_{workspace_id}'

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Update presence
        await self.update_presence('online')

        # Notify others of join
        await self.channel_layer.group_send(self.group_name, {
            'type': 'user_presence',
            'user_id': self.user.id,
            'status': 'online',
        })

    async def disconnect(self, code):
        if hasattr(self, 'group_name'):
            await self.update_presence('offline')
            await self.channel_layer.group_send(self.group_name, {
                'type': 'user_presence',
                'user_id': self.user.id,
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
    def _is_member(self, workspace_id):
        from apps.workspaces.models import WorkspaceMember
        return WorkspaceMember.objects.filter(workspace_id=workspace_id, user=self.user).exists()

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
