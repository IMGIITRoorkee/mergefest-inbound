from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError


class MarksWriteMixin:
    """Apply each mark view's object permission to proposed writes."""

    @transaction.atomic
    def perform_create(self, serializer):
        data = serializer.validated_data
        rows = data if isinstance(data, list) else [data]
        for row in rows:
            # Resolve the proposed season without inserting the mark.
            self.check_object_permissions(self.request, self.queryset.model(**row))
        try:
            with transaction.atomic():
                super().perform_create(serializer)
        except IntegrityError:
            # The serializer found no such row, but another request has just saved it.
            message = f"This student already has marks for this {self.mark_target_field}."
            raise ValidationError({"non_field_errors": [message]}, code="unique")

    def perform_update(self, serializer):
        changes = serializer.validated_data
        mark = serializer.instance
        errors = {
            field: "This field cannot be changed."
            for field in (self.mark_target_field, "student")
            if field in changes and changes[field].pk != getattr(mark, f"{field}_id")
        }
        if self.mark_target_field in errors:
            proposed_mark = self.queryset.model(**{self.mark_target_field: changes[self.mark_target_field]})
            self.check_object_permissions(self.request, proposed_mark)
        if errors:
            raise ValidationError(errors)
        super().perform_update(serializer)
