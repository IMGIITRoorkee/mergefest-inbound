"""Issue #49: while a round is marked blind, no response has its marks and a candidate's name or id together."""

import json

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from mainapp.models import Candidate, Question, Question_Status, Round, Round_Info, Sectional_Marks, User


@pytest.fixture
def third_year(seeded):
    client = APIClient()
    client.force_login(User.objects.get(username="24113003"))
    return client


@pytest.fixture
def test_round(seeded):
    return Round.objects.get(season__session=timezone.now().year, season__season_type="developer", type="T")


@pytest.fixture
def blind_round(fourth_year, test_round):
    switch(fourth_year, test_round, True)
    test_round.refresh_from_db()
    return test_round


def switch(client, rnd, on):
    response = client.patch(f"/api/rounds/{rnd.pk}/", {"blind_marking": on}, format="json")
    assert response.status_code == 200
    return response


def codes(rnd):
    return dict(Round_Info.objects.filter(round=rnd).values_list("student", "blind_code"))


def marks_requests(rnd):
    """Every way to read a round's marks, as (method, url, body)."""
    answer = Question_Status.objects.filter(question__section__round=rnd, marks__isnull=False).first()
    section_marks = Sectional_Marks.objects.filter(section__round=rnd).first()
    question, section, student = answer.question_id, section_marks.section_id, answer.student_id
    grid = f"/api/round_candidates/get_marks_by_round/{rnd.pk}/?percent"
    return {
        "marking page": ("get", f"/api/marks/get_status_by_question/{question}/", None),
        "marks": ("get", f"/api/marks/?question={question}", None),
        "one mark": ("get", f"/api/marks/{answer.pk}/", None),
        "changed mark": ("patch", f"/api/marks/{answer.pk}/", {"marks": 7}),
        "section marks": ("get", f"/api/sectional_marks/?section={section}", None),
        "one section mark": ("get", f"/api/sectional_marks/{section_marks.pk}/", None),
        "changed section mark": ("patch", f"/api/sectional_marks/{section_marks.pk}/", {"comment": "ok"}),
        "grid": ("get", f"{grid}=100", None),
        "grid, top half": ("get", f"{grid}=50&filter-field=total_marks", None),
        "grid summary": ("get", f"{grid}=100&summary=1", None),
        "grid summary, top half": ("get", f"{grid}=50&summary=1&filter-field=total_marks", None),
        "marks of a candidate": ("get", f"/api/marks/?student={student}&question={question}", None),
        "section marks of a candidate": (
            "get",
            f"/api/sectional_marks/?student={student}&section__round={rnd.pk}",
            None,
        ),
        "answers of a candidate": (
            "post",
            "/api/marks/multiple_retrieve/",
            {"studentId": student, "questions": [{"id": question}]},
        ),
    }


ASKS_FOR_A_CANDIDATE = {"marks of a candidate", "section marks of a candidate", "answers of a candidate"}
NAMES = [
    "marking page",
    "marks",
    "one mark",
    "changed mark",
    "section marks",
    "one section mark",
    "changed section mark",
    "grid",
    "grid, top half",
    "grid summary",
    "grid summary, top half",
    *sorted(ASKS_FOR_A_CANDIDATE),
]


def send(client, request):
    method, url, body = request
    response = getattr(client, method)(url, body, format="json")
    assert response.status_code == 200
    return response


def keys(data):
    """Every key anywhere in a JSON response."""
    if isinstance(data, dict):
        return set(data).union(*(keys(value) for value in data.values()))
    if isinstance(data, list):
        return set().union(*(keys(value) for value in data))
    return set()


@pytest.mark.parametrize("name", NAMES)
def test_marks_come_without_names_or_ids(fourth_year, blind_round, name):
    data = send(fourth_year, marks_requests(blind_round)[name]).json()

    if name in ASKS_FOR_A_CANDIDATE:
        assert data in ([], [[]])
        return
    assert "candidate_code" in keys(data)
    assert not keys(data) & {"student", "student_id", "student_name", "blind_code", "is_exterminated"}
    text = json.dumps(data)
    for candidate in Candidate.objects.filter(round_student_info__round=blind_round):
        assert candidate.name not in text


@pytest.mark.parametrize("name", NAMES)
def test_nothing_changes_while_it_is_off(fourth_year, test_round, name):
    data = send(fourth_year, marks_requests(test_round)[name]).json()
    assert keys(data) & {"student", "student_id"}
    assert not keys(data) & {"candidate_code", "blind_code", "mark_ids"}


@pytest.mark.parametrize("url", ["marks", "sectional_marks"])
def test_the_browsable_api_has_no_names_either(fourth_year, blind_round, url):
    """Its edit form has a list of candidates with this row's one selected."""
    model, path = {
        "marks": (Question_Status, "question__section__round"),
        "sectional_marks": (Sectional_Marks, "section__round"),
    }[url]
    row = model.objects.filter(**{path: blind_round}).first()
    page = fourth_year.get(f"/api/{url}/{row.pk}/", HTTP_ACCEPT="text/html").content.decode()
    assert "candidate_code" in page
    assert row.student.name not in page


@pytest.mark.parametrize(
    "url", ["marks/?question={question}&ordering=student", "sectional_marks/?section={section}"]
)
def test_rows_are_not_in_the_candidates_order(fourth_year, blind_round, url):
    question = Question.objects.filter(section__round=blind_round).first()
    rows = fourth_year.get("/api/" + url.format(question=question.pk, section=question.section_id)).json()
    shown = [row["candidate_code"] for row in rows]
    assert len(shown) > 1
    assert shown == sorted(shown)


def test_rows_that_have_names_have_no_marks(fourth_year, blind_round):
    info = Round_Info.objects.filter(round=blind_round, _marks_obtained__isnull=False).first()
    candidate = info.student_id
    responses = [
        fourth_year.get(f"/api/round_candidates/?round={blind_round.pk}"),
        fourth_year.get(f"/api/round_candidates/{info.pk}/"),
        fourth_year.patch(f"/api/round_candidates/{info.pk}/", {"remarks": "ok"}, format="json"),
        fourth_year.get(f"/api/round_candidates/get_projects_by_round/{blind_round.pk}/"),
    ]
    sections = set(blind_round.section_round.values_list("name", flat=True))
    for response in responses:
        assert response.status_code == 200
        assert keys(response.json())
        assert not keys(response.json()) & (
            {"_marks_obtained", "normalized_marks", "total_marks", "blind_code", "candidate_code"} | sections
        )
    # The candidate's other rounds still show their marks.
    others = fourth_year.get(f"/api/round_candidates/?student={candidate}").json()
    assert all(("_marks_obtained" in row) != (row["round"]["id"] == blind_round.pk) for row in others)


def test_round_results_are_not_ranked_by_hidden_marks(fourth_year, blind_round):
    url = f"/api/round_candidates/?round={blind_round.pk}"
    before = [row["id"] for row in fourth_year.get(url).json()]
    last = Round_Info.objects.get(pk=before[-1])
    Round_Info.objects.filter(pk=last.pk).update(_marks_obtained=1000)
    assert [row["id"] for row in fourth_year.get(url).json()] == before


def test_a_mark_can_be_changed_but_not_given_to_someone_else(fourth_year, blind_round):
    answer = Question_Status.objects.filter(question__section__round=blind_round).first()
    student, question = answer.student_id, answer.question_id
    other = Candidate.objects.exclude(pk=student).first()
    other_question = Question.objects.exclude(section__round=blind_round).first()

    fourth_year.patch(
        f"/api/marks/{answer.pk}/",
        {"marks": 3, "student": other.pk, "question": other_question.pk},
        format="json",
    )

    answer.refresh_from_db()
    assert (answer.marks, answer.student_id, answer.question_id) == (3, student, question)


def test_the_grid_has_the_ids_to_save_marks_with(fourth_year, blind_round):
    rows = fourth_year.get(f"/api/round_candidates/get_marks_by_round/{blind_round.pk}/?percent=100").json()
    assert len(rows) == blind_round.round_info.count()
    student_of = {code: student for student, code in codes(blind_round).items()}
    for row in rows:
        for question, mark in row["mark_ids"].items():
            answer = Question_Status.objects.get(pk=mark)
            assert answer.question_id == int(question)
            assert answer.student_id == student_of[row["candidate_code"]]


def test_the_grid_summary_only_identifies_rows_by_code(fourth_year, blind_round):
    top = blind_round.round_info.order_by("-_marks_obtained").first()
    Candidate.objects.filter(pk=top.student_id).update(is_exterminated=True)
    url = f"/api/round_candidates/get_marks_by_round/{blind_round.pk}/?summary=1&percent=100"
    grid = fourth_year.get(url).json()
    student_of = {code: student for student, code in codes(blind_round).items()}
    shown = [row["candidate_code"] for row in grid["rows"]]
    assert shown == sorted(student_of)
    # An eliminated candidate stays in the cut, or its missing code would say who it is.
    assert grid["cut"]["ids"][0] == codes(blind_round)[top.student_id]
    assert set(grid["cut"]["ids"] + grid["cut"]["edge"]) <= set(shown)
    for row in grid["rows"]:
        assert set(row) & {"id", "records", "in_next_round", "panel", "submission_link"} == set()
        for field, mark in row["mark_ids"].items():
            model = Question_Status if field.startswith("q") else Sectional_Marks
            assert model.objects.get(pk=mark).student_id == student_of[row["candidate_code"]]


def test_codes_are_unique_random_and_stay_the_same(fourth_year, blind_round):
    first = codes(blind_round)
    assert None not in first.values()
    assert len(set(first.values())) == len(first)
    in_candidate_order = [first[student] for student in sorted(first)]
    assert in_candidate_order != sorted(in_candidate_order)

    new = Candidate.objects.filter(season=blind_round.season).exclude(pk__in=first).first()
    if new is None:
        new = Candidate.objects.create(name="New Person", season=blind_round.season, candidate_from="T")
    response = fourth_year.post(
        "/api/round_candidates/multiple_create/",
        [{"student": new.pk, "round": blind_round.pk}],
        format="json",
    )
    assert response.status_code == 201
    switch(fourth_year, blind_round, False)
    switch(fourth_year, blind_round, True)

    second = codes(blind_round)
    assert second.pop(new.pk) not in (None, *first.values())
    assert second == first


def test_each_round_has_its_own_codes(fourth_year, blind_round):
    candidates = list(codes(blind_round))
    other = Round.objects.create(name="Second test", type="T", season=blind_round.season)
    for student in candidates:
        Round_Info.objects.create(round=other, student_id=student)
    switch(fourth_year, other, True)
    assert codes(other) != codes(blind_round)


def test_codes_get_longer_for_a_big_round(blind_round):
    season = blind_round.season
    rnd = Round.objects.create(name="Big test", type="T", season=season)
    people = Candidate.objects.bulk_create(
        Candidate(name=f"Person {n}", season=season, candidate_from="T") for n in range(1000)
    )
    Round_Info.objects.bulk_create(Round_Info(round=rnd, student=person) for person in people)
    rnd.assign_blind_codes()
    assert len(set(codes(rnd).values()) - {None}) == 1000


def test_only_4th_years_can_switch_it(fourth_year, third_year, second_year, test_round):
    url = f"/api/rounds/{test_round.pk}/"
    for client in (third_year, second_year):
        assert client.patch(url, {"blind_marking": True}, format="json").status_code == 403
    new = {"name": "Test 2", "type": "T", "season": test_round.season_id, "blind_marking": True}
    assert third_year.post("/api/rounds/", new, format="json").status_code == 403
    switch(fourth_year, test_round, True)
    assert third_year.patch(url, {"blind_marking": False}, format="json").status_code == 403
    assert third_year.patch(url, {"name": "Test"}, format="json").status_code == 200
    test_round.refresh_from_db()
    assert test_round.blind_marking


@pytest.mark.parametrize("round_type", ["IT", "IH", "P"])
def test_only_test_rounds_can_be_blind(fourth_year, blind_round, round_type):
    other = Round.objects.create(name="Not a test", type=round_type, season=blind_round.season)
    response = fourth_year.patch(f"/api/rounds/{other.pk}/", {"blind_marking": True}, format="json")
    assert response.status_code == 400
    # Nor can a blind round turn into another type, which would show its names.
    response = fourth_year.patch(f"/api/rounds/{blind_round.pk}/", {"type": round_type}, format="json")
    assert response.status_code == 400


def test_names_come_back(fourth_year, blind_round):
    switch(fourth_year, blind_round, False)
    rows = fourth_year.get(f"/api/round_candidates/get_marks_by_round/{blind_round.pk}/?percent=100").json()
    names = set(
        Candidate.objects.filter(round_student_info__round=blind_round).values_list("name", flat=True)
    )
    assert {row["student_name"] for row in rows} == names
    assert "candidate_code" not in keys(rows)


def test_the_code_list_is_for_4th_years(fourth_year, third_year, second_year, blind_round):
    url = f"/api/rounds/{blind_round.pk}/blind_codes/"
    for client in (third_year, second_year, APIClient()):
        assert client.get(url).status_code == 403
    rows = fourth_year.get(url).json()
    assert {row["candidate_code"]: row["student_name"] for row in rows} == {
        info.blind_code: info.student.name for info in blind_round.round_info.select_related("student")
    }
    assert set(rows[0]) == {"candidate_code", "student_name", "enrollment_number"}


@pytest.mark.parametrize("path", ["", "multiple_create/"])
def test_candidates_cannot_move_on_until_names_are_shown(fourth_year, blind_round, path):
    interview = Round.objects.get(season=blind_round.season, type="IT")
    info = (
        blind_round.round_info.filter(student__is_exterminated=False)
        .exclude(student__round_student_info__round=interview)
        .first()
    )
    row = {"student": info.student_id, "round": interview.pk}
    move = {"path": f"/api/round_candidates/{path}", "data": [row] if path else row, "format": "json"}

    response = fourth_year.post(**move)
    assert response.status_code == 400
    assert response.json() == {"detail": "Show names in Written test before moving its candidates."}
    assert not Round_Info.objects.filter(**row).exists()
    moved = fourth_year.patch(f"/api/round_candidates/{info.pk}/", {"round": interview.pk}, format="json")
    assert moved.status_code == 400

    switch(fourth_year, blind_round, False)
    assert fourth_year.post(**move).status_code == 201


def test_a_question_added_to_a_blind_round_gets_a_row_for_everyone(fourth_year, blind_round):
    section = blind_round.section_round.first()
    response = fourth_year.post(
        "/api/questions/",
        {"question_name": "Q7", "question_text": "?", "section": section.pk, "max_marks": 5},
        format="json",
    )
    assert response.status_code == 201
    assert Question_Status.objects.filter(question=response.json()["id"]).count() == len(codes(blind_round))
