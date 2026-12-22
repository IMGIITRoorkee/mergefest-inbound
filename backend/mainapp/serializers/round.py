from rest_framework import serializers
from ..models.round import Round
from mainapp.serializers.season import SeasonNameSerializer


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
