from rest_framework.routers import DefaultRouter

from .views import GameRoomViewSet

router = DefaultRouter()
router.register(r'games', GameRoomViewSet, basename='games')
urlpatterns = router.urls
