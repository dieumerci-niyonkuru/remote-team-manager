import datetime

import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models

import apps.timetracking.models


def fill_workspace_and_project(apps, schema_editor):
    """Older entries only knew their task; record its project and workspace."""
    TimeLog = apps.get_model('timetracking', 'TimeLog')
    for log in TimeLog.objects.filter(task__isnull=False).select_related('task__project'):
        log.project_id = log.task.project_id
        log.workspace_id = log.task.project.workspace_id
        log.save(update_fields=['project', 'workspace'])


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('workspaces', '0001_initial'),
        ('projects', '0001_initial'),
        ('timetracking', '0001_initial'),
    ]

    operations = [
        migrations.AlterModelOptions(
            name='timelog',
            options={'ordering': ['-start_time', '-id']},
        ),
        migrations.AlterField(
            model_name='timelog',
            name='task',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                                    related_name='time_logs', to='projects.task'),
        ),
        migrations.AlterField(
            model_name='timelog',
            name='user',
            field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='time_logs',
                                    to=settings.AUTH_USER_MODEL),
        ),
        migrations.AddField(
            model_name='timelog',
            name='workspace',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE,
                                    related_name='time_logs', to='workspaces.workspace'),
        ),
        migrations.AddField(
            model_name='timelog',
            name='project',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                                    related_name='time_logs', to='projects.project'),
        ),
        migrations.AddField(
            model_name='timelog',
            name='category',
            field=models.CharField(blank=True, max_length=40),
        ),
        migrations.AddField(
            model_name='timelog',
            name='billable',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='timelog',
            name='source',
            field=models.CharField(choices=[('timer', 'Timer'), ('manual', 'Added by hand')], default='timer',
                                   max_length=10),
        ),
        migrations.AddField(
            model_name='timelog',
            name='long_alert_sent',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='timelog',
            name='created_at',
            field=models.DateTimeField(auto_now_add=True, default=django.utils.timezone.now),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='timelog',
            name='updated_at',
            field=models.DateTimeField(auto_now=True),
        ),
        migrations.AddIndex(
            model_name='timelog',
            index=models.Index(fields=['workspace', 'user', 'start_time'], name='time_ws_user_start_idx'),
        ),
        migrations.AddIndex(
            model_name='timelog',
            index=models.Index(fields=['user', 'is_running'], name='time_user_running_idx'),
        ),
        migrations.RunPython(fill_workspace_and_project, migrations.RunPython.noop),
        migrations.CreateModel(
            name='TimeSettings',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('daily_goal_minutes', models.PositiveIntegerField(default=480)),
                ('weekly_goal_minutes', models.PositiveIntegerField(default=2400)),
                ('work_days', models.JSONField(default=apps.timetracking.models.default_work_days)),
                ('work_start', models.TimeField(default=datetime.time(9, 0))),
                ('work_end', models.TimeField(default=datetime.time(17, 0))),
                ('timezone', models.CharField(default='UTC', max_length=64)),
                ('categories', models.JSONField(default=apps.timetracking.models.default_categories)),
                ('default_billable', models.BooleanField(default=False)),
                ('share_status', models.BooleanField(default=True)),
                ('remind_to_start', models.BooleanField(default=False)),
                ('remind_long_timer', models.BooleanField(default=True)),
                ('long_timer_minutes', models.PositiveIntegerField(default=240)),
                ('remind_after_hours', models.BooleanField(default=True)),
                ('notify_goal_reached', models.BooleanField(default=True)),
                ('last_start_reminder', models.DateField(blank=True, null=True)),
                ('last_after_hours_reminder', models.DateField(blank=True, null=True)),
                ('last_goal_notice', models.DateField(blank=True, null=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='time_settings',
                                           to=settings.AUTH_USER_MODEL)),
                ('workspace', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,
                                                related_name='time_settings', to='workspaces.workspace')),
            ],
            options={
                'unique_together': {('workspace', 'user')},
            },
        ),
    ]
