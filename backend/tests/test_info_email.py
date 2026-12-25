from datetime import datetime, timezone as dt_timezone

from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from mainapp.models import InfoToConvey


def test_send_email_uses_server_data_and_ignores_request_body(fourth_year, settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    info = InfoToConvey.objects.select_related("student", "round_info").first()
    info.student.email = "candidate@example.com"
    info.student.save(update_fields=["email"])
    info.round_info.time_start = datetime(2026, 12, 25, 10, 30, tzinfo=dt_timezone.utc)
    info.round_info.save(update_fields=["time_start"])

    response = fourth_year.post(
        f"/api/info/{info.id}/email/",
        {"data": {"email": "attacker@example.com", "information": "spoofed"}},
        format="json",
    )

    assert response.status_code == 200
    assert len(mail.outbox) == 1
    sent = mail.outbox[0]
    expected_time = timezone.localtime(info.round_info.time_start).strftime("%d %b %Y, %I:%M %p")
    assert sent.to == ["candidate@example.com"]
    assert info.information in sent.body
    assert expected_time in sent.body
    assert "spoofed" not in sent.body


def test_send_email_handles_missing_time_start(fourth_year, settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    info = InfoToConvey.objects.select_related("student", "round_info").first()
    info.student.email = "candidate@example.com"
    info.student.save(update_fields=["email"])
    info.round_info.time_start = None
    info.round_info.save(update_fields=["time_start"])

    response = fourth_year.post(f"/api/info/{info.id}/email/")

    assert response.status_code == 200
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["candidate@example.com"]
    assert info.information in mail.outbox[0].body


def test_send_email_rejects_candidate_without_email(fourth_year, settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    info = InfoToConvey.objects.select_related("student").first()
    info.student.email = ""
    info.student.save(update_fields=["email"])

    response = fourth_year.post(f"/api/info/{info.id}/email/")

    assert response.status_code == 400
    assert len(mail.outbox) == 0


def test_send_email_requires_authentication(seeded):
    info = InfoToConvey.objects.first()
    response = APIClient().post(f"/api/info/{info.id}/email/")
    assert response.status_code == 403
