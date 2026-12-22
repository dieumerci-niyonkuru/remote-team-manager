"""Moving projects, tasks and wiki pages to the Trash, and the rules for
getting them back.

Deleting one of them only hides it: `trashed_at` is set and the model's
default manager (`objects`) stops returning it, everywhere at once. A task
whose project is in the Trash is hidden with it. `everything` still sees
them. After TRASH_DAYS days they're deleted for good by purge_expired, which
runs whenever someone opens the Trash and from `manage.py purge_trash`.
"""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

TRASH_DAYS = 30
ARRANGERS = ('owner', 'manager')  # shown as Owner and Admin


def move_to_trash(obj, user):
    """Hide obj (a Project, Task or WikiArticle) and remember who did it."""
    obj.trashed_at = timezone.now()
    obj.trashed_by = user
    obj.save(update_fields=['trashed_at', 'trashed_by'])


def trash_article(article, user):
    """A wiki page goes to the Trash on its own. The pages inside it move up
    one level, so nobody loses a page they didn't mean to delete."""
    from apps.wiki.models import WikiArticle
    with transaction.atomic():
        WikiArticle.objects.filter(parent=article).update(parent_id=article.parent_id)
        move_to_trash(article, user)


def can_manage(membership, obj):
    """The person who deleted something, or an owner or admin, can restore it
    or delete it for good."""
    if membership.role in ARRANGERS:
        return True
    return obj.trashed_by_id is not None and obj.trashed_by_id == membership.user_id


def expiry_cutoff():
    return timezone.now() - timedelta(days=TRASH_DAYS)


def purge_expired(workspace_id=None):
    """Delete for good what has been in the Trash for more than TRASH_DAYS
    days, in one workspace or in all of them. Returns how many went."""
    from apps.projects.models import Project, Task
    from apps.wiki.models import WikiArticle
    limit = expiry_cutoff()
    groups = [
        Task.everything.filter(trashed_at__lt=limit),
        Project.everything.filter(trashed_at__lt=limit),
        WikiArticle.everything.filter(trashed_at__lt=limit),
    ]
    if workspace_id is not None:
        groups = [
            groups[0].filter(project__workspace_id=workspace_id),
            groups[1].filter(workspace_id=workspace_id),
            groups[2].filter(workspace_id=workspace_id),
        ]
    gone = 0
    for qs in groups:
        count = qs.count()
        if count:
            qs.delete()
            gone += count
    return gone
