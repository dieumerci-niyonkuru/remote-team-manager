"""Shared serializer mixin that prevents lost updates on concurrent edits.

DRF's default ModelSerializer.update() ends with a plain instance.save(),
which writes every column on the model using whatever value this request's
own fetch happened to load — including fields this request never touched.
Two people editing the same row at once (e.g. one changes a task's title,
the other its status, both starting from the same pre-edit snapshot) can
silently clobber each other: the second save overwrites the first person's
field back to its stale value, even though neither request's payload
mentioned that field. Restricting the save to just the columns this
request's own validated_data touched closes that window.
"""
from rest_framework.serializers import raise_errors_on_nested_writes
from rest_framework.utils import model_meta


class ConcurrencySafeUpdateMixin:
    def update(self, instance, validated_data):
        raise_errors_on_nested_writes('update', self, validated_data)
        info = model_meta.get_field_info(instance)

        m2m_fields = []
        update_fields = []
        for attr, value in validated_data.items():
            if attr in info.relations and info.relations[attr].to_many:
                m2m_fields.append((attr, value))
            else:
                setattr(instance, attr, value)
                update_fields.append(attr)

        if update_fields:
            # save(update_fields=...) does NOT implicitly bump auto_now
            # fields (e.g. updated_at) unless they're named in the list —
            # without this, "last edited" timestamps would silently stop
            # updating on every partial save.
            auto_now_fields = [
                f.name for f in instance._meta.get_fields()
                if getattr(f, 'auto_now', False) and f.name not in update_fields
            ]
            instance.save(update_fields=update_fields + auto_now_fields)

        for attr, value in m2m_fields:
            getattr(instance, attr).set(value)

        return instance
