from rest_framework import viewsets
from mainapp.models import Question
from mainapp.models import Round_Info
from mainapp.models import Sectional_Marks
from mainapp.models import Section
from mainapp.serializers.round_info import RoundInfoSerializer
from mainapp.serializers import QuestionStatusDefaultSerializer
from mainapp.serializers import QuestionSerializer
from mainapp.serializers.sectional_marks import SectionalMarksSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from mainapp.permissions import MarksPermission, SeniorsOnly
from rest_framework.permissions import IsAuthenticated
from mainapp.serializers import QuestionDefaultSerializer
from mainapp.serializers.rubric import RubricLineSerializer
from mainapp.marking import replace_rubric
from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from mainapp.marks import recalculate


class QuestionViewSet(viewsets.ModelViewSet):
    queryset = Question.objects.all()
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["question_text", "section", "asignee"]
    filterset_fields = ["question_text", "section", "asignee"]
    ordering = ["question_text"]
    permission_classes = [SeniorsOnly]

    def get_serializer_class(self):
        if self.action == "list":
            return QuestionSerializer
        if self.action == "retrieve":
            return QuestionSerializer
        return QuestionDefaultSerializer

    def season_of(self, question):
        return question.section.round.season

    def destroy(self, request, pk, *args, **kwargs):
        instance = self.get_object()
        round_id = instance.section.round_id
        instance.delete()
        recalculate(round_id)

        return Response({"msg": "successfully deleted"})

    def create(self, request, format=None):
        serializer = QuestionDefaultSerializer(data=request.data)
        if serializer.is_valid():
            instance = serializer.save()
            section_info_objects = Sectional_Marks.objects.filter(section=request.data["section"])
            for student_id in section_info_objects.values_list("student", flat=True):
                question_marks_serializer = QuestionStatusDefaultSerializer(
                    data={
                        "student": student_id,
                        "question": instance.id,
                    }
                )
                if question_marks_serializer.is_valid():
                    question_marks_serializer.save()
            recalculate(instance.section.round_id)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    # A rubric decides how answers are marked, so writing one takes what writing a mark takes.
    @action(methods=["PUT"], detail=True, permission_classes=[MarksPermission])
    def rubric(self, request, pk):
        """Replace the question's rubric. All lines come together, because they must add up to its max marks."""
        question = self.get_object()
        serializer = RubricLineSerializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        replace_rubric(question, serializer.validated_data)
        return Response(QuestionSerializer(self.get_object()).data)

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        methods=["GET"],
        detail=False,
        url_path="get_questions_by_asignee/(?P<season_id>\d+)/(?P<user_id>\d+)",
        url_name="get_questions_by_asignee",
    )
    def get_questions_by_asignee(self, request, user_id, season_id):
        queryset = Question.objects.filter(asignee=user_id, section__round__season=season_id)
        seraializer = QuestionSerializer(queryset, many=True)
        return Response(seraializer.data)
