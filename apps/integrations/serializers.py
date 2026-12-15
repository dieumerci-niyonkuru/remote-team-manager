from urllib.parse import urlparse

from rest_framework import serializers

from .models import Integration
from .providers import EVENTS, SECRET_FIELDS


def _mask(value):
    value = str(value or '')
    return f'••••{value[-4:]}' if len(value) > 8 else ('••••' if value else '')


class IntegrationSerializer(serializers.ModelSerializer):
    """Secrets (tokens, webhook URLs, signing secrets) never leave the server:
    the browser gets a masked hint instead. Only admins see settings at all."""
    name = serializers.CharField(source='get_type_display', read_only=True)
    connected_by_name = serializers.SerializerMethodField()
    settings = serializers.SerializerMethodField()

    class Meta:
        model = Integration
        fields = ('id', 'workspace', 'type', 'name', 'is_active', 'settings', 'connected_by_name',
                  'last_used_at', 'last_error', 'created_at', 'updated_at')
        read_only_fields = fields

    def get_connected_by_name(self, obj):
        return obj.connected_by.full_name if obj.connected_by else None

    def get_settings(self, obj):
        cfg = dict(obj.config or {})
        if not self.context.get('is_admin', {}).get(obj.workspace_id):
            # Members see what's connected and which events go out, nothing else.
            safe = {k: cfg[k] for k in ('events', 'channel_label', 'repo', 'folder_url', 'folder_name', 'details') if k in cfg}
            return safe
        if obj.type == 'webhook' and cfg.get('url'):
            # Webhook addresses often carry a key in the path: show the host only.
            parsed = urlparse(cfg['url'])
            cfg['url'] = f'{parsed.scheme}://{parsed.hostname}/…'
        for field in SECRET_FIELDS.get(obj.type, ()):
            if field in cfg:
                cfg[field] = _mask(cfg[field])
                cfg[f'has_{field}'] = bool(obj.config.get(field))
        return cfg


EVENT_CHOICES = [{'key': k, 'label': v} for k, v in EVENTS.items()]
