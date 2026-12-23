from rest_framework import viewsets
from mainapp.models import Sectional_Marks
from mainapp.models import Round_Info
from mainapp.serializers.sectional_marks import SectionalMarksSerializer
from mainapp.serializers.sectional_marks import SectionalMarksDefaultSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from mainapp.permissions import MarksPermission, with_visible_marks
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from mainapp.marks import recalculate
from mainapp.blind import BlindMarksViewMixin
from mainapp.views.marks import MarksWriteMixin


class SectionalMarksViewSet(BlindMarksViewMixin, MarksWriteMixin, viewsets.ModelViewSet):
    queryset = Sectional_Marks.objects.select_related("section__round__season")
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["student", "section", "marks"]
    filterset_fields = ["student", "section", "marks", "section__round"]
    ordering = ["student"]
    permission_classes = [MarksPermission]
    mark_target_field = "section"
    round_path = "section__round"

    def season_of(self, obj):
        return obj.section.round.season

    def get_queryset(self):
        queryset = self.with_blind_codes(self.queryset)
        if self.detail:
            # get_object() checks each object, so a 3rd year gets 403 rather than 404.
            return queryset
        return with_visible_marks(self.request.user, queryset, "section__round__season")

    def get_serializer_class(self):
        if self.action == "list":
            return SectionalMarksSerializer
        if self.action == "retrieve":
            return SectionalMarksSerializer
        return SectionalMarksDefaultSerializer

    def get(self, request):
        objects = Sectional_Marks.objects.all()
        Serializer = get_serializer_class(self)
        valid_pks = []
        for object in objects:
            if MarksPermission().has_object_permission(self, request, object):
                valid_pks.append(object.pk)
        filtered_objects = Sectional_Marks.objects.filter(pk__in=valid_pks)
        serializer = Serializer(filtered_objects)
        return Response(serializer.data)

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, pk, *args, **kwargs):
        object = self.get_object()
        serializer = self.get_serializer(object, data=request.data, partial=True)

        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        recalculate(object.section.round_id)

        return Response(SectionalMarksSerializer(object).data)
