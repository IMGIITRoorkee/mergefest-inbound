from collections import defaultdict

from django.db.models import Case, F, Q, Value, When
from rest_framework import viewsets
from mainapp.models import Round_Info
from mainapp.models import Sectional_Marks
from mainapp.models import Question_Status
from mainapp.models import Candidate
from mainapp.serializers.round_info import RoundInfoSerializer
from mainapp.serializers.round_info import RoundInfoDefaultSerializer
from mainapp.serializers.sectional_marks import SectionalMarksSerializer
from mainapp.serializers.sectional_marks import SectionalMarksDefaultSerializer
from mainapp.serializers import CandidateDefaultSerializer
from mainapp.permissions import MarksPermission, SeniorsChangeEveryoneReads
from mainapp.permissions import blind_rounds, can_see_marks, is_blind
from mainapp.models import Round

from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.decorators import permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework import status
from django.shortcuts import get_object_or_404
import rest_framework.permissions as drf_permissions
import math
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from mainapp.marks import create_empty_marks, recalculate
from mainapp.round_grid import round_grid
from mainapp.blind import check_names_are_shown


class RoundInfoViewSet(viewsets.ModelViewSet):
    # Sorting a blind round's names by marks would give the marks away, so its rows count as unmarked there.
    queryset = Round_Info.objects.select_related("round__season").annotate(
        shown_marks=Case(When(blind_rounds("round"), then=Value(None)), default=F("_marks_obtained"))
    )
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["student", "round", "panel", "marks_obtained"]
    filterset_fields = ["student", "round", "panel"]
    ordering = ["-shown_marks"]
    permission_classes = [SeniorsChangeEveryoneReads]

    def get_serializer_class(self):
        # RoundInfoSerializer leaves out the marks when the user can't see them.
        if self.action in ("list", "retrieve"):
            return RoundInfoSerializer
        return RoundInfoDefaultSerializer

    def get(self):
        objects = Round_Info.objects.all()
        Serializer = get_serializer_class(self)
        valid_pks = []  # # storage for keys of valid objects
        # permissions: List[drf_permissions.BasePermission] = self.get_permissions()
        for object in objects:
            if MarksPermission().has_object_permission(request, self, object):
                valid_pks.append(object.pk)
        filtered_objects = Round_Info.objects.filter(pk__in=valid_pks)
        serializer = Serializer(filtered_objects)
        return Response(serializer.data)

    def create(self, request, format=None):
        serializer = RoundInfoDefaultSerializer(data=request.data)
        student = Candidate.objects.get(pk=request.data["student"])
        studentSerializer = CandidateDefaultSerializer(student)
        if studentSerializer.data["is_exterminated"]:
            return Response("the student is exterminated")
        else:
            if serializer.is_valid():
                check_names_are_shown([serializer.validated_data])
                serializer.save()
                create_empty_marks(request.data["student"], request.data["round"])
                recalculate(request.data["round"])
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        if serializer.is_valid():
            check_names_are_shown(serializer.validated_data)
        try:
            serializer.is_valid(raise_exception=True)
            self.perform_create(serializer)
            for data in request.data:
                create_empty_marks(data["student"], data["round"])
            for round_id in {data["round"] for data in request.data}:
                recalculate(round_id)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except:
            return Response(status.HTTP_400_BAD_REQUEST)

    def rows_with_visible_marks(self, round_id):
        """The round's rows, or none if the user can't see this season's marks (the table is then empty)."""
        rnd = get_object_or_404(Round.objects.select_related("season"), pk=round_id)
        rows = Round_Info.objects.filter(round=rnd)
        return rows if can_see_marks(self.request.user, rnd.season) else rows.none()

    @action(
        methods=["GET"],
        detail=False,
        url_name="get_marks_by_round",
        url_path="get_marks_by_round/(?P<round_id>\d+)",
    )
    def get_marks_by_round(self, request, round_id):
        filter_field = request.query_params.get("filter-field")
        if request.query_params.get("summary") == "1":
            rnd = get_object_or_404(Round.objects.select_related("season"), pk=round_id)
            if not can_see_marks(request.user, rnd.season):
                return Response({"rows": []})
            try:
                percent = int(request.query_params.get("percent", 100))
            except ValueError:
                percent = -1
            if not 0 <= percent <= 100:
                return Response({"detail": "Use a whole percentage from 0 to 100."}, status=400)
            limit = math.floor(percent * rnd.round_info.count() / 100)
            grid = round_grid(rnd, filter_field or "total_marks", percent, limit)
            if grid is None:
                return Response({"detail": "Unknown shortlist field."}, status=400)
            return Response(grid)

        percent = int(request.query_params.get("percent"))
        rows = self.rows_with_visible_marks(round_id).order_by("student")
        limit = math.floor(percent * rows.count() / 100)
        if filter_field == "total_marks":
            rows = rows.order_by(F("_marks_obtained").desc(nulls_last=True), "pk")[:limit]

        candidates = list(
            rows.values(
                "id",
                "student_id",
                "student__name",
                "student__is_exterminated",
                "_marks_obtained",
                "blind_code",
                blind=Case(When(blind_rounds("round"), then=Value(True)), default=Value(False)),
            )
        )
        if not candidates:
            return Response([])
        blind = candidates[0]["blind"]

        sections = defaultdict(list)
        matching_sections = set()
        marks = Sectional_Marks.objects.filter(section__round_id=round_id)
        for pk, student, section, name, score in marks.values_list(
            "pk", "student_id", "section_id", "section__name", "marks"
        ):
            sections[student].append((pk, section, name, score))
            if name == filter_field:
                matching_sections.add(section)

        # Rank all marks in each matching section, even when sections share a name.
        selected = set()
        if matching_sections:
            top = Q()
            for section in matching_sections:
                ranked = Sectional_Marks.objects.filter(section_id=section).order_by(
                    F("marks").desc(nulls_last=True), "pk"
                )
                top |= Q(pk__in=ranked.values("pk")[:limit])
            selected = set(Sectional_Marks.objects.filter(top).values_list("pk", flat=True))

        # Question filters currently keep everyone. Changing that belongs to #2.
        questions = defaultdict(dict)
        mark_ids = defaultdict(dict)
        scores = Question_Status.objects.filter(question__section__round_id=round_id)
        for pk, student, section, question, score in scores.values_list(
            "pk", "student_id", "question__section_id", "question_id", "marks"
        ):
            questions[student, section][question] = score
            mark_ids[student][question] = pk

        data = []
        for row in candidates:
            student = row["student_id"]
            if blind:
                # The grid saves marks by their own ids, as it can't look them up by candidate.
                result = {"candidate_code": row["blind_code"], "mark_ids": mark_ids[student]}
            else:
                result = {
                    "id": row["id"],
                    "student_name": row["student__name"],
                    "student_id": student,
                    "is_exterminated": row["student__is_exterminated"],
                }
            result["total_marks"] = row["_marks_obtained"]
            include = True
            for pk, section, name, score in sections[student]:
                result[name] = score
                if name == filter_field:
                    include = pk in selected
                result.update(questions[student, section])
            if include:
                data.append(result)
        if blind:
            # Not in the candidates' order, which would show whose code is whose.
            data.sort(key=lambda result: result["candidate_code"])

        return Response(data)

    @action(
        methods=["GET"],
        detail=False,
        url_name="get_projects_by_round",
        url_path="get_projects_by_round/(?P<round_id>\d+)",
    )
    def get_projects_by_round(self, request, round_id):
        finalData = []
        round_filtered_objects = self.rows_with_visible_marks(round_id)
        round_data = RoundInfoSerializer(round_filtered_objects, many=True, context={"request": request})
        for round in round_data.data:
            section_data = {}
            sectional_marks = Sectional_Marks.objects.select_related("section__round").filter(
                section__round=round_id, student=round["student"]["id"]
            )
            sectionSerializer = SectionalMarksSerializer(sectional_marks, many=True)
            section_data["id"] = round["id"]
            section_data["student_name"] = round["student"]["name"]
            section_data["student_id"] = round["student"]["id"]
            section_data["is_exterminated"] = round["student"]["is_exterminated"]
            section_data["submission_link"] = round["submission_link"]
            if round["panel"] is not None:
                section_data["panel"] = round["panel"]["location"]
            if "_marks_obtained" in round:
                section_data["total_marks"] = round["_marks_obtained"]
                for section in sectionSerializer.data:
                    section_data[section["section"]["name"]] = section["marks"]
            finalData.append(section_data)

        return Response(finalData)

    def update(self, request, pk, *args, **kwargs):
        object = self.get_object()
        if is_blind(object.round) and ("round" in request.data or "student" in request.data):
            raise ValidationError(
                {"detail": f"Show names in {object.round.name} before moving its candidates."}
            )
        serializer = RoundInfoDefaultSerializer(object, data=request.data, partial=True)

        if serializer.is_valid():
            serializer.save()
        else:
            return Response("wrong parameters")
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            "Panel", {"type": "echo_message", "message": "Comment Changed"}
        )
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        round_info_serializer = RoundInfoDefaultSerializer(instance)
        round_id = round_info_serializer.data["round"]
        student_id = round_info_serializer.data["student"]
        sectional_marks_objects = Sectional_Marks.objects.filter(section__round=round_id, student=student_id)
        question_status_objects = Question_Status.objects.filter(
            question__section__round=round_id, student=student_id
        )
        sectional_marks_objects.delete()
        question_status_objects.delete()
        instance.delete()
        recalculate(round_id)

        return Response(data="successfully deleted")
