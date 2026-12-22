from django.db.models import Count
from rest_framework import viewsets
from mainapp.models import Round
from mainapp.serializers import RoundSerializer
from mainapp.serializers import RoundDefaultSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.decorators import action
from rest_framework import status
from mainapp.permissions import SeniorsChangeEveryoneReads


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

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)

        return Response(serializer.data, status=status.HTTP_201_CREATED)
