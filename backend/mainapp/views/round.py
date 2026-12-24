from django.db.models import Count
from rest_framework import viewsets
from mainapp.models import Round
from mainapp.serializers import RoundSerializer
from mainapp.serializers import RoundDefaultSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from mainapp.permissions import FourthYearsOnly, SeniorsChangeEveryoneReads


class RoundViewSet(viewsets.ModelViewSet):
    queryset = Round.objects.select_related("season").annotate(candidate_count=Count("round_info"))
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["name", "season", "type"]
    filterset_fields = ["name", "season", "type"]
    ordering = ["name"]
    permission_classes = [SeniorsChangeEveryoneReads]

    def get_serializer_class(self):
        if self.action == "list":
            return RoundSerializer
        if self.action == "retrieve":
            return RoundSerializer
        return RoundDefaultSerializer

    def perform_update(self, serializer):
        was_blind = serializer.instance.blind_marking
        rnd = serializer.save()
        if rnd.blind_marking != was_blind:
            # Open marks grids reload, so they stop (or start) showing names.
            async_to_sync(get_channel_layer().group_send)(
                "IMG", {"type": "echo_message", "message": "Blind marking changed"}
            )

    @action(methods=["GET"], detail=True, permission_classes=[FourthYearsOnly])
    def blind_codes(self, request, pk):
        """Who has which code, to write on the answer sheets. Nothing else returns codes and names together."""
        infos = self.get_object().round_info.filter(blind_code__isnull=False).select_related("student")
        return Response(
            [
                {
                    "candidate_code": info.blind_code,
                    "student_name": info.student.name,
                    "enrollment_number": info.student.enrollment_number,
                }
                for info in infos.order_by("blind_code")
            ]
        )

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)

        return Response(serializer.data, status=status.HTTP_201_CREATED)
