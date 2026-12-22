from django.db.models.signals import post_save, post_delete, pre_save
from django.dispatch import receiver
from .models import Task, Project, Comment
import logging

logger = logging.getLogger(__name__)


def _broadcast(workspace_id, payload):
    """Broadcast task event via channel layer — silently skipped if unavailable."""
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        channel_layer = get_channel_layer()
        if channel_layer is None:
            return
        async_to_sync(channel_layer.group_send)(
            f'tasks_{workspace_id}',
            {'type': 'task_update', **payload}
        )
    except Exception as e:
        logger.debug('Task broadcast skipped: %s', e)


@receiver(pre_save, sender=Task)
def _stash_old_task_status(sender, instance, **kwargs):
    if instance.pk:
        instance._old_status = Task.objects.filter(pk=instance.pk).values_list('status', flat=True).first()
    else:
        instance._old_status = None


@receiver(post_save, sender=Task)
def broadcast_task_update(sender, instance, created, **kwargs):
    try:
        workspace_id = instance.project.workspace_id
        if instance.trashed_at:  # moved to the Trash: gone, as far as boards know
            _broadcast(workspace_id, {'action': 'deleted', 'task_id': instance.id})
            return
        from .serializers import TaskSerializer
        _broadcast(workspace_id, {
            'action': 'created' if created else 'updated',
            'task': TaskSerializer(instance).data,
        })
    except Exception as e:
        logger.debug('broadcast_task_update error: %s', e)

    try:
        from apps.automation.engine import fire_trigger
        workspace = instance.project.workspace
        context = {'actor': instance.assignee or instance.created_by, 'project': instance.project}
        if created:
            context['description'] = f'Task "{instance.title}" was created in {instance.project.name}.'
            fire_trigger('task_created', workspace, **context)
        else:
            old_status = getattr(instance, '_old_status', None)
            if old_status is not None and old_status != instance.status:
                context['description'] = f'Task "{instance.title}" moved from {old_status} to {instance.status}.'
                fire_trigger('status_changed', workspace, **context)
                if instance.status == 'done':
                    fire_trigger('task_completed', workspace, **context)
    except Exception as e:
        logger.debug('automation fire_trigger error (Task): %s', e)


@receiver(post_save, sender=Project)
def fire_project_created(sender, instance, created, **kwargs):
    if not created:
        return
    try:
        from apps.automation.engine import fire_trigger
        fire_trigger('project_created', instance.workspace, actor=instance.created_by, project=instance,
                     description=f'Project "{instance.name}" was created.')
    except Exception as e:
        logger.debug('automation fire_trigger error (Project): %s', e)


@receiver(post_save, sender=Comment)
def fire_comment_added(sender, instance, created, **kwargs):
    if not created:
        return
    try:
        from apps.automation.engine import fire_trigger
        task = instance.task
        fire_trigger('comment_added', task.project.workspace, actor=instance.user, project=task.project,
                     description=f'{instance.user.get_full_name() or instance.user.username} commented on "{task.title}".')
    except Exception as e:
        logger.debug('automation fire_trigger error (Comment): %s', e)


@receiver(post_delete, sender=Task)
def broadcast_task_delete(sender, instance, **kwargs):
    try:
        workspace_id = instance.project.workspace_id
        _broadcast(workspace_id, {
            'action': 'deleted',
            'task_id': instance.id,
        })
    except Exception as e:
        logger.debug('broadcast_task_delete error: %s', e)
