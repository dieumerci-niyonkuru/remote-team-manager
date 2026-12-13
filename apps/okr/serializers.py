from rest_framework import serializers
from config.serializer_mixins import ConcurrencySafeUpdateMixin
from .models import Objective, KeyResult

class KeyResultSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    class Meta:
        model = KeyResult
        fields = '__all__'

class ObjectiveSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    key_results = KeyResultSerializer(many=True, read_only=True)
    class Meta:
        model = Objective
        fields = '__all__'
        read_only_fields = ('created_by',)
