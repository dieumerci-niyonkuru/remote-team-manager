import re

from django.conf import settings
from django.db import models

CHECKBOX = re.compile(r'^\s*[-*]\s+\[( |x|X)\]\s+', re.MULTILINE)


class Note(models.Model):
    """A note in someone's notepad. Private to its owner unless shared, in
    which case everyone in the workspace can read it (only the owner edits).
    Content is Markdown: headings, lists, "- [ ]" checklists, links."""
    workspace = models.ForeignKey('workspaces.Workspace', on_delete=models.CASCADE, related_name='notes')
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200, blank=True)
    content = models.TextField(blank=True)
    tags = models.JSONField(default=list, blank=True)
    is_pinned = models.BooleanField(default=False)
    is_shared = models.BooleanField(default=False)
    # In the trash since; emptied after TRASH_DAYS.
    trashed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-updated_at']
        indexes = [models.Index(fields=['workspace', 'owner', 'updated_at'], name='note_ws_owner_updated_idx')]

    def checklist(self):
        """(done, total) checklist items in the note."""
        marks = CHECKBOX.findall(self.content or '')
        return sum(1 for m in marks if m.lower() == 'x'), len(marks)

    def __str__(self):
        return self.title or 'Untitled note'
