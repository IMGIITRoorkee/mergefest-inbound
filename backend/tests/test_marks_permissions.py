import pytest

from mainapp.models import Candidate, Question, Question_Status, Round_Info, Section, Sectional_Marks

from .conftest import logged_in_client
from .test_permissions import old_season, this_season


@pytest.fixture(params=["marks", "sectional_marks"])
def endpoint(request):
    if request.param == "marks":
        return "/api/marks/", "question", Question_Status, "question__section__round__season"
    return "/api/sectional_marks/", "section", Sectional_Marks, "section__round__season"


def create_body(field, season):
    if field == "question":
        target = Question.objects.filter(section__round__season=season).first()
    else:
        target = Section.objects.filter(round__season=season).first()
    candidate = Candidate.objects.create(name="Test candidate", season=season, candidate_from="T")
    return {field: target.pk, "student": candidate.pk, "marks": 7}


def existing_mark(endpoint, season):
    _, _, model, season_filter = endpoint
    rows = model.objects.filter(**{season_filter: season})
    if model is Sectional_Marks:
        rows = rows.filter(section__question_section__isnull=True)
    return rows.first()


@pytest.mark.parametrize("bulk", [False, True], ids=["single", "bulk"])
@pytest.mark.parametrize(
    "username,season_for,expected",
    [
        ("24113003", this_season, 403),
        ("24113003", old_season, 201),
        ("23114001", this_season, 201),
    ],
    ids=["third-year-current", "third-year-old", "fourth-year-current"],
)
def test_create_marks(seeded, endpoint, bulk, username, season_for, expected):
    url, field, model, _ = endpoint
    body = create_body(field, season_for())
    client = logged_in_client(username)
    if bulk:
        response = client.post(f"{url}multiple_create/", [body], format="json")
    else:
        response = client.post(url, body, format="json")

    assert response.status_code == expected
    rows = model.objects.filter(**{field: body[field], "student": body["student"]})
    assert list(rows.values_list("marks", flat=True)) == ([7] if expected == 201 else [])


def test_mixed_season_bulk_create_saves_nothing(seeded, endpoint):
    url, field, model, _ = endpoint
    allowed = create_body(field, old_season())
    restricted = create_body(field, this_season())

    response = logged_in_client("24113003").post(
        f"{url}multiple_create/", [allowed, restricted], format="json"
    )

    assert response.status_code == 403
    assert not model.objects.filter(student_id__in=[allowed["student"], restricted["student"]]).exists()


def test_third_year_cannot_move_old_mark_into_current_season(seeded, endpoint):
    url, field, _, _ = endpoint
    row = existing_mark(endpoint, old_season())
    original = (getattr(row, f"{field}_id"), row.student_id, row.marks)
    totals = Round_Info.objects.order_by("pk").values_list("_marks_obtained", "normalized_marks")
    original_totals = list(totals)
    body = create_body(field, this_season())

    response = logged_in_client("24113003").patch(f"{url}{row.pk}/", body, format="json")

    assert response.status_code == 403
    row.refresh_from_db()
    assert (getattr(row, f"{field}_id"), row.student_id, row.marks) == original
    assert list(totals.all()) == original_totals


@pytest.mark.parametrize("relationship", ["target", "student"])
def test_fourth_year_cannot_reassign_a_mark(fourth_year, endpoint, relationship):
    url, field, _, _ = endpoint
    row = existing_mark(endpoint, this_season())
    changed_field = field if relationship == "target" else "student"
    original = (getattr(row, f"{changed_field}_id"), row.marks)
    new_id = create_body(field, old_season())[changed_field]

    response = fourth_year.patch(f"{url}{row.pk}/", {changed_field: new_id, "marks": 7}, format="json")

    assert response.status_code == 400
    row.refresh_from_db()
    assert (getattr(row, f"{changed_field}_id"), row.marks) == original


@pytest.mark.parametrize(
    "username,season_for",
    [("24113003", old_season), ("23114001", this_season)],
    ids=["third-year-old", "fourth-year-current"],
)
def test_authorized_users_can_read_and_edit_marks(seeded, endpoint, username, season_for):
    url, _, _, _ = endpoint
    row = existing_mark(endpoint, season_for())
    detail_url = f"{url}{row.pk}/"
    client = logged_in_client(username)
    marks = (row.marks or 0) + 1

    assert client.get(detail_url).status_code == 200
    assert client.patch(detail_url, {"marks": marks}, format="json").status_code == 200
    row.refresh_from_db()
    assert row.marks == marks


def test_invalid_marks_update_returns_400(fourth_year, endpoint):
    url, _, _, _ = endpoint
    row = existing_mark(endpoint, this_season())
    original = row.marks

    response = fourth_year.patch(f"{url}{row.pk}/", {"marks": "invalid"}, format="json")

    assert response.status_code == 400
    row.refresh_from_db()
    assert row.marks == original
