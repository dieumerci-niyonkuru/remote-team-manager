import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from .models import WikiArticle

class WikiCollabConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.article_id = self.scope['url_route']['kwargs']['article_id']
        self.room_group_name = f'wiki_{self.article_id}'

        self.user = await self._authenticate()
        if not self.user or not await self._can_access():
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        data = json.loads(text_data)
        patch = data.get('patch')
        if patch is None:
            return
        # Broadcast to other users
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'wiki_patch',
                'patch': patch,
                'sender': self.user.id,
            }
        )

    async def wiki_patch(self, event):
        # Do not send back to the sender
        if event['sender'] == self.user.id:
            return
        await self.send(text_data=json.dumps({'patch': event['patch']}))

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
    def _can_access(self):
        return WikiArticle.objects.filter(
            id=self.article_id, workspace__members=self.user
        ).exists()
