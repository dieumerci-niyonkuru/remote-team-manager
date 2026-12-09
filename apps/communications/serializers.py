from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import FriendRequest, FileAttachment
from apps.accounts.serializers import UserSerializer

User = get_user_model()


class FriendRequestSerializer(serializers.ModelSerializer):
    from_user = UserSerializer(read_only=True)
    to_user = UserSerializer(read_only=True)
    # to_user is set by the client; from_user comes from the requesting user instead.
    to_user_id = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), source='to_user', write_only=True)
    class Meta:
        model = FriendRequest
        fields = ('id', 'from_user', 'to_user', 'to_user_id', 'status', 'created_at')

class FileAttachmentSerializer(serializers.ModelSerializer):
    uploaded_by = UserSerializer(read_only=True)
    class Meta:
        model = FileAttachment
        fields = '__all__'
        read_only_fields = ('uploaded_by', 'uploaded_at')
