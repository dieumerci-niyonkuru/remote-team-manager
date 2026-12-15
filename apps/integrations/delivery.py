"""Send a team event to the workspace's connected apps (Slack, webhook, email).

Called from the places where things happen (tasks, time off, invites).
Sending happens on a background thread so the person's request isn't
slowed down by someone else's server; each app remembers when it was last
used and the last problem, which the Connected Apps page shows.
"""
import logging
import threading

from django.conf import settings
from django.db import close_old_connections
from django.utils import timezone

from .providers import EVENT_TYPES, IntegrationError, send

logger = logging.getLogger(__name__)


def _deliver(integration_ids, event, title, text, link, data):
    from .models import Integration
    try:
        for integration in Integration.objects.select_related('workspace').filter(id__in=integration_ids):
            try:
                send(integration, event, title, text, link=link, data=data)
                Integration.objects.filter(id=integration.id).update(last_used_at=timezone.now(), last_error='')
            except IntegrationError as exc:
                Integration.objects.filter(id=integration.id).update(last_error=str(exc)[:300])
            except Exception:
                logger.exception('Delivering %s to integration %s failed', event, integration.id)
                Integration.objects.filter(id=integration.id).update(last_error='Something went wrong sending the last update.')
    finally:
        close_old_connections()


def notify_workspace(workspace_id, event, title, text, link='', data=None):
    try:
        from .models import Integration
        targets = [
            i.id for i in Integration.objects.filter(workspace_id=workspace_id, is_active=True, type__in=EVENT_TYPES)
            if event in (i.config or {}).get('events', [])
        ]
        if not targets:
            return
        if getattr(settings, 'INTEGRATIONS_SEND_INLINE', False):
            _deliver(targets, event, title, text, link, data)
        else:
            threading.Thread(target=_deliver, args=(targets, event, title, text, link, data), daemon=True).start()
    except Exception:
        # Connected apps must never break the action that triggered them.
        logger.exception('Could not queue %s for connected apps', event)
