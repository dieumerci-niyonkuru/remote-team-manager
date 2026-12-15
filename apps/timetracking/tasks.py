from celery import shared_task

from .reminders import run_all


@shared_task
def send_time_reminders():
    """Every few minutes (Celery beat): timer and goal reminders for everyone
    who uses the time tracker."""
    return run_all()
