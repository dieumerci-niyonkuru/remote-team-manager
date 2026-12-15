"""Work plans API, shared by everyone in a workspace.

Who can do what (same as tasks):
- every member can see the workspace's plans;
- owners, managers and developers ("Members" in the app) can create plans,
  add items and move them along;
- guests (viewers) can only look;
- a plan can be deleted by its creator or a workspace owner/manager.

Every change is pushed to the workspace's `work_plans_<id>` websocket group
so open pages update without a reload.
"""
import logging

from django.db.models import Max
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response

from apps.workspaces.models import WorkspaceMember

from .models import WorkPlan, WorkPlanItem
from .serializers import WorkPlanItemSerializer, WorkPlanSerializer

logger = logging.getLogger(__name__)

EDIT_ROLES = ('owner', 'manager', 'developer')
ADMIN_ROLES = ('owner', 'manager')
READ_ONLY_MESSAGE = 'Guests can view work plans but not change them.'


def _role(user, workspace_id):
    return WorkspaceMember.objects.filter(workspace_id=workspace_id, user=user) \
        .values_list('role', flat=True).first()


def _require_editor(user, workspace_id):
    role = _role(user, workspace_id)
    if role is None:
        # 404 rather than 403, so outsiders can't probe which workspaces exist.
        raise NotFound()
    if role not in EDIT_ROLES:
        raise PermissionDenied(READ_ONLY_MESSAGE)
    return role


def _plans_with_items():
    return WorkPlan.objects.select_related('created_by').prefetch_related('items__assignee')


def broadcast_plan(plan_id, workspace_id, deleted=False):
    try:
        from asgiref.sync import async_to_sync
        from channels.layers import get_channel_layer
        event = {'type': 'work_plan_update', 'action': 'deleted' if deleted else 'updated', 'plan_id': plan_id}
        if not deleted:
            event['plan'] = WorkPlanSerializer(_plans_with_items().get(id=plan_id)).data
        async_to_sync(get_channel_layer().group_send)(f'work_plans_{workspace_id}', event)
    except Exception:
        # Live updates are a nicety; the change itself is already saved.
        logger.exception('Could not broadcast work plan %s', plan_id)


def _log_activity(plan, user, action):
    try:
        from apps.workspaces.models import ActivityFeed
        ActivityFeed.objects.create(
            workspace=plan.workspace, actor=user, action=action,
            object_type='work plan', object_id=plan.id, object_name=plan.name,
        )
    except Exception:
        logger.exception('Could not log work plan activity')


def _notify_assignee(item, actor):
    """Tell someone they were put on a work plan item (not when they did it themselves)."""
    if not item.assignee_id or item.assignee_id == actor.id:
        return
    try:
        from apps.notifications.models import create_and_push_notification
        create_and_push_notification(
            recipient=item.assignee, actor=actor,
            verb=f'gave you "{item.title[:60]}" in a work plan',
            description=item.plan.name, category='task',
            deep_link=f'/sprints?plan={item.plan_id}&ws={item.plan.workspace_id}',
        )
    except Exception:
        logger.exception('Could not send work plan notification')


class WorkPlanViewSet(viewsets.ModelViewSet):
    serializer_class = WorkPlanSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
    queryset = WorkPlan.objects.none()

    def get_queryset(self):
        qs = _plans_with_items().filter(workspace__members=self.request.user)
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs.distinct()

    def list(self, request, *args, **kwargs):
        data = self.get_serializer(self.get_queryset(), many=True).data
        return Response({'data': data})

    def retrieve(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_object()).data})

    def create(self, request, *args, **kwargs):
        workspace_id = request.data.get('workspace')
        if not workspace_id:
            return Response({'workspace': ['Choose a workspace.']}, status=status.HTTP_400_BAD_REQUEST)
        _require_editor(request.user, workspace_id)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = serializer.save(created_by=request.user)
        _log_activity(plan, request.user, 'created')
        broadcast_plan(plan.id, plan.workspace_id)
        data = self.get_serializer(_plans_with_items().get(id=plan.id)).data
        return Response({'data': data, 'message': 'Work plan created.'}, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        plan = self.get_object()
        _require_editor(request.user, plan.workspace_id)
        old_status = plan.status
        serializer = self.get_serializer(plan, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        plan = serializer.save()
        if plan.status != old_status and plan.status in ('active', 'completed'):
            _log_activity(plan, request.user, 'started' if plan.status == 'active' else 'finished')
        broadcast_plan(plan.id, plan.workspace_id)
        return Response({'data': self.get_serializer(_plans_with_items().get(id=plan.id)).data})

    def destroy(self, request, *args, **kwargs):
        plan = self.get_object()
        role = _require_editor(request.user, plan.workspace_id)
        if role not in ADMIN_ROLES and plan.created_by_id != request.user.id:
            raise PermissionDenied('Only the person who made this plan, or a workspace admin, can delete it.')
        plan_id, workspace_id = plan.id, plan.workspace_id
        _log_activity(plan, request.user, 'deleted')
        plan.delete()
        broadcast_plan(plan_id, workspace_id, deleted=True)
        return Response({'message': 'Work plan deleted.'}, status=status.HTTP_200_OK)


class WorkPlanItemViewSet(viewsets.ModelViewSet):
    serializer_class = WorkPlanItemSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
    queryset = WorkPlanItem.objects.none()

    def get_queryset(self):
        qs = WorkPlanItem.objects.select_related('assignee', 'plan') \
            .filter(plan__workspace__members=self.request.user)
        plan_id = self.request.query_params.get('plan')
        if plan_id:
            qs = qs.filter(plan_id=plan_id)
        return qs.distinct()

    def list(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_queryset(), many=True).data})

    def retrieve(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_object()).data})

    def create(self, request, *args, **kwargs):
        plan_id = request.data.get('plan')
        if not plan_id:
            return Response({'plan': ['Choose a work plan.']}, status=status.HTTP_400_BAD_REQUEST)
        plan = get_object_or_404(WorkPlan, id=plan_id, workspace__members=request.user)
        _require_editor(request.user, plan.workspace_id)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        last = plan.items.aggregate(m=Max('position'))['m']
        item = serializer.save(plan=plan, created_by=request.user,
                               position=0 if last is None else last + 1)
        broadcast_plan(plan.id, plan.workspace_id)
        _notify_assignee(item, request.user)
        return Response({'data': self.get_serializer(item).data}, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        item = self.get_object()
        _require_editor(request.user, item.plan.workspace_id)
        old_assignee_id = item.assignee_id
        serializer = self.get_serializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        broadcast_plan(item.plan_id, item.plan.workspace_id)
        if item.assignee_id != old_assignee_id:
            _notify_assignee(item, request.user)
        return Response({'data': self.get_serializer(item).data})

    def destroy(self, request, *args, **kwargs):
        item = self.get_object()
        _require_editor(request.user, item.plan.workspace_id)
        plan_id, workspace_id = item.plan_id, item.plan.workspace_id
        item.delete()
        broadcast_plan(plan_id, workspace_id)
        return Response({'message': 'Item removed.'}, status=status.HTTP_200_OK)
