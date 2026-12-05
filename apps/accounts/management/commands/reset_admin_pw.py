from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

class Command(BaseCommand):
    help = 'Reset superadmin passwords'

    def handle(self, *args, **options):
        User = get_user_model()
        pw = 'Admin@1234'
        for u in User.objects.filter(is_superuser=True):
            u.set_password(pw)
            u.save()
            self.stdout.write(f'Reset: {u.username} ({u.email})')
        self.stdout.write(self.style.SUCCESS(f'New password for all admins: {pw}'))
