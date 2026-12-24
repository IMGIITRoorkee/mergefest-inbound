from rest_framework import serializers
from mainapp.blind import BlindMarksSerializerMixin
from mainapp.serializers.unique_marks import UniqueMarksListSerializer, UniqueMarksSerializerMixin
from mainapp.serializers.candidate import CandidateNameSerializer
from mainapp.serializers.question import QuestionSerializer
from mainapp.marking import save_answer
from mainapp.models import Question_Status
from mainapp.serializers.rubric import RubricMarkSerializer
from mainapp.serializers.user import UserNameSerializer


class QuestionStatusSerializer(BlindMarksSerializerMixin, serializers.ModelSerializer):
    question = QuestionSerializer()
    student = CandidateNameSerializer()

    class Meta:
        model = Question_Status
        fields = "__all__"

    def round_of(self, obj):
        return obj.question.section.round


class QueueAnswerSerializer(QuestionStatusSerializer):
    """An answer in a question's marking queue, with everything the marking page shows."""

    marked_by = UserNameSerializer()
    rubric_marks = RubricMarkSerializer(many=True)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if "student" in data:
            # A link can show who made it, so a blind round goes without.
            data["submission_link"] = self.context["submission_links"].get(instance.student_id)
        return data


class QuestionStatusDefaultSerializer(
    UniqueMarksSerializerMixin, BlindMarksSerializerMixin, serializers.ModelSerializer
):
    marked_by = UserNameSerializer(read_only=True)
    rubric_marks = RubricMarkSerializer(many=True, required=False, write_only=True)
    # The marked_at the marker saw when they opened the answer (null if it had none).
    expected_marked_at = serializers.DateTimeField(required=False, allow_null=True, write_only=True)

    class Meta:
        model = Question_Status
        list_serializer_class = UniqueMarksListSerializer
        fields = "__all__"
        # mainapp.marks.recalculate works out normalized_marks, and mainapp.marking sets marked_at.
        read_only_fields = ["normalized_marks", "marked_at"]

    def round_of(self, obj):
        return obj.question.section.round

    def validate(self, attrs):
        question = attrs.get("question") or self.instance.question
        marks = attrs.get("marks")
        if marks is not None:
            check_range("marks", marks, question.max_marks)
        if "rubric_marks" in attrs:
            if "marks" in attrs:
                raise serializers.ValidationError("Send marks or rubric_marks, not both.")
            for row in attrs["rubric_marks"]:
                line = row["line"]
                if line.question_id != question.pk:
                    raise serializers.ValidationError(
                        {"rubric_marks": "A line is not part of this question's rubric."}
                    )
                if row["marks"] is not None:
                    check_range("rubric_marks", row["marks"], line.max_marks)
        return attrs

    def create(self, validated_data):
        for field in ("rubric_marks", "expected_marked_at"):
            validated_data.pop(field, None)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        extra = {
            field: validated_data.pop(field)
            for field in ("rubric_marks", "expected_marked_at")
            if field in validated_data
        }
        return save_answer(instance, validated_data, user=self.context["request"].user, **extra)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        has_rubric = getattr(instance, "has_rubric", True)
        rows = instance.rubric_marks.all() if has_rubric else []
        data["rubric_marks"] = RubricMarkSerializer(rows, many=True).data
        return data


def check_range(field, marks, max_marks):
    if marks < 0 or (max_marks is not None and marks > max_marks):
        limit = "0 or more" if max_marks is None else f"between 0 and {max_marks}"
        raise serializers.ValidationError({field: f"Marks must be {limit}."})
