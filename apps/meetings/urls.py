from rest_framework.routers import DefaultRouter
from .views import MeetingNoteViewSet

router = DefaultRouter()
router.register(r'meeting-notes', MeetingNoteViewSet, basename='meetingnote')
urlpatterns = router.urls
