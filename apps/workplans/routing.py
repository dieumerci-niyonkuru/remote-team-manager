from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/work-plans/(?P<workspace_id>\w+)/$', consumers.WorkPlanConsumer.as_asgi()),
]
