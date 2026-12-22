from django.db import migrations, models


def split_old_statuses(apps, schema_editor):
    """Away becomes its own setting. 'Busy' and 'do not disturb' are no
    longer offered and become plain online (pausing notifications replaces
    them)."""
    Presence = apps.get_model('presence', 'Presence')
    Presence.objects.filter(status='away').update(away=True, status='online')
    Presence.objects.filter(status__in=('busy', 'dnd')).update(status='online')


class Migration(migrations.Migration):

    dependencies = [
        ('presence', '0002_presence_availability'),
    ]

    operations = [
        migrations.AddField(
            model_name='presence',
            name='away',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='presence',
            name='status_icon',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
        migrations.AddField(
            model_name='presence',
            name='status_expires_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='presence',
            name='notifications_paused_until',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(split_old_statuses, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='presence',
            name='status',
            field=models.CharField(choices=[('online', 'Online'), ('offline', 'Offline')], default='offline', max_length=20),
        ),
    ]
