from rest_framework import serializers
from mainapp.serializers.candidate import CandidateDefaultSerializer
from mainapp.serializers.candidate import CandidateContactSerializer
from mainapp.serializers.interview_panel import InterviewPanelSerializer
from mainapp.serializers.round import RoundSerializer
from mainapp.permissions import can_see_marks
from ..models.round_info import Round_Info

MARKS_FIELDS = ["_marks_obtained", "normalized_marks"]


class RoundInfoSerializer(serializers.ModelSerializer):
    student = CandidateContactSerializer()
    panel = InterviewPanelSerializer()
    round = RoundSerializer()
    time_start = serializers.DateTimeField(format="%d-%m-%Y %H:%M:%S")

    class Meta:
        model = Round_Info
        fields = "__all__"

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if request is None or not can_see_marks(request.user, instance.round.season):
            for field in MARKS_FIELDS:
                data.pop(field)
        return data


class RoundInfoDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Round_Info
        fields = "__all__"
        # mainapp.marks.recalculate works these out.
        read_only_fields = MARKS_FIELDS
