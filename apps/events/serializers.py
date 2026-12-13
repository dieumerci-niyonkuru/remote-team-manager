from rest_framework import serializers
from config.serializer_mixins import ConcurrencySafeUpdateMixin
from .models import CalendarEvent

class CalendarEventSerializer(ConcurrencySafeUpdateMixin, serializers.ModelSerializer):
    class Meta:
        model = CalendarEvent
        fields = '__all__'
        read_only_fields = ('created_by',)
