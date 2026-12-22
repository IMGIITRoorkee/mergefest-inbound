from rest_framework import serializers
from mainapp.serializers.section import SectionNameSerializer
from mainapp.serializers.user import UserNameSerializer
from mainapp.serializers.rubric import RubricLineSerializer
from ..models.question import Question


class QuestionSerializer(serializers.ModelSerializer):
    section = SectionNameSerializer()
    asignee = UserNameSerializer(many=True)
    rubric = RubricLineSerializer(many=True, read_only=True)

    class Meta:
        model = Question
        fields = "__all__"


class QuestionDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = "__all__"

    def validate_max_marks(self, max_marks):
        question = self.instance
        if question and max_marks != question.max_marks and question.rubric.exists():
            raise serializers.ValidationError("The rubric adds up to the old max marks. Remove it first.")
        return max_marks
