from rest_framework import viewsets
from django.db import transaction
from django.shortcuts import get_object_or_404
from mainapp.models import Interview_Panel, Round_Info
from mainapp.serializers import InterviewPanelSerializer
from mainapp.serializers import InterviewPanelDefaultSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.decorators import action
from rest_framework import status
from mainapp.permissions import SeniorsChangeEveryoneReads
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from rest_framework.response import Response


class InterviewPanelViewSet(viewsets.ModelViewSet):
    queryset = Interview_Panel.objects.all()
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["members", "season", "is_active", "location", "type"]
    filterset_fields = ["members", "season", "is_active", "location", "type"]
    ordering = ["-is_active"]
    permission_classes = [SeniorsChangeEveryoneReads]

    def get_serializer_class(self):
        if self.action == "list":
            return InterviewPanelSerializer
        if self.action == "retrieve":
            return InterviewPanelSerializer
        return InterviewPanelDefaultSerializer

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, pk, *args, **kwargs):
        object = Interview_Panel.objects.get(pk=pk)
        serializer = InterviewPanelDefaultSerializer(object, data=request.data, partial=True)

        if serializer.is_valid():
            serializer.save()
        else:
            return Response("wrong parameters")
        self.notify_panel(pk)
        return Response(serializer.data)

    @action(methods=["post"], detail=True)
    @transaction.atomic
    def end_interview(self, request, pk=None):
        panel = get_object_or_404(self.get_queryset().select_for_update(), pk=pk)
        self.check_object_permissions(request, panel)
        if panel.current_student_id is None or panel.current_round_id is None:
            return Response({"detail": "No interview is running."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            result = Round_Info.objects.select_for_update().get(
                student_id=panel.current_student_id, round_id=panel.current_round_id
            )
        except Round_Info.DoesNotExist:
            return Response(
                {"detail": "No result exists for this round."}, status=status.HTTP_400_BAD_REQUEST
            )

        panel.current_student = None
        panel.current_round = None
        panel.start_time = None
        panel.save(update_fields=["current_student", "current_round", "start_time"])
        result.panel = panel
        result.save(update_fields=["panel"])
        transaction.on_commit(lambda: self.notify_panel(pk))
        return Response(self.get_serializer(panel).data)

    @staticmethod
    def notify_panel(pk):
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            "Panel",
            {
                "type": "echo_message",
                "message": "Panel Info Changed",
                "panel": pk,
            },
        )
