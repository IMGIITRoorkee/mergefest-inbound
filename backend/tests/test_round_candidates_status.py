import json

import pytest
from rest_framework.renderers import JSONRenderer

from mainapp.models import Question_Status, Round_Info, Sectional_Marks, Waitlist
from mainapp.serializers.round_info import RoundInfoDefaultSerializer


ROUND_CANDIDATES = "/api/round_candidates/"
ELIMINATED_MESSAGE = "An eliminated candidate cannot be added to a round."


@pytest.fixture
def waiting_payloads(seeded):
    return list(Waitlist.objects.order_by("pk").values("student", "round")[:2])


@pytest.mark.parametrize("bulk", [False, True])
@pytest.mark.parametrize("bad_field", ["missing_student", "unknown_student", "unknown_round"])
def test_create_returns_serializer_errors(fourth_year, waiting_payloads, bulk, bad_field):
    valid, invalid = waiting_payloads
    field = bad_field.split("_")[1]
    if bad_field == "missing_student":
        del invalid[field]
    else:
        invalid[field] = 999999

    if bulk:
        response = fourth_year.post(f"{ROUND_CANDIDATES}multiple_create/", [valid, invalid], format="json")
    else:
        response = fourth_year.post(ROUND_CANDIDATES, invalid, format="json")

    assert response.status_code == 400
    expected = RoundInfoDefaultSerializer(data=invalid)
    assert not expected.is_valid()
    assert field in expected.errors
    if bulk:
        expected = RoundInfoDefaultSerializer(data=[valid, invalid], many=True)
        assert not expected.is_valid()
    assert response.json() == json.loads(JSONRenderer().render(expected.errors))
    assert not Round_Info.objects.filter(**valid).exists()


@pytest.mark.parametrize("bulk", [False, True])
def test_create_rejects_eliminated_candidate(fourth_year, waiting_payloads, bulk):
    valid, eliminated = waiting_payloads
    entry = Waitlist.objects.get(student=eliminated["student"], round=eliminated["round"])
    entry.student.is_exterminated = True
    entry.student.save(update_fields=["is_exterminated"])

    if bulk:
        response = fourth_year.post(f"{ROUND_CANDIDATES}multiple_create/", [valid, eliminated], format="json")
    else:
        response = fourth_year.post(ROUND_CANDIDATES, eliminated, format="json")

    assert response.status_code == 400
    expected = {"detail": ELIMINATED_MESSAGE}
    if bulk:
        serializer = RoundInfoDefaultSerializer(data=[valid, eliminated], many=True)
        assert not serializer.is_valid()
        expected = json.loads(JSONRenderer().render(serializer.errors))
        error = expected[1] if isinstance(expected, list) else expected["1"]
        assert error == {"detail": [ELIMINATED_MESSAGE]}
    assert response.json() == expected
    assert not Round_Info.objects.filter(**valid).exists()
    assert not Round_Info.objects.filter(**eliminated).exists()


def test_bulk_create_rejects_duplicate_rows(fourth_year, waiting_payloads):
    payload = waiting_payloads[0]
    response = fourth_year.post(f"{ROUND_CANDIDATES}multiple_create/", [payload, payload], format="json")

    assert response.status_code == 400
    assert response.json()["non_field_errors"]
    assert not Round_Info.objects.filter(**payload).exists()


@pytest.mark.parametrize("bulk", [False, True])
def test_successful_create_returns_round_result_json(fourth_year, waiting_payloads, bulk):
    if bulk:
        response = fourth_year.post(f"{ROUND_CANDIDATES}multiple_create/", waiting_payloads, format="json")
    else:
        response = fourth_year.post(ROUND_CANDIDATES, waiting_payloads[0], format="json")

    assert response.status_code == 201
    results = response.json() if bulk else [response.json()]
    payloads = waiting_payloads if bulk else waiting_payloads[:1]
    assert len(results) == len(payloads)
    for result, payload in zip(results, payloads):
        row = Round_Info.objects.get(**payload)
        # The create response serializes the instance before it is refreshed with recalculated marks.
        row._marks_obtained = Round_Info._meta.get_field("_marks_obtained").get_default()
        assert result == RoundInfoDefaultSerializer(row).data


def test_patch_returns_serializer_errors(fourth_year):
    row = Round_Info.objects.order_by("pk").first()
    payload = {"round": 999999}
    response = fourth_year.patch(f"{ROUND_CANDIDATES}{row.pk}/", payload, format="json")

    assert response.status_code == 400
    expected = RoundInfoDefaultSerializer(row, data=payload, partial=True)
    assert not expected.is_valid()
    assert "round" in expected.errors
    assert response.json() == expected.errors


def test_successful_patch_can_still_edit_eliminated_candidate_remarks(fourth_year):
    row = Round_Info.objects.filter(student__is_exterminated=True).order_by("pk").first()
    response = fourth_year.patch(f"{ROUND_CANDIDATES}{row.pk}/", {"remarks": "Test note"}, format="json")

    assert response.status_code == 200
    row.refresh_from_db()
    assert row.remarks == "Test note"
    assert response.json() == RoundInfoDefaultSerializer(row).data


def test_delete_returns_empty_204_and_removes_marks(fourth_year):
    row = Round_Info.objects.order_by("pk").first()
    sections = Sectional_Marks.objects.filter(student=row.student_id, section__round=row.round_id)
    questions = Question_Status.objects.filter(student=row.student_id, question__section__round=row.round_id)
    assert sections.exists()
    assert questions.exists()

    response = fourth_year.delete(f"{ROUND_CANDIDATES}{row.pk}/")

    assert response.status_code == 204
    assert response.content == b""
    assert not Round_Info.objects.filter(pk=row.pk).exists()
    assert not sections.exists()
    assert not questions.exists()
