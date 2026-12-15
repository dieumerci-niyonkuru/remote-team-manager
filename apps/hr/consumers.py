import json

from apps.projects.consumers import TaskConsumer


class TimeOffConsumer(TaskConsumer):
    """Tells everyone in the workspace who has the Time Off page open that a
    request changed, so the page can reload it."""
    group_prefix = 'time_off'

    async def time_off_update(self, event):
        await self.send(text_data=json.dumps(event))
