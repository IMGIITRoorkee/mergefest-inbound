from rest_framework import serializers

from mainapp.models import RubricLine, RubricMark


class RubricLineSerializer(serializers.ModelSerializer):
    # Sent for a line that is already saved, left out for a new one.
    id = serializers.IntegerField(required=False)

    class Meta:
        model = RubricLine
        fields = ["id", "text", "max_marks"]
        extra_kwargs = {"max_marks": {"min_value": 1}}


class RubricMarkSerializer(serializers.ModelSerializer):
    # null clears the line.
    marks = serializers.IntegerField(min_value=0, allow_null=True)

    class Meta:
        model = RubricMark
        fields = ["line", "marks"]
