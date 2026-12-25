from rest_framework import serializers
from mainapp.serializers.candidate import CandidateDefaultSerializer
from mainapp.serializers.candidate import CandidateContactSerializer
from mainapp.serializers.interview_panel import InterviewPanelSerializer
from mainapp.serializers.round import RoundSerializer
from mainapp.permissions import can_see_marks, is_blind
from ..models.round_info import Round_Info

MARKS_FIELDS = ["_marks_obtained", "normalized_marks"]


def without_marks(data):
    return {field: value for field, value in data.items() if field not in MARKS_FIELDS}


class RoundInfoSerializer(serializers.ModelSerializer):
    student = CandidateContactSerializer()
    panel = InterviewPanelSerializer()
    round = RoundSerializer()
    time_start = serializers.DateTimeField(format="%d-%m-%Y %H:%M:%S")

    class Meta:
        model = Round_Info
        exclude = ["blind_code"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        # These rows have the candidate's name, so a blind round's marks stay out of them.
        if (
            request is None
            or is_blind(instance.round)
            or not can_see_marks(request.user, instance.round.season)
        ):
            return without_marks(data)
        return data


class RoundInfoListSerializer(serializers.ListSerializer):
    def validate(self, rows):
        pairs = {(row["student"].pk, row["round"].pk) for row in rows}
        if len(pairs) != len(rows):
            raise serializers.ValidationError(
                "A candidate can only be added to the same round once per request."
            )
        return rows


class RoundInfoDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Round_Info
        exclude = ["blind_code"]
        # mainapp.marks.recalculate works these out.
        read_only_fields = MARKS_FIELDS
        list_serializer_class = RoundInfoListSerializer

    def validate(self, attrs):
        if self.instance is None and attrs["student"].is_exterminated:
            raise serializers.ValidationError(
                {"detail": "An eliminated candidate cannot be added to a round."}
            )
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        return without_marks(data) if is_blind(instance.round) else data
