"""Connected apps for a workspace.

Everyone in the workspace sees what is connected. Only owners and admins
connect, change, test or remove an app, and they never get secrets back
(see serializers.py). Connecting checks the connection for real first:
Slack, webhooks and email get a test message; GitHub and Notion tokens are
checked against their APIs.
"""
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.workspaces.models import Workspace, WorkspaceMember

from .models import Integration
from .providers import IntegrationError, clean_config, verify
from .serializers import EVENT_CHOICES, IntegrationSerializer

ADMIN_ROLES = ('owner', 'manager')
ADMIN_ONLY = 'Only workspace owners or admins can connect or change apps.'


def _role(user, workspace_id):
    role = WorkspaceMember.objects.filter(workspace_id=workspace_id, user=user).values_list('role', flat=True).first()
    if role is None:
        raise NotFound()
    return role


def _require_admin(user, workspace_id):
    if _role(user, workspace_id) not in ADMIN_ROLES:
        raise PermissionDenied(ADMIN_ONLY)


class IntegrationViewSet(viewsets.ModelViewSet):
    serializer_class = IntegrationSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
    queryset = Integration.objects.none()

    def get_queryset(self):
        qs = Integration.objects.filter(workspace__members=self.request.user).select_related('workspace', 'connected_by')
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs.distinct().order_by('type')

    def get_serializer_context(self):
        context = super().get_serializer_context()
        admin_ws = set(WorkspaceMember.objects.filter(user=self.request.user, role__in=ADMIN_ROLES)
                       .values_list('workspace_id', flat=True))
        context['is_admin'] = {wid: True for wid in admin_ws}
        return context

    def _out(self, integration, message=None, code=status.HTTP_200_OK):
        body = {'data': self.get_serializer(integration).data}
        if message:
            body['message'] = message
        return Response(body, status=code)

    def list(self, request, *args, **kwargs):
        return Response({'data': self.get_serializer(self.get_queryset(), many=True).data, 'events': EVENT_CHOICES})

    def retrieve(self, request, *args, **kwargs):
        return self._out(self.get_object())

    def _check_and_save(self, integration, message_prefix=''):
        try:
            message, details = verify(integration)
        except IntegrationError as exc:
            raise ValidationError({'detail': str(exc)})
        if details:
            integration.config = {**integration.config, 'details': details}
        integration.last_used_at = timezone.now()
        integration.last_error = ''
        integration.save()
        return f'{message_prefix}{message}'

    def create(self, request, *args, **kwargs):
        workspace = get_object_or_404(Workspace, id=request.data.get('workspace'), members=request.user)
        _require_admin(request.user, workspace.id)
        kind = request.data.get('type')
        if kind not in dict(Integration.INTEGRATION_TYPES):
            raise ValidationError({'type': 'Pick an app from the list.'})
        if Integration.objects.filter(workspace=workspace, type=kind).exists():
            raise ValidationError({'detail': 'This app is already connected. Change its settings instead.'})
        try:
            config = clean_config(kind, request.data.get('config'))
        except IntegrationError as exc:
            raise ValidationError({'detail': str(exc)})
        integration = Integration(workspace=workspace, type=kind, config=config, connected_by=request.user)
        message = self._check_and_save(integration)
        return self._out(integration, message, status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        integration = self.get_object()
        _require_admin(request.user, integration.workspace_id)
        if 'is_active' in request.data:
            integration.is_active = bool(request.data.get('is_active'))
        if 'config' in request.data:
            incoming = dict(request.data.get('config') or {})
            # Leaving a secret field empty keeps the saved one.
            for key, value in integration.config.items():
                if key != 'details' and not incoming.get(key) and key not in ('events', 'channel_label', 'folder_name'):
                    incoming[key] = value
            try:
                integration.config = clean_config(integration.type, incoming)
            except IntegrationError as exc:
                raise ValidationError({'detail': str(exc)})
            return self._out(integration, self._check_and_save(integration, 'Saved. '))
        integration.save()
        return self._out(integration, 'Turned on.' if integration.is_active else 'Paused. Nothing will be sent until you turn it back on.')

    @action(detail=True, methods=['post'])
    def test(self, request, pk=None):
        integration = self.get_object()
        _require_admin(request.user, integration.workspace_id)
        try:
            message, details = verify(integration)
        except IntegrationError as exc:
            integration.last_error = str(exc)[:300]
            integration.save(update_fields=['last_error', 'updated_at'])
            raise ValidationError({'detail': str(exc)})
        if details:
            integration.config = {**integration.config, 'details': details}
        integration.last_used_at = timezone.now()
        integration.last_error = ''
        integration.save()
        return self._out(integration, message)

    def destroy(self, request, *args, **kwargs):
        integration = self.get_object()
        _require_admin(request.user, integration.workspace_id)
        name = integration.get_type_display()
        integration.delete()
        return Response({'message': f'{name} disconnected.'}, status=status.HTTP_200_OK)
