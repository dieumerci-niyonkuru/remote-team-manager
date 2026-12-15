from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/time-off/(?P<workspace_id>\w+)/$', consumers.TimeOffConsumer.as_asgi()),
]
