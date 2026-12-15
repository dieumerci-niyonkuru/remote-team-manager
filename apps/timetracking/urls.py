from rest_framework.routers import DefaultRouter

from .views import TimeEntryViewSet

# /api/time-entries/ (+ start/, stop/, current/, summary/, team/, settings/, reminders/)
router = DefaultRouter()
router.register(r'time-entries', TimeEntryViewSet, basename='time-entries')
urlpatterns = router.urls
