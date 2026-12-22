"""Trash API — /api/trash/.

GET  /api/trash/?workspace=<id>           what's in the workspace's Trash
POST /api/trash/restore/  {workspace, kind, id}
POST /api/trash/delete/   {workspace, kind, id}   delete for good now
POST /api/trash/empty/    {workspace}             delete for good all you may

kind is 'project', 'task' or 'wiki'. Everyone in the workspace sees what's in
its Trash, as they saw those things before; the person who deleted something,
or an owner or admin, can restore it or delete it for good. Things deleted
more than 30 days ago are deleted for good before the list is made. Deleted
notes are private, so they keep their own trash in /api/notes/.
"""
import math
from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import APIException, NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.chat.serializers import display_name
from apps.projects.models import Project, Task
from apps.wiki.models import WikiArticle
from apps.workspaces.models import WorkspaceMember
from .service import ARRANGERS, TRASH_DAYS, can_manage, purge_expired

KINDS = ('project', 'task', 'wiki')
NOT_YOURS = 'Only the person who deleted this, or an owner or admin, can do that.'
PROJECT_FIRST = 'Its project is in the Trash too. Restore the project first.'
GONE = 'That isn’t in the Trash any more.'


class Refused(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = 'That can’t be done.'
    default_code = 'refused'


def _membership(workspace_id, user):
    try:
        wid = int(workspace_id)
    except (TypeError, ValueError):
        raise Refused('Choose a workspace.')
    membership = WorkspaceMember.objects.filter(workspace_id=wid, user=user).first()
    if not membership:
        raise NotFound('Workspace not found.')
    return membership


def _trashed(kind, workspace_id):
    if kind == 'project':
        return Project.everything.filter(workspace_id=workspace_id, trashed_at__isnull=False)
    if kind == 'task':
        return Task.everything.filter(project__workspace_id=workspace_id, trashed_at__isnull=False)
    return WikiArticle.everything.filter(workspace_id=workspace_id, trashed_at__isnull=False)


def _find(membership, data):
    kind = data.get('kind')
    if kind not in KINDS:
        raise Refused('Choose a project, task or wiki page.')
    try:
        pk = int(data.get('id'))
    except (TypeError, ValueError):
        raise Refused('Choose something in the Trash.')
    obj = _trashed(kind, membership.workspace_id).select_related('trashed_by').filter(pk=pk).first()
    if not obj:
        raise NotFound(GONE)
    return kind, obj


def _person(user):
    return {'id': user.id, 'name': display_name(user)} if user else None


def _plural(n, one, many=None):
    return f'{n} {one if n == 1 else (many or one + "s")}'


class TrashListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        membership = _membership(request.query_params.get('workspace'), request.user)
        wid = membership.workspace_id
        purge_expired(wid)
        now = timezone.now()

        def item(kind, obj, title, detail, blocked='', **extra):
            allowed = can_manage(membership, obj)
            left = (obj.trashed_at + timedelta(days=TRASH_DAYS) - now).total_seconds() / 86400
            return {
                'kind': kind, 'id': obj.id, 'title': title, 'detail': detail,
                'trashed_at': obj.trashed_at.isoformat(),
                'days_left': max(0, math.ceil(left)),
                'trashed_by': _person(obj.trashed_by),
                'can_restore': allowed and not blocked,
                'can_delete': allowed,
                'blocked': blocked if allowed else '',
                **extra,
            }

        items = []
        projects = (_trashed('project', wid).select_related('trashed_by')
                    .annotate(live_tasks=Count('tasks', filter=Q(tasks__trashed_at__isnull=True))))
        for p in projects:
            items.append(item('project', p, p.name, _plural(p.live_tasks, 'task') if p.live_tasks else 'No tasks'))
        for t in _trashed('task', wid).select_related('trashed_by', 'project'):
            items.append(item('task', t, t.title, f'In {t.project.name}',
                              blocked=PROJECT_FIRST if t.project.trashed_at else '', project_id=t.project_id))
        for a in _trashed('wiki', wid).select_related('trashed_by'):
            items.append(item('wiki', a, a.title, a.category or 'Wiki page'))
        items.sort(key=lambda it: it['trashed_at'], reverse=True)
        return Response({
            'data': items,
            'days': TRASH_DAYS,
            'can_empty': membership.role in ARRANGERS or any(it['can_delete'] for it in items),
        })


class TrashRestoreView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        kind, obj = _find(membership, request.data)
        if not can_manage(membership, obj):
            raise PermissionDenied(NOT_YOURS)
        fields = ['trashed_at', 'trashed_by']
        if kind == 'task' and obj.project.trashed_at:
            raise Refused(PROJECT_FIRST)
        if kind == 'wiki' and obj.parent_id and not WikiArticle.objects.filter(pk=obj.parent_id).exists():
            obj.parent = None  # the page it was inside is in the Trash too
            fields.append('parent')
        obj.trashed_at = None
        obj.trashed_by = None
        obj.save(update_fields=fields)
        if kind == 'task':
            from apps.projects.views import broadcast_task
            broadcast_task(obj, 'created')
        return Response({'data': {'kind': kind, 'id': obj.id}, 'message': 'Restored.'})


class TrashDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        kind, obj = _find(membership, request.data)
        if not can_manage(membership, obj):
            raise PermissionDenied(NOT_YOURS)
        obj.delete()
        return Response({'data': None, 'message': 'Deleted for good.'})


class TrashEmptyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        membership = _membership(request.data.get('workspace'), request.user)
        wid = membership.workspace_id
        gone = 0
        for kind in ('task', 'project', 'wiki'):
            qs = _trashed(kind, wid)
            if membership.role not in ARRANGERS:
                qs = qs.filter(trashed_by=request.user)
            count = qs.count()
            if count:
                qs.delete()
                gone += count
        return Response({
            'data': {'deleted': gone},
            'message': f'Deleted {_plural(gone, "item")} for good.' if gone else 'There was nothing you can delete.',
        })
