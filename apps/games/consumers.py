import json

from apps.projects.consumers import TaskConsumer


class GameConsumer(TaskConsumer):
    """Tells everyone with the Game Room open that a score came in or the
    room was turned on or off, so leaderboards update live."""
    group_prefix = 'games'

    async def games_update(self, event):
        await self.send(text_data=json.dumps(event))
