from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/time/(?P<workspace_id>\w+)/$', consumers.TimeConsumer.as_asgi()),
]
