from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.workspaces.permissions import IsWorkspaceMember, IsWorkspaceAdmin, IsWorkspaceDeveloperOrAdmin
from . import notify
from .models import Project, Task, Subtask, Comment, Suggestion, Reaction
from .serializers import ProjectSerializer, TaskSerializer, SubtaskSerializer, CommentSerializer, SuggestionSerializer, ReactionSerializer
from apps.timetracking.models import TimeLog
from apps.timetracking.serializers import TimeLogSerializer
from apps.trash.service import move_to_trash

PROJECT_TRASHED = 'Moved to the Trash with its tasks. It can be restored from there for 30 days.'
TASK_TRASHED = 'Moved to the Trash. It can be restored from there for 30 days.'


def broadcast_task(task, action):
    """Tell open task boards in the workspace that a task changed."""
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        async_to_sync(get_channel_layer().group_send)(
            f'tasks_{task.project.workspace_id}',
            {'type': 'task_update', 'action': action, 'task': TaskSerializer(task).data},
        )
    except Exception:
        pass


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), IsWorkspaceAdmin()]
        if self.action in ['create', 'update', 'partial_update']:
            # Only workspace owners / managers may create or modify projects.
            # Developers can create tasks within projects, but not the projects themselves.
            return [permissions.IsAuthenticated(), IsWorkspaceAdmin()]
        return [permissions.IsAuthenticated(), IsWorkspaceMember()]

    queryset = Project.objects.none()

    def get_queryset(self):
        user = self.request.user
        # The tasks come along (with who they're assigned to) for the counts
        # and faces on each project card.
        qs = Project.objects.filter(workspace__members=user).prefetch_related(
            Prefetch('tasks', queryset=Task.objects.select_related('assignee')))
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs.distinct()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response({
            'data': serializer.data,
            'message': 'Project created successfully.'
        }, status=status.HTTP_201_CREATED)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'data': serializer.data,
            'message': 'Projects retrieved successfully.'
        })

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({
            'data': serializer.data,
            'message': 'Project retrieved successfully.'
        })

    def destroy(self, request, *args, **kwargs):
        project = self.get_object()
        move_to_trash(project, request.user)
        return Response({'data': None, 'message': PROJECT_TRASHED}, status=status.HTTP_200_OK)

    def perform_create(self, serializer):
        project = serializer.save(created_by=self.request.user)
        try:
            from apps.workspaces.models import ActivityFeed
            ActivityFeed.objects.create(
                workspace=project.workspace,
                actor=self.request.user,
                action='created',
                object_type='project',
                object_id=project.id,
                object_name=project.name
            )
        except Exception:
            pass

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    
    def get_permissions(self):
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), IsWorkspaceAdmin()]
        if self.action in ['create', 'update', 'partial_update']:
            return [permissions.IsAuthenticated(), IsWorkspaceDeveloperOrAdmin()]
        if getattr(self, 'action', None) in ['subtasks', 'add_subtask', 'timelogs'] and self.request.method == 'POST':
            return [permissions.IsAuthenticated(), IsWorkspaceDeveloperOrAdmin()]
        return [permissions.IsAuthenticated(), IsWorkspaceMember()]
    queryset = Task.objects.none()

    def get_queryset(self):
        qs = Task.objects.filter(project__workspace__members=self.request.user)\
            .select_related('project', 'assignee', 'created_by')\
            .prefetch_related('subtasks', 'comments', 'reactions', 'activities', 'files')
        
        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project_id=project_id)
        
        workspace_id = self.request.query_params.get('workspace')
        if workspace_id:
            qs = qs.filter(project__workspace_id=workspace_id)

        # Filters
        status = self.request.query_params.get('status')
        if status:
            qs = qs.filter(status=status)
        
        priority = self.request.query_params.get('priority')
        if priority:
            qs = qs.filter(priority=priority)
            
        assignee = self.request.query_params.get('assignee')
        if assignee:
            qs = qs.filter(assignee_id=assignee)

        due_date = self.request.query_params.get('due_date')
        if due_date:
            qs = qs.filter(due_date__date=due_date)

        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response({
            'data': serializer.data,
            'message': 'Task created successfully.'
        }, status=status.HTTP_201_CREATED)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'data': serializer.data,
            'message': 'Tasks retrieved successfully.'
        })

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({
            'data': serializer.data,
            'message': 'Task retrieved successfully.'
        })

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        move_to_trash(instance, request.user)  # boards hear about it from the post_save signal
        return Response({'data': None, 'message': TASK_TRASHED}, status=status.HTTP_200_OK)

    def perform_create(self, serializer):
        task = serializer.save(created_by=self.request.user)
        self._log_activity(task, 'created')
        self._broadcast(task, 'created')
        notify.task_created(task, self.request.user)
        if task.assignee_id:
            notify.task_assigned(task, self.request.user, team=False)

    def perform_update(self, serializer):
        old_assignee_id = serializer.instance.assignee_id
        old_status = serializer.instance.status
        task = serializer.save()
        self._log_activity(task, 'updated')
        self._broadcast(task, 'updated')
        if task.assignee_id and task.assignee_id != old_assignee_id:
            notify.task_assigned(task, self.request.user)
        if task.status == 'done' and old_status != 'done':
            notify.task_finished(task, self.request.user)

    def _log_activity(self, task, action):
        try:
            from apps.workspaces.models import ActivityFeed
            ActivityFeed.objects.create(
                workspace=task.project.workspace,
                actor=self.request.user,
                action=action,
                object_type='task',
                object_id=task.id,
                object_name=task.title
            )
        except Exception: pass

    def _broadcast(self, task, action):
        broadcast_task(task, action)

    @action(detail=True, methods=['get', 'post'])
    def subtasks(self, request, pk=None):
        task = self.get_object()
        if request.method == 'GET':
            serializer = SubtaskSerializer(task.subtasks.all(), many=True)
            return Response({'data': serializer.data})
        
        serializer = SubtaskSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(task=task)
            return Response({'data': serializer.data, 'message': 'Subtask added successfully.'}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def add_subtask(self, request, pk=None):
        return self.subtasks(request, pk)

    @action(detail=True, methods=['get', 'post'])
    def timelogs(self, request, pk=None):
        task = self.get_object()
        if request.method == 'GET':
            qs = task.time_logs.all()
            member = task.project.workspace.workspacemember_set.filter(user=request.user).first()
            if member and member.role not in ['owner', 'manager']:
                qs = qs.filter(user=request.user)
            serializer = TimeLogSerializer(qs, many=True)
            return Response({'data': serializer.data})
        
        serializer = TimeLogSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(task=task, user=request.user)
            return Response({'data': serializer.data, 'message': 'Time logged successfully.'}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class SubtaskViewSet(viewsets.ModelViewSet):
    serializer_class = SubtaskSerializer
    
    def get_permissions(self):
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), IsWorkspaceAdmin()]
        if self.action in ['create', 'update', 'partial_update']:
            return [permissions.IsAuthenticated(), IsWorkspaceDeveloperOrAdmin()]
        return [permissions.IsAuthenticated(), IsWorkspaceMember()]
    queryset = Subtask.objects.none()

    def get_queryset(self):
        return Subtask.objects.filter(task__project__workspace__members=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'data': serializer.data}, status=status.HTTP_201_CREATED)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'data': serializer.data})

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({'data': serializer.data})

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        # Ensure task progress is updated if needed
        instance.task.refresh_from_db() 
        return Response({'data': serializer.data})

def _task_for_request(request):
    """Resolve & authorize the `task` id in the request body against the user's workspaces."""
    task_id = request.data.get('task')
    if not task_id:
        return None
    return get_object_or_404(Task, id=task_id, project__workspace__members=request.user)

class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Comment.objects.none()

    def get_queryset(self):
        qs = Comment.objects.filter(task__project__workspace__members=self.request.user)
        task_id = self.request.query_params.get('task')
        if task_id:
            qs = qs.filter(task_id=task_id)
        return qs

    def perform_create(self, serializer):
        task = _task_for_request(self.request)
        comment = serializer.save(user=self.request.user, task=task)
        if task is not None:
            notify.task_commented(task, comment, self.request.user)

class SuggestionViewSet(viewsets.ModelViewSet):
    serializer_class = SuggestionSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Suggestion.objects.none()

    def get_queryset(self):
        qs = Suggestion.objects.filter(task__project__workspace__members=self.request.user)
        task_id = self.request.query_params.get('task')
        if task_id:
            qs = qs.filter(task_id=task_id)
        return qs

    def perform_create(self, serializer):
        task = _task_for_request(self.request)
        serializer.save(user=self.request.user, task=task)

class ReactionViewSet(viewsets.ModelViewSet):
    serializer_class = ReactionSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Reaction.objects.none()

    def get_queryset(self):
        qs = Reaction.objects.filter(task__project__workspace__members=self.request.user)
        task_id = self.request.query_params.get('task')
        if task_id:
            qs = qs.filter(task_id=task_id)
        return qs

    def perform_create(self, serializer):
        task = _task_for_request(self.request)
        serializer.save(user=self.request.user, task=task)
