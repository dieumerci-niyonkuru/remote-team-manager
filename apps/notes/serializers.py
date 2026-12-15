from rest_framework import serializers

from .models import Note

MAX_CONTENT = 100_000
MAX_TAGS = 10


def avatar_url(user, context):
    if not user or not getattr(user, 'avatar', None):
        return None
    request = context.get('request')
    return request.build_absolute_uri(user.avatar.url) if request else user.avatar.url


class NoteSerializer(serializers.ModelSerializer):
    owner_name = serializers.SerializerMethodField()
    owner_avatar_url = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    checklist_done = serializers.SerializerMethodField()
    checklist_total = serializers.SerializerMethodField()

    class Meta:
        model = Note
        fields = (
            'id', 'workspace', 'owner', 'owner_name', 'owner_avatar_url', 'is_mine',
            'title', 'content', 'tags', 'is_pinned', 'is_shared', 'trashed_at',
            'checklist_done', 'checklist_total', 'created_at', 'updated_at',
        )
        read_only_fields = ('owner', 'trashed_at', 'created_at', 'updated_at')
        extra_kwargs = {
            'workspace': {'required': False},
            'title': {'required': False, 'allow_blank': True},
            # Keep the text exactly as written: a trailing "- [ ] " or an
            # indented first line matters in Markdown.
            'content': {'required': False, 'allow_blank': True, 'trim_whitespace': False},
        }

    def get_owner_name(self, obj):
        return obj.owner.full_name

    def get_owner_avatar_url(self, obj):
        return avatar_url(obj.owner, self.context)

    def get_is_mine(self, obj):
        request = self.context.get('request')
        return bool(request and request.user.id == obj.owner_id)

    def get_checklist_done(self, obj):
        return obj.checklist()[0]

    def get_checklist_total(self, obj):
        return obj.checklist()[1]

    def validate_title(self, value):
        return (value or '').strip()

    def validate_content(self, value):
        if len(value or '') > MAX_CONTENT:
            raise serializers.ValidationError('This note is too long (over 100,000 characters). Split it into two.')
        return value or ''

    def validate_tags(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError('Tags are a list of words.')
        cleaned, seen = [], set()
        for item in value:
            tag = str(item).strip().lstrip('#').strip()[:30]
            if tag and tag.lower() not in seen:
                seen.add(tag.lower())
                cleaned.append(tag)
        if len(cleaned) > MAX_TAGS:
            raise serializers.ValidationError(f'Up to {MAX_TAGS} tags per note.')
        return cleaned

    def validate(self, attrs):
        if self.instance is not None:
            attrs.pop('workspace', None)  # a note stays in its workspace
        elif not attrs.get('workspace'):
            raise serializers.ValidationError({'workspace': 'Choose a workspace.'})
        return attrs
