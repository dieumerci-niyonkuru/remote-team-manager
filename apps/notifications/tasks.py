"""
Celery async tasks for the notifications app.
Handles: email invitations, notification delivery, workspace digests.
"""
from celery import shared_task
import logging

logger = logging.getLogger(__name__)


def send_invite_email(invite_id, join_url):
    """Send an email invitation to the invited address, synchronously.

    Not a Celery task: no worker process consumes the 'celery' queue in
    dev or production here, so .delay() used to silently enqueue this and
    never deliver it. Called directly from the request instead.
    """
    try:
        from .models import Invite
        invite = Invite.objects.select_related('workspace', 'invited_by').get(id=invite_id)

        if not invite.email:
            logger.info(f"Invite {invite_id} has no email — skipping email send.")
            return {'status': 'skipped', 'reason': 'no email'}

        from django.core.mail import send_mail
        from django.conf import settings

        from django.utils.html import escape
        from .invites import ROLE_LABEL, ROLE_ABOUT

        inviter_name = (
            invite.invited_by.get_full_name() or invite.invited_by.username
        )
        workspace_name = invite.workspace.name
        expires_at = invite.expires_at.strftime('%d %B %Y')
        role = ROLE_LABEL.get(invite.role, 'Member')
        about = ROLE_ABOUT.get(invite.role, '')
        note = (invite.note or '').strip()

        subject = f"{inviter_name} invited you to {workspace_name} on RemoTeam"
        message = (
            f"Hi,\n\n"
            f"{inviter_name} invited you to join {workspace_name} on RemoTeam as {role} ({about}).\n\n"
            + (f'"{note}"\n\n' if note else '')
            + f"Open this link to set up your profile and join:\n{join_url}\n\n"
            f"The invitation works until {expires_at}. If you weren't expecting it, you can ignore this email.\n\n"
            f"RemoTeam"
        )
        note_html = (
            f'<p style="margin:0 0 20px;padding:12px 14px;border-left:3px solid #1976D2;background:#E3F2FD;'
            f'color:#0D47A1;border-radius:6px">{escape(note)}</p>' if note else ''
        )
        html_message = f"""
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff;color:#1a2433;border:1px solid #dbe6f3;border-radius:16px">
          <p style="font-size:13px;font-weight:700;color:#1976D2;margin:0 0 8px">RemoTeam</p>
          <h1 style="font-size:22px;margin:0 0 12px;color:#0D47A1">You're invited to {escape(workspace_name)}</h1>
          <p style="margin:0 0 20px;color:#4a5a70;line-height:1.6">
            <strong style="color:#1a2433">{escape(inviter_name)}</strong> invited you to join as
            <strong style="color:#1a2433">{escape(role)}</strong>, so you {escape(about)}.
          </p>
          {note_html}
          <a href="{escape(join_url)}" style="display:inline-block;padding:13px 26px;border-radius:10px;background:#1976D2;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">
            Set up your profile and join
          </a>
          <p style="color:#7a889c;font-size:12px;margin:24px 0 0;line-height:1.6">
            The invitation works until {expires_at}. If you weren't expecting it, you can ignore this email.
          </p>
        </div>
        """

        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL if hasattr(settings, 'DEFAULT_FROM_EMAIL') else 'noreply@remoteteam.app',
            recipient_list=[invite.email],
            html_message=html_message,
            fail_silently=False,
        )
        logger.info(f"Invitation email sent to {invite.email} for workspace {workspace_name}")
        return {'status': 'sent', 'to': invite.email}

    except Exception as exc:
        logger.error(f"send_invite_email failed for invite {invite_id}: {exc}")
        return {'status': 'error', 'error': str(exc)}


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def send_notification_email(self, recipient_id, subject, body):
    """Send a one-off notification email to a user."""
    try:
        from apps.accounts.models import User
        user = User.objects.get(id=recipient_id)

        if not user.email:
            return {'status': 'skipped', 'reason': 'no email'}

        from django.core.mail import send_mail
        from django.conf import settings

        send_mail(
            subject=subject,
            message=body,
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@remoteteam.app'),
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info(f"Notification email sent to {user.email}")
        return {'status': 'sent', 'to': user.email}

    except Exception as exc:
        logger.error(f"send_notification_email failed for user {recipient_id}: {exc}")
        raise self.retry(exc=exc)


@shared_task
def create_notification(recipient_id, verb, description='', category='system',
                        priority='normal', actor_id=None, deep_link=''):
    """Create a Notification object and push it via WebSocket, off the request thread."""
    try:
        from .models import create_and_push_notification
        from apps.accounts.models import User

        recipient = User.objects.get(id=recipient_id)
        actor = User.objects.get(id=actor_id) if actor_id else None

        notif = create_and_push_notification(
            recipient=recipient, actor=actor, verb=verb, description=description,
            category=category, priority=priority, deep_link=deep_link,
        )
        if notif is None:  # they turned this kind off
            return {'status': 'skipped'}
        logger.info(f"Notification created for user {recipient_id}: {verb}")
        return {'status': 'ok', 'id': notif.id}

    except Exception as exc:
        logger.error(f"create_notification failed: {exc}")
        return {'status': 'error', 'error': str(exc)}


@shared_task
def send_daily_digest():
    """Send a daily digest email to all active users with their task summary."""
    try:
        from apps.accounts.models import User
        from apps.projects.models import Task
        from django.core.mail import send_mail
        from django.conf import settings
        from django.utils import timezone
        from datetime import timedelta

        yesterday = timezone.now() - timedelta(days=1)
        active_users = User.objects.filter(is_active=True).exclude(email='')

        sent = 0
        for user in active_users:
            overdue = Task.objects.filter(
                assignee=user,
                due_date__lt=timezone.now(),
                status__in=['todo', 'in_progress'],
            ).count()
            due_today = Task.objects.filter(
                assignee=user,
                due_date__date=timezone.now().date(),
            ).count()

            if overdue == 0 and due_today == 0:
                continue  # Don't spam with empty digests

            subject = f"📋 Your daily workspace summary"
            body = (
                f"Hi {user.get_full_name() or user.username},\n\n"
                f"Here's your daily task summary:\n"
                f"  • {overdue} overdue task(s)\n"
                f"  • {due_today} task(s) due today\n\n"
                f"Log in to stay on top: https://remoteteam.app/dashboard\n\n"
                f"Best,\nThe RemoteTeam Bot"
            )
            send_mail(subject, body,
                      getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@remoteteam.app'),
                      [user.email], fail_silently=True)
            sent += 1

        logger.info(f"Daily digest sent to {sent} users")
        return {'status': 'ok', 'sent': sent}

    except Exception as exc:
        logger.error(f"send_daily_digest failed: {exc}")
        return {'status': 'error', 'error': str(exc)}
