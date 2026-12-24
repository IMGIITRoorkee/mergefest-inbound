from rest_framework import serializers


class UniqueMarksListSerializer(serializers.ListSerializer):
    """Refuses a list with the same row of marks twice.

    The serializer's own check only compares each row with the ones already in the database.
    """

    def to_internal_value(self, data):
        rows = super().to_internal_value(data)
        [unique_together] = self.child.Meta.model._meta.unique_together
        seen = set()
        errors = []
        for row in rows:
            key = tuple(row[field].pk for field in unique_together)
            message = f"This {' and '.join(unique_together)} is in the list more than once."
            errors.append({"non_field_errors": [message]} if key in seen else {})
            seen.add(key)
        if any(errors):
            raise serializers.ValidationError(errors, code="unique")
        return rows


class UniqueMarksSerializerMixin:
    """Checks that a new row of marks isn't there already."""

    def get_unique_together_validators(self):
        # A saved row can't be moved to another student or question (MarksWriteMixin.perform_update),
        # so changing its marks doesn't need the extra query.
        return [] if self.instance is not None else super().get_unique_together_validators()
