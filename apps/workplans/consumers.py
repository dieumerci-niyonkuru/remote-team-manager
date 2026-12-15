import json

from apps.projects.consumers import TaskConsumer


class WorkPlanConsumer(TaskConsumer):
    """Pushes work plan changes to everyone in the workspace who has the page open."""
    group_prefix = 'work_plans'

    async def work_plan_update(self, event):
        await self.send(text_data=json.dumps(event))
