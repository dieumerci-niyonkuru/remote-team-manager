"""Executes AutomationRule actions when their trigger fires.

Call fire_trigger(...) synchronously from wherever the triggering event
actually happens (a signal handler, a view). There is no Celery worker
running in production to drain a queued job — see notifications/tasks.py —
so this runs inline rather than being dispatched, the same fix already
applied to invite emails.

Rules are created via a simple trigger/action picker (src/pages/Automations.jsx)
that never collects an action's specific target (which member to assign,
which status to set, which channel to post to) — only a free-text name/
description stashed in action_data. assign_member and change_status have no
safe default target, so they are intentionally not executed; everything
else degrades to a sensible default (workspace owners/managers for
notifications, the workspace's default room for chat messages).
"""
import logging

logger = logging.getLogger(__name__)


def fire_trigger(trigger, workspace, **context):
    from .models import AutomationRule

    rules = AutomationRule.objects.filter(workspace=workspace, trigger=trigger, is_active=True)
    for rule in rules:
        try:
            _execute_action(rule, workspace, context)
        except Exception:
            logger.exception('Automation rule %s failed to execute action %s', rule.id, rule.action)


def _managers_and_owners(workspace, exclude_user=None):
    from apps.workspaces.models import WorkspaceMember

    qs = WorkspaceMember.objects.filter(workspace=workspace, role__in=('owner', 'manager')).select_related('user')
    if exclude_user is not None:
        qs = qs.exclude(user=exclude_user)
    return [m.user for m in qs]


def _execute_action(rule, workspace, context):
    action = rule.action
    if action == 'send_notification':
        _send_notification(rule, workspace, context)
    elif action == 'send_email':
        _send_email(rule, workspace, context)
    elif action == 'send_message':
        _send_message(rule, workspace, context)
    elif action == 'create_task':
        _create_task(rule, workspace, context)
    else:
        logger.debug('Automation rule %s: action %s has no configured target, skipping', rule.id, action)


def _verb_and_description(rule, context):
    name = (rule.action_data or {}).get('name') or 'Automation triggered'
    description = (rule.action_data or {}).get('description') or context.get('description', '')
    return name, description


def _send_notification(rule, workspace, context):
    from apps.notifications.models import create_and_push_notification

    actor = context.get('actor')
    recipients = context.get('recipients') or _managers_and_owners(workspace, exclude_user=actor)
    verb, description = _verb_and_description(rule, context)
    for recipient in recipients:
        create_and_push_notification(
            recipient=recipient, actor=actor, verb=verb, description=description,
            category='system',
        )


def _send_email(rule, workspace, context):
    from django.core.mail import send_mail
    from django.conf import settings

    actor = context.get('actor')
    recipients = context.get('recipients') or _managers_and_owners(workspace, exclude_user=actor)
    verb, description = _verb_and_description(rule, context)
    emails = [r.email for r in recipients if r.email]
    if not emails:
        return
    send_mail(
        subject=verb,
        message=description or verb,
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@remoteteam.app'),
        recipient_list=emails,
        fail_silently=True,
    )


def _send_message(rule, workspace, context):
    from apps.chat.models import ChatRoom, Message

    actor = context.get('actor')
    if actor is None:
        logger.debug('Automation rule %s: send_message needs an actor as sender, skipping', rule.id)
        return
    room, _ = ChatRoom.objects.get_or_create(workspace=workspace, room_type='workspace', defaults={'name': 'General'})
    _, description = _verb_and_description(rule, context)
    Message.objects.create(room=room, sender=actor, content=description or 'Automation triggered.')


def _create_task(rule, workspace, context):
    from apps.projects.models import Task

    project = context.get('project')
    actor = context.get('actor')
    if project is None or actor is None:
        logger.debug('Automation rule %s: create_task needs a project and actor, skipping', rule.id)
        return
    name, description = _verb_and_description(rule, context)
    Task.objects.create(project=project, title=name, description=description, created_by=actor)
