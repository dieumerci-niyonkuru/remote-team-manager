from rest_framework.routers import DefaultRouter

from .views import WorkPlanItemViewSet, WorkPlanViewSet

router = DefaultRouter()
router.register(r'work-plans', WorkPlanViewSet, basename='work-plan')
router.register(r'work-plan-items', WorkPlanItemViewSet, basename='work-plan-item')
urlpatterns = router.urls
