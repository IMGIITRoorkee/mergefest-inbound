"""The backend of the marking page (#47): mark limits, rubrics, and two markers on one answer."""

import pytest

from mainapp.models import Question, Question_Status, Round_Info, RubricMark, Sectional_Marks

from .conftest import logged_in_client
from .test_permissions import this_season


@pytest.fixture
def meera(seeded):
    """The other 4th year."""
    return logged_in_client("23115002")


@pytest.fixture
def third_year(seeded):
    """Kabir, a 3rd year: sees marks only from older seasons."""
    return logged_in_client("24113003")


def question(name):
    return Question.objects.get(question_name=name, section__round__season=this_season())


def answer_to(name):
    return Question_Status.objects.filter(question=question(name)).first()


def patch(client, answer, **body):
    return client.patch(f"/api/marks/{answer.pk}/", body, format="json")


def put_rubric(client, question, lines):
    return client.put(f"/api/questions/{question.pk}/rubric/", lines, format="json")


# Limits


@pytest.mark.parametrize("marks", [-1, 11, 7.5, "seven"])
def test_marks_outside_the_question_are_refused(fourth_year, marks):
    answer = answer_to("Q1 Reverse words")
    response = patch(fourth_year, answer, marks=marks)
    assert response.status_code == 400
    assert "marks" in response.data
    before = answer.marks
    answer.refresh_from_db()
    assert answer.marks == before
    assert answer.marked_at is None


@pytest.mark.parametrize("marks", [0, 10, None])
def test_marks_inside_the_question_are_saved(fourth_year, marks):
    answer = answer_to("Q1 Reverse words")
    response = patch(fourth_year, answer, marks=marks, comment="Neat")
    assert response.status_code == 200
    assert response.data["marks"] == marks
    assert response.data["marked_by"]["name"] == "Aarav Sharma"
    answer.refresh_from_db()
    assert (answer.marks, answer.comment, answer.marked_by_id) == (marks, "Neat", "23114001")
    assert answer.marked_at is not None


def test_nobody_can_say_someone_else_marked_it(fourth_year):
    answer = answer_to("Q1 Reverse words")
    patch(fourth_year, answer, marks=3, marked_by="23115002", marked_at="2020-01-01T00:00:00Z")
    answer.refresh_from_db()
    assert answer.marked_by_id == "23114001"
    assert answer.marked_at.year != 2020


# Two markers


def test_the_second_save_gets_409_and_overwrites_nothing(fourth_year, meera):
    answer = answer_to("Q1 Reverse words")
    opened = answer.marked_at

    first = patch(fourth_year, answer, marks=7, expected_marked_at=opened)
    second = patch(meera, answer, marks=6, comment="Too long", expected_marked_at=opened)

    assert first.status_code == 200
    assert second.status_code == 409
    assert second.data["saved"]["marks"] == 7
    assert second.data["saved"]["marked_by"]["name"] == "Aarav Sharma"
    answer.refresh_from_db()
    assert (answer.marks, answer.comment, answer.marked_by_id) == (7, None, "23114001")

    # Having seen the 7, Meera can choose to replace it.
    again = patch(meera, answer, marks=6, expected_marked_at=second.data["saved"]["marked_at"])
    assert again.status_code == 200
    answer.refresh_from_db()
    assert (answer.marks, answer.marked_by_id) == (6, "23115002")


def test_a_collision_leaves_rubric_marks_alone(fourth_year, meera):
    answer = answer_to("Q3 Bus timings")
    line = answer.question.rubric.first()
    patch(fourth_year, answer, rubric_marks=[{"line": line.pk, "marks": 4}], expected_marked_at=None)
    response = patch(meera, answer, rubric_marks=[{"line": line.pk, "marks": 1}], expected_marked_at=None)
    assert response.status_code == 409
    assert response.data["saved"]["rubric_marks"] == [{"line": line.pk, "marks": 4}]
    assert RubricMark.objects.get(answer=answer).marks == 4


def test_saving_without_expected_marked_at_still_works(fourth_year, meera):
    """The marks grid on the season page doesn't send it."""
    answer = answer_to("Q1 Reverse words")
    patch(fourth_year, answer, marks=7)
    assert patch(meera, answer, marks=6).status_code == 200


# Marking with a rubric


def test_rubric_lines_add_up_to_the_mark_and_the_totals(fourth_year):
    answer = answer_to("Q3 Bus timings")
    lines = list(answer.question.rubric.all())
    rows = [{"line": line.pk, "marks": marks} for line, marks in zip(lines, [4, 0, 2])]

    response = patch(fourth_year, answer, rubric_marks=rows)

    assert response.status_code == 200
    assert response.data["marks"] == 6
    assert response.data["rubric_marks"] == rows
    section = answer.question.section
    in_section = Question_Status.objects.filter(student=answer.student, question__section=section)
    assert Sectional_Marks.objects.get(student=answer.student, section=section).marks == sum(
        in_section.values_list("marks", flat=True)
    )
    in_round = Question_Status.objects.filter(student=answer.student, question__section__round=section.round)
    assert Round_Info.objects.get(student=answer.student, round=section.round)._marks_obtained == sum(
        in_round.values_list("marks", flat=True)
    )


def test_an_answer_with_every_line_cleared_is_unmarked_not_0(fourth_year):
    answer = answer_to("Q3 Bus timings")
    line = answer.question.rubric.first()
    patch(fourth_year, answer, rubric_marks=[{"line": line.pk, "marks": 0}])
    answer.refresh_from_db()
    assert answer.marks == 0
    patch(fourth_year, answer, rubric_marks=[{"line": line.pk, "marks": None}])
    answer.refresh_from_db()
    assert answer.marks is None


def test_bad_rubric_marks_are_refused(fourth_year):
    answer = answer_to("Q3 Bus timings")
    line = answer.question.rubric.first()
    too_many = [{"line": line.pk, "marks": line.max_marks + 1}]
    assert patch(fourth_year, answer, rubric_marks=too_many).status_code == 400
    fine = [{"line": line.pk, "marks": 1}]
    assert patch(fourth_year, answer_to("Q1 Reverse words"), rubric_marks=fine).status_code == 400
    assert patch(fourth_year, answer, rubric_marks=fine, marks=5).status_code == 400
    assert not RubricMark.objects.exists()


def test_typing_a_total_over_a_rubric_clears_its_lines(fourth_year):
    answer = answer_to("Q3 Bus timings")
    line = answer.question.rubric.first()
    patch(fourth_year, answer, rubric_marks=[{"line": line.pk, "marks": 4}])
    assert patch(fourth_year, answer, marks=9).data["rubric_marks"] == []


# Writing a rubric


def test_a_rubric_must_add_up_to_max_marks(fourth_year):
    q = question("Q1 Reverse words")
    response = put_rubric(fourth_year, q, [{"text": "Works", "max_marks": 6}])
    assert response.status_code == 400
    assert response.data["detail"] == "The lines add up to 6, but the question is out of 10."
    assert not q.rubric.exists()

    lines = [{"text": "Works", "max_marks": 6}, {"text": "Reads well", "max_marks": 4}]
    response = put_rubric(fourth_year, q, lines)
    assert response.status_code == 200
    assert [(line["text"], line["max_marks"]) for line in response.data["rubric"]] == [
        ("Works", 6),
        ("Reads well", 4),
    ]


def test_max_marks_cannot_drift_from_the_rubric(fourth_year):
    q = question("Q3 Bus timings")
    url = f"/api/questions/{q.pk}/"
    assert fourth_year.patch(url, {"max_marks": 12}, format="json").status_code == 400
    assert fourth_year.patch(url, {"max_marks": 10}, format="json").status_code == 200


def test_a_rubric_in_use_can_be_reworded_or_removed_but_not_reweighted(fourth_year):
    answer = answer_to("Q3 Bus timings")
    q = answer.question
    lines = [{"id": line.pk, "text": line.text, "max_marks": line.max_marks} for line in q.rubric.all()]
    patch(fourth_year, answer, rubric_marks=[{"line": lines[0]["id"], "marks": 4}])

    reworded = [{**line, "text": line["text"] + "!"} for line in reversed(lines)]
    response = put_rubric(fourth_year, q, reworded)
    assert response.status_code == 200
    assert [line["id"] for line in response.data["rubric"]] == [line["id"] for line in reworded]
    assert RubricMark.objects.get(answer=answer).marks == 4

    reweighted = [{**lines[0], "max_marks": 3}, {**lines[1], "max_marks": 4}, lines[2]]
    assert put_rubric(fourth_year, q, reweighted).status_code == 400

    assert put_rubric(fourth_year, q, []).status_code == 200
    answer.refresh_from_db()
    assert answer.marks == 4


def test_a_rubric_cannot_take_another_questions_line(fourth_year):
    line = question("Q3 Bus timings").rubric.first()
    q = question("Q1 Reverse words")
    assert put_rubric(fourth_year, q, [{"id": line.pk, "text": "x", "max_marks": 10}]).status_code == 400


def test_3rd_years_cannot_write_a_rubric_for_marks_they_cannot_see(third_year):
    q3 = question("Q3 Bus timings")
    before = list(q3.rubric.values_list("text", "max_marks"))
    response = put_rubric(third_year, q3, [{"text": "Anything", "max_marks": q3.max_marks}])
    assert response.status_code == 403
    assert list(q3.rubric.values_list("text", "max_marks")) == before


def test_3rd_years_can_write_a_rubric_for_marks_they_can_see(third_year):
    q3 = question("Q3 Bus timings")
    season = q3.section.round.season
    season.session = this_season().session - 2
    season.save(update_fields=["session"])
    response = put_rubric(third_year, q3, [])
    assert response.status_code == 200


def test_2nd_years_cannot_write_a_rubric(second_year):
    assert put_rubric(second_year, question("Q1 Reverse words"), []).status_code == 403


# The queue


def test_the_queue_has_everything_the_page_shows(fourth_year, django_assert_max_num_queries):
    answer = answer_to("Q3 Bus timings")
    link = "https://github.com/example/bus-timings"
    Round_Info.objects.filter(student=answer.student, round=answer.question.section.round).update(
        submission_link=link
    )
    patch(fourth_year, answer, marks=5, comment="Sorts by start time")

    with django_assert_max_num_queries(8):
        response = fourth_year.get(f"/api/marks/get_status_by_question/{answer.question_id}/")

    row = next(row for row in response.data["checked"] if row["id"] == answer.pk)
    assert row["submission_link"] == link
    assert row["comment"] == "Sorts by start time"
    assert row["marked_by"]["name"] == "Aarav Sharma"
    assert [line["max_marks"] for line in row["question"]["rubric"]] == [4, 3, 3]


# Blind rounds (#49)


def test_a_blind_round_sends_the_marking_page_a_code_and_nothing_that_names_anyone(fourth_year):
    answer = answer_to("Q3 Bus timings")
    round_ = answer.question.section.round
    Round_Info.objects.filter(round=round_).update(submission_link="https://github.com/example/bus")
    url = f"/api/rounds/{round_.pk}/"
    assert fourth_year.patch(url, {"blind_marking": True}, format="json").status_code == 200

    queue = fourth_year.get(f"/api/marks/get_status_by_question/{answer.question_id}/").data
    for row in queue["checked"] + queue["unchecked"]:
        assert row["candidate_code"]
        assert "student" not in row
        assert "submission_link" not in row

    saved = patch(fourth_year, answer, marks=3, expected_marked_at=None)
    assert saved.status_code == 200
    assert "student" not in saved.data
    collided = patch(fourth_year, answer, marks=4, expected_marked_at=None)
    assert collided.status_code == 409
    assert "student" not in collided.data["saved"]
