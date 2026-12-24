from rest_framework import serializers
from mainapp.blind import BlindMarksSerializerMixin
from mainapp.serializers.unique_marks import UniqueMarksListSerializer, UniqueMarksSerializerMixin
from .candidate import CandidateNameSerializer
from .section import SectionNameSerializer
from ..models.sectional_marks import Sectional_Marks
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters


class SectionalMarksSerializer(BlindMarksSerializerMixin, serializers.ModelSerializer):
    student = CandidateNameSerializer()
    section = SectionNameSerializer()

    class Meta:
        model = Sectional_Marks
        fields = "__all__"
        # mainapp.marks.recalculate works this out.
        read_only_fields = ["normalized_marks"]

    def round_of(self, obj):
        return obj.section.round


class SectionalMarksDefaultSerializer(
    UniqueMarksSerializerMixin, BlindMarksSerializerMixin, serializers.ModelSerializer
):
    class Meta:
        model = Sectional_Marks
        list_serializer_class = UniqueMarksListSerializer
        fields = "__all__"
        # mainapp.marks.recalculate works this out.
        read_only_fields = ["normalized_marks"]

    def round_of(self, obj):
        return obj.section.round
