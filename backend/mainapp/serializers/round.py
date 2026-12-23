from rest_framework import serializers
from ..models.round import Round
from mainapp.permissions import FOURTH_YEAR, role
from mainapp.serializers.season import SeasonNameSerializer
from rest_framework.exceptions import PermissionDenied


class RoundSerializer(serializers.ModelSerializer):
    candidate_count = serializers.IntegerField(read_only=True)
    season = SeasonNameSerializer()

    class Meta:
        model = Round
        fields = "__all__"


class RoundNameSerializer(serializers.ModelSerializer):
    class Meta:
        model = Round
        fields = ["id", "name", "season"]


class RoundDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Round
        fields = "__all__"

    def validate(self, attrs):
        was_blind = self.instance.blind_marking if self.instance else False
        blind = attrs.get("blind_marking", was_blind)
        if blind != was_blind and role(self.context["request"].user) != FOURTH_YEAR:
            raise PermissionDenied("Only 4th years can hide or show names.")
        round_type = attrs["type"] if "type" in attrs else self.instance.type
        if blind and round_type != "T":
            raise serializers.ValidationError(
                {"blind_marking": "Only test rounds can be marked without names."}
            )
        return attrs
