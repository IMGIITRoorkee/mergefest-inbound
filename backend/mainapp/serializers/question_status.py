from rest_framework import serializers
from mainapp.blind import BlindMarksSerializerMixin
from mainapp.serializers.unique_marks import UniqueMarksListSerializer, UniqueMarksSerializerMixin
from mainapp.serializers.candidate import CandidateNameSerializer
from mainapp.serializers.question import QuestionSerializer
from mainapp.models import Question_Status


class QuestionStatusSerializer(BlindMarksSerializerMixin, serializers.ModelSerializer):
    question = QuestionSerializer()
    student = CandidateNameSerializer()

    class Meta:
        model = Question_Status
        fields = "__all__"

    def round_of(self, obj):
        return obj.question.section.round


class QuestionStatusDefaultSerializer(
    UniqueMarksSerializerMixin, BlindMarksSerializerMixin, serializers.ModelSerializer
):
    class Meta:
        model = Question_Status
        list_serializer_class = UniqueMarksListSerializer
        fields = "__all__"
        # mainapp.marks.recalculate works this out.
        read_only_fields = ["normalized_marks"]

    def round_of(self, obj):
        return obj.question.section.round
