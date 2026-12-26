import math

from rest_framework import serializers
from .season import SeasonNameSerializer
from .round import RoundSerializer
from ..models.candidate import Candidate
from ..models.season import Season


class CandidateSerializer(serializers.ModelSerializer):
    season = SeasonNameSerializer()

    class Meta:
        model = Candidate
        fields = "__all__"


class CandidateContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = [
            "id",
            "name",
            "mobile_no",
            "email",
            "enrollment_number",
            "is_exterminated",
            "candidate_from",
            "year",
        ]


class CandidateNameSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = ["name", "id"]


class CandidateDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = "__all__"


class CandidateRowSerializer(serializers.ModelSerializer):
    """One row of an uploaded CSV. Its fields are the columns the file must have."""

    class Meta:
        model = Candidate
        fields = [
            "name",
            "email",
            "branch",
            "mobile_no",
            "year",
            "CG",
            "enrollment_number",
            "candidate_from",
        ]
        extra_kwargs = {
            "name": {"error_messages": {"null": "Can't be empty."}},
            "year": {
                "min_value": 1,
                "error_messages": {
                    "null": "Can't be empty.",
                    "invalid": "Must be a whole number.",
                    "min_value": "Must be 1 or more.",
                },
            },
            "CG": {
                "min_value": 0,
                "max_value": 10,
                "error_messages": {
                    "invalid": "Must be a number.",
                    "min_value": "Must be from 0 to 10.",
                    "max_value": "Must be from 0 to 10.",
                },
            },
            "candidate_from": {
                "error_messages": {"null": "Can't be empty.", "invalid_choice": "Must be P, T or O."},
            },
        }

    def validate_CG(self, value):
        # "nan" is a float to Python, and isn't below 0 or above 10.
        if value is not None and math.isnan(value):
            raise serializers.ValidationError("Must be a number.")
        return value


class CSVFileSerializer(serializers.Serializer):
    # read_candidates() says what an empty file is missing.
    csv_file = serializers.FileField(allow_empty_file=True)
    seasonId = serializers.PrimaryKeyRelatedField(queryset=Season.objects.all())
