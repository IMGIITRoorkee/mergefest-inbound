from rest_framework import viewsets
from mainapp.models import InfoToConvey
from mainapp.serializers.infotoconvey import InfoToConveySerializer
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.permissions import IsAuthenticated
from mainapp.serializers.infotoconvey import InfoToConveyCreateSerializer
from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone


class InfoToConveyViewSet(viewsets.ModelViewSet):
    queryset = InfoToConvey.objects.all()
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ["student", "is_conveyed", "information", "season"]
    ordering_fields = ["student", "is_conveyed", "information"]
    ordering = ["is_conveyed"]
    permission_classes = [IsAuthenticated]
    allowed_method = ["get", "post", "head", "patch", "put"]

    def get_serializer_class(self):
        if self.action == "list":
            return InfoToConveySerializer
        if self.action == "retrieve":
            return InfoToConveySerializer
        return InfoToConveyCreateSerializer

    @action(methods=["POST"], detail=False, url_name="multiple_create/")
    def multiple_create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(methods=["POST"], detail=True, url_name="email", url_path="email")
    def email(self, request, pk=None):
        info = self.get_object()
        recipient = (info.student.email or "").strip()
        if not recipient:
            return Response(
                {"detail": "Candidate has no email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        subject = "IMG Recruitment"
        if info.round_info and info.round_info.time_start:
            scheduled_at = timezone.localtime(info.round_info.time_start).strftime("%d %b %Y, %I:%M %p")
            message = (
                f"Congratulations, you have been {info.information} "
                f"and your next round has been scheduled on {scheduled_at}."
            )
        else:
            message = f"Congratulations, you have been {info.information}."

        send_mail(subject, message, settings.EMAIL_HOST_USER, [recipient])
        return Response({"detail": "Email sent."}, status=status.HTTP_200_OK)
