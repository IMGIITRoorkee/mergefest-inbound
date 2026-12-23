"""Keeps names away from marks while a round is marked blind. is_blind() in permissions.py says when it is."""

from django.db.models import OuterRef, Subquery
from rest_framework.exceptions import ValidationError

from mainapp.models import Round_Info
from mainapp.permissions import blind_rounds, is_blind


class BlindMarksSerializerMixin:
    """In a blind round, a row of marks has `candidate_code` instead of `student`.

    The serializer must define round_of(row).
    """

    def get_fields(self):
        fields = super().get_fields()
        row = self.instance
        if isinstance(row, self.Meta.model) and is_blind(self.round_of(row)):
            # Nor can the row be pointed at another candidate, or moved to a round that shows names.
            fields.pop("student")
            for name in ("question", "section"):
                if name in fields:
                    fields[name].read_only = True
        return fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if is_blind(self.round_of(instance)):
            data.pop("student", None)
            code = getattr(instance, "blind_code", None)
            if code is not None:
                data["candidate_code"] = code
        return data


class BlindMarksViewMixin:
    """For views that list marks. `round_path` is the lookup path from a row to its round."""

    def with_blind_codes(self, queryset):
        """Add each row's `blind_code`, which is None when the round isn't blind."""
        codes = Round_Info.objects.filter(
            blind_rounds("round"), student=OuterRef("student"), round=OuterRef(self.round_path)
        )
        return queryset.annotate(blind_code=Subquery(codes.values("blind_code")[:1]))

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        if self.request.query_params.get("student"):
            # Asking for one candidate's rows would show which code is theirs.
            queryset = queryset.exclude(blind_rounds(self.round_path))
        # The order of the candidates' ids would give the codes away too, so sort blind rows by code.
        order = []
        for field in queryset.query.order_by:
            if field in ("student", "-student"):
                order.append(field.replace("student", "blind_code"))
            order.append(field)
        return queryset.order_by(*order)


def check_names_are_shown(rows):
    """Refuse to put candidates in a round while another round they're in is marked blind."""
    targets = {row["student"].pk: row["round"].pk for row in rows}
    hidden = Round_Info.objects.filter(blind_rounds("round"), student__in=targets).select_related("round")
    for info in hidden:
        if info.round_id != targets[info.student_id]:
            raise ValidationError(
                {"detail": f"Show names in {info.round.name} before moving its candidates."}
            )
