from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0004_user_headline_user_location_user_timezone'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='work_start',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='user',
            name='work_end',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='user',
            name='work_days',
            field=models.CharField(blank=True, default='12345', max_length=7),
        ),
        migrations.AddField(
            model_name='user',
            name='pause_outside_hours',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='user',
            name='notify_off',
            field=models.JSONField(blank=True, default=list),
        ),
    ]
