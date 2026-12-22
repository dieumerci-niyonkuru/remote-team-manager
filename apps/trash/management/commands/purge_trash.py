"""python manage.py purge_trash

Deletes for good everything that has been in a Trash for more than 30 days:
projects, tasks and wiki pages, and notes in the notes trash. The Trash page
also does this when it's opened; run this daily (cron or a scheduler) so it
happens even when nobody opens it."""
from django.core.management.base import BaseCommand

from apps.trash.service import expiry_cutoff, purge_expired


class Command(BaseCommand):
    help = 'Delete for good what has been in the Trash for more than 30 days.'

    def handle(self, *args, **options):
        from apps.notes.models import Note
        gone = purge_expired()
        notes = Note.objects.filter(trashed_at__lt=expiry_cutoff())
        note_count = notes.count()
        if note_count:
            notes.delete()
        self.stdout.write(f'Deleted for good: {gone} projects, tasks and wiki pages; {note_count} notes.')
