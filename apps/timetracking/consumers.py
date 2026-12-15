import json

from apps.projects.consumers import TaskConsumer


class TimeConsumer(TaskConsumer):
    """Tells everyone in the workspace with the Time Tracker open that someone
    started, stopped or changed their time, so the page can reload it."""
    group_prefix = 'time'

    async def time_update(self, event):
        await self.send(text_data=json.dumps(event))
