from rest_framework import viewsets
from django.db.models import Exists, OuterRef
from mainapp.models import Question_Status, RubricLine
from mainapp.models import Sectional_Marks
from mainapp.models import Round_Info
from mainapp.models import Question
from mainapp.models import Section
from mainapp.serializers import QuestionStatusSerializer
from mainapp.serializers import QuestionDefaultSerializer
from mainapp.serializers.sectional_marks import SectionalMarksDefaultSerializer
from mainapp.serializers import SectionDefaultSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from mainapp.permissions import MarksPermission, blind_rounds, with_visible_marks
from rest_framework.permissions import IsAuthenticated
from mainapp.serializers import QuestionStatusDefaultSerializer
from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from django.http import JsonResponse
import json
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from mainapp.consumers import marking_group
from mainapp.marking import MarkCollision
from mainapp.marks import recalculate
from mainapp.serializers.question_status import QueueAnswerSerializer
from mainapp.views.marks import MarksWriteMixin
from mainapp.blind import BlindMarksViewMixin


# What the marking page needs to update an answer it already shows.
LIVE_FIELDS = ["id", "marks", "comment", "rubric_marks", "marked_by", "marked_at"]


class QuestionStatusViewSet(BlindMarksViewMixin, MarksWriteMixin, viewsets.ModelViewSet):
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    queryset = Question_Status.objects.select_related("question__section__round__season").annotate(
        has_rubric=Exists(RubricLine.objects.filter(question=OuterRef("question")))
    )
    ordering_fields = ["question", "student", "marks", "normalized_marks"]
    filterset_fields = ["question", "student", "marks", "normalized_marks"]
    ordering = ["marks"]
    permission_classes = [MarksPermission]
    mark_target_field = "question"
    round_path = "question__section__round"

    def season_of(self, obj):
        return obj.question.section.round.season

    def get_queryset(self):
        queryset = self.with_blind_codes(self.queryset)
        if self.detail:
            # get_object() checks each object, so a 3rd year gets 403 rather than 404.
            return queryset
        return with_visible_marks(self.request.user, queryset, "question__section__round__season")

    def get_serializer_class(self):
        if self.action == "list":
            return QuestionStatusSerializer
        if self.action == "retrieve":
            return QuestionStatusSerializer
        return QuestionStatusDefaultSerializer

    def update(self, request, pk, *args, **kwargs):
        object = self.get_object()
        serializer = self.get_serializer(object, data=request.data, partial=True)

        serializer.is_valid(raise_exception=True)
        try:
            self.perform_update(serializer)
        except MarkCollision:
            saved = self.get_serializer(self.get_object()).data
            return Response(
                {"detail": "Someone else changed this answer while you were on it.", "saved": saved},
                status=status.HTTP_409_CONFLICT,
            )
        recalculate(object.question.section.round_id)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)("IMG", {"type": "echo_message", "message": "Test message"})
        # Only the mark row's own id goes out, never the candidate.
        saved = {field: serializer.data[field] for field in LIVE_FIELDS}
        async_to_sync(channel_layer.group_send)(
            marking_group(object.question_id),
            {"type": "marking_event", "event": {"kind": "saved", "answer": saved}},
        )
        return Response(serializer.data)

    def get(self, request):
        objects = Question_Status.objects.all()
        Serializer = get_serializer_class(self)
        valid_pks = []
        for object in objects:
            if MarksPermission().has_object_permission(self, request, object):
                valid_pks.append(object.pk)
        filtered_objects = Question_Status.objects.filter(pk__in=valid_pks)
        serializer = Serializer(filtered_objects)
        return Response(serializer.data)

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(methods=["POST"], detail=False, url_name="multiple_retrieve/")
    def multiple_retrieve(self, request, *args, **kwargs):
        data = self.request.data
        studentId = data["studentId"]
        response = []
        for question in data["questions"]:
            questionId = question["id"]
            obj = self.get_queryset().filter(student=studentId, question=questionId)
            obj = obj.exclude(blind_rounds(self.round_path))
            serializer = QuestionStatusSerializer(obj, many=True)
            response.append(serializer.data)
        return Response(response)
        return Response("hii")

    @action(
        methods=["GET"],
        detail=False,
        url_path="get_status_by_question/(?P<question_id>\d+)",
        url_name="get_status_by_question",
    )
    def get_status_by_question(self, request, question_id):
        queryset = (
            self.get_queryset()
            .filter(question=question_id)
            .select_related("student", "marked_by")
            .prefetch_related("question__asignee", "question__rubric", "rubric_marks")
            # By code in a blind round: the rows' own order is the order of the candidate list.
            .order_by("blind_code", "pk")
        )
        links = Round_Info.objects.filter(round__section_round__question_section=question_id)
        context = {"submission_links": dict(links.values_list("student", "submission_link"))}
        seraializer = QueueAnswerSerializer(queryset, many=True, context=context)
        unchecked = []
        checked = []
        for question_status in seraializer.data:
            if question_status["marks"] == None:
                unchecked.append(question_status)
            else:
                checked.append(question_status)
        return Response({"checked": checked, "unchecked": unchecked})
