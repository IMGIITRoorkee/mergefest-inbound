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
import csv
import codecs
from rest_framework.response import Response
from rest_framework import status
import io
import pandas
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
        csv_file = serializer.validated_data["csv_file"]
        season_id = self.request.data["seasonId"]
        csv_reader = pandas.read_csv(csv_file, keep_default_na=False)
        candidate_list = []
        for _, row in csv_reader.iterrows():
            if row["CG"] == "":
                row["CG"] = None
            if row["email"] == "":
                row["email"] = None
            if row["branch"] == "":
                row["branch"] = None
            if row["mobile_no"] == "":
                row["mobile_no"] = None
            if row["enrollment_number"] == "":
                row["enrollment_number"] = None

            candidate_list.append(
                Candidate(
                    name=row["name"],
                    email=row["email"],
                    mobile_no=row["mobile_no"],
                    branch=row["branch"],
                    year=row["year"],
                    CG=row["CG"],
                    enrollment_number=row["enrollment_number"],
                    season_id=season_id,
                    candidate_from=row["candidate_from"],
                    is_exterminated=False,
                )
            )
        Candidate.objects.bulk_create(candidate_list)
        return Response("candidates registered successfully")

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
