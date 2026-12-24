from rest_framework import viewsets
from mainapp.models import Candidate
from mainapp.serializers import CandidateSerializer
from mainapp.serializers import CandidateDefaultSerializer
from mainapp.serializers import CandidateContactSerializer
from mainapp.serializers import CSVFileSerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status
from mainapp.candidate_csv import read_candidates
from mainapp.marks import recalculate
from mainapp.permissions import SeniorsChangeEveryoneReads, is_senior


class CandidiateViewSet(viewsets.ModelViewSet):
    queryset = Candidate.objects.all()
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["name", "email", "branch", "enrollment_number", "season"]
    filterset_fields = ["name", "email", "branch", "enrollment_number", "season"]
    ordering = ["name"]
    permission_classes = [SeniorsChangeEveryoneReads]

    def get_serializer_class(self):
        if is_senior(self.request.user):
            if self.action == "list":
                return CandidateSerializer
            if self.action == "retrieve":
                return CandidateSerializer
            return CandidateDefaultSerializer
        else:
            if self.action == "list":
                return CandidateContactSerializer
            if self.action == "retrieve":
                return CandidateContactSerializer
            return CandidateDefaultSerializer

    def perform_destroy(self, instance):
        round_ids = list(instance.round_student_info.values_list("round", flat=True))
        instance.delete()
        # The other candidates' z-scores in those rounds change without this one.
        for round_id in round_ids:
            recalculate(round_id)

    @action(methods=["POST"], detail=False, url_name="upload_data_through_file/")
    def upload_data_through_file(self, request, *args, **kwargs):
        serializer = CSVFileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        season = serializer.validated_data["seasonId"]
        # Reads and checks the whole file first, so a mistake in it means nothing is saved.
        candidates = read_candidates(serializer.validated_data["csv_file"])
        Candidate.objects.bulk_create(Candidate(season=season, **fields) for fields in candidates)
        return Response("candidates registered successfully")

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
