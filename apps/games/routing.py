from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/games/(?P<workspace_id>\w+)/$', consumers.GameConsumer.as_asgi()),
]
