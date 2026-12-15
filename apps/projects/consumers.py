import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


class TaskConsumer(AsyncWebsocketConsumer):
    # Workspace members join `<group_prefix>_<workspace_id>`. Subclasses
    # (e.g. work plans) reuse the same login and membership checks.
    group_prefix = 'tasks'

    async def connect(self):
        self.workspace_id = self.scope['url_route']['kwargs']['workspace_id']
        self.room_group_name = f'{self.group_prefix}_{self.workspace_id}'

        user = await self._authenticate()
        if not user or not await self._is_member(user):
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

    async def task_update(self, event):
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
    def _is_member(self, user):
        from apps.workspaces.models import Workspace
        return Workspace.objects.filter(id=self.workspace_id, members=user).exists()
