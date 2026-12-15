"""Notifications about tasks: who gets told, and where the link opens.

Sent from the views (not model signals) because only the view knows who
made the change, and nobody should be notified about their own action.
"""
import logging

from apps.integrations.delivery import notify_workspace

logger = logging.getLogger(__name__)


def _who(user):
    return user.full_name if user else 'Someone'


def task_link(task):
    return f'/tasks?task={task.id}&ws={task.project.workspace_id}'


def _quote(text, limit=60):
    text = (text or '').strip()
    return f'"{text[:limit]}…"' if len(text) > limit else f'"{text}"'


def _send(recipient, actor, verb, description, task, category='task', priority='normal'):
    if recipient is None or actor is None or recipient.id == actor.id:
        return
    try:
        from apps.notifications.models import create_and_push_notification
        create_and_push_notification(
            recipient=recipient, actor=actor, verb=verb, description=description,
            category=category, priority=priority, deep_link=task_link(task),
        )
    except Exception:
        logger.exception('Could not send task notification')


def _details(task):
    parts = [task.project.name]
    if task.due_date:
        parts.append(f'due {task.due_date:%b} {task.due_date.day}')
    return ' · '.join(parts)


def task_created(task, actor):
    """Team channel (Slack, webhook, email) hears about new tasks."""
    extra = f' · for {_who(task.assignee)}' if task.assignee_id else ''
    notify_workspace(task.project.workspace_id, 'task_created', f'New task: {task.title}',
                     f'{_who(actor)} created {_quote(task.title)} in {_details(task)}{extra}',
                     link=f'/tasks?task={task.id}', data={'task_id': task.id, 'project': task.project.name})


def task_assigned(task, actor, team=True):
    priority = 'high' if task.priority in ('high', 'urgent') else 'normal'
    _send(task.assignee, actor, f'assigned you {_quote(task.title)}', _details(task), task, priority=priority)
    if team:
        notify_workspace(task.project.workspace_id, 'task_assigned', f'{_who(task.assignee)} is on {_quote(task.title)}',
                         f'{_who(actor)} gave {_quote(task.title)} to {_who(task.assignee)} · {_details(task)}',
                         link=f'/tasks?task={task.id}', data={'task_id': task.id, 'assignee': _who(task.assignee)})


def task_finished(task, actor):
    # The person who created the task likes to know it's done.
    _send(task.created_by, actor, f'finished {_quote(task.title)}', task.project.name, task)
    notify_workspace(task.project.workspace_id, 'task_done', f'Done: {task.title}',
                     f'{_who(actor)} finished {_quote(task.title)} in {task.project.name}',
                     link=f'/tasks?task={task.id}', data={'task_id': task.id})


def task_commented(task, comment, actor):
    seen = set()
    for person in (task.assignee, task.created_by):
        if person is None or person.id in seen:
            continue
        seen.add(person.id)
        _send(person, actor, f'commented on {_quote(task.title)}', _quote(comment.content, 120), task,
              category='comment')
