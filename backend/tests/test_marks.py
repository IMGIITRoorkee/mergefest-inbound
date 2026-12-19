import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from rest_framework.test import APIClient

from mainapp.models import Question_Status, Round_Info, Sectional_Marks, User


def unmarked_answer_with_unmarked_siblings():
    """An answer whose candidate has other unmarked answers in the same section."""
    for answer in Question_Status.objects.filter(marks__isnull=True).select_related("question"):
        siblings = Question_Status.objects.filter(
            student=answer.student_id, question__section=answer.question.section_id, marks__isnull=True
        ).exclude(pk=answer.pk)
        if siblings.exists():
            return answer
    raise AssertionError("the seed has no candidate with two unmarked answers in one section")


def test_marking_one_answer_while_others_are_unmarked(fourth_year):
    answer = unmarked_answer_with_unmarked_siblings()
    section = answer.question.section

    response = fourth_year.patch(f"/api/marks/{answer.pk}/", {"marks": 4}, format="json")

    assert response.status_code == 200
    section_marks = Sectional_Marks.objects.get(student=answer.student_id, section=section)
    assert section_marks.marks == 4
    round_info = Round_Info.objects.get(student=answer.student_id, round=section.round_id)
    assert round_info._marks_obtained == 4


def expected_z_scores(marks):
    """z = (marks - mean) / SD over the marked rows; unmarked rows have no z-score."""
    marked = [m for m in marks if m is not None]
    mean = sum(marked) / len(marked)
    sd = (sum((m - mean) ** 2 for m in marked) / len(marked)) ** 0.5
    return [None if m is None else (m - mean) / sd if sd else 0 for m in marks]


def marked_answer():
    return Question_Status.objects.filter(marks__isnull=False).select_related("question__section").first()


def test_marking_updates_every_z_score_in_the_section_and_round(fourth_year):
    answer = marked_answer()
    section = answer.question.section

    fourth_year.patch(f"/api/marks/{answer.pk}/", {"marks": answer.marks + 1}, format="json")

    rows = list(Sectional_Marks.objects.filter(section=section).order_by("pk"))
    for row, z in zip(rows, expected_z_scores([r.marks for r in rows])):
        assert row.normalized_marks == (None if z is None else pytest.approx(z))
    infos = list(Round_Info.objects.filter(round=section.round_id).order_by("pk"))
    for info, z in zip(infos, expected_z_scores([i._marks_obtained for i in infos])):
        assert info.normalized_marks == (None if z is None else pytest.approx(z))


def test_marking_one_answer_takes_under_10_queries(seeded, django_assert_max_num_queries):
    # force_authenticate skips the session and user lookups every request makes, so this counts the marking.
    client = APIClient()
    client.force_authenticate(User.objects.get(username="23114001"))
    answer = marked_answer()
    with django_assert_max_num_queries(9):
        response = client.patch(f"/api/marks/{answer.pk}/", {"marks": answer.marks}, format="json")
    assert response.status_code == 200


@pytest.mark.parametrize("view", ["get_marks_by_round", "get_projects_by_round"])
def test_reading_the_marks_table_writes_nothing(fourth_year, view):
    with CaptureQueriesContext(connection) as queries:
        response = fourth_year.get(f"/api/round_candidates/{view}/1/", {"percent": 100})
    assert response.status_code == 200
    writes = [q["sql"] for q in queries if not q["sql"].lstrip().upper().startswith("SELECT")]
    assert writes == []


def test_section_marks_without_questions_count_towards_the_round(fourth_year):
    """Interview and project sections have no questions: their marks are typed in directly."""
    row = Sectional_Marks.objects.filter(section__question_section__isnull=True, marks__isnull=False).first()
    info = Round_Info.objects.get(student=row.student_id, round=row.section.round_id)
    before = info._marks_obtained

    response = fourth_year.patch(f"/api/sectional_marks/{row.pk}/", {"marks": row.marks + 1}, format="json")

    assert response.status_code == 200
    info.refresh_from_db()
    assert info._marks_obtained == before + 1


def test_deleting_a_question_takes_its_marks_off_the_totals(fourth_year):
    answer = marked_answer()
    section_marks = Sectional_Marks.objects.get(student=answer.student_id, section=answer.question.section)
    before = section_marks.marks

    response = fourth_year.delete(f"/api/questions/{answer.question_id}/")

    assert response.status_code == 200
    section_marks.refresh_from_db()
    assert section_marks.marks == before - answer.marks
