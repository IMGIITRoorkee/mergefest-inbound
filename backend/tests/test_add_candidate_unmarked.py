"""A candidate added to a round starts unmarked: NULL, never 0, whichever way they're added."""

from mainapp.marks import create_empty_marks
from mainapp.models import Question, Question_Status, Round_Info, Section, Sectional_Marks, Waitlist


def waiting_candidates(count):
    """Waitlisted candidates, shortlisted for the interview round but not in it yet."""
    waiting = list(Waitlist.objects.select_related("round").order_by("pk")[:count])
    assert len(waiting) == count, "the seed has too few waitlisted candidates"
    for entry in waiting:
        assert not Round_Info.objects.filter(student=entry.student_id, round=entry.round_id).exists()
    return [(entry.student_id, entry.round_id) for entry in waiting]


def assert_unmarked(fourth_year, student, round_id):
    answers = Question_Status.objects.filter(student=student, question__section__round=round_id)
    sections = Sectional_Marks.objects.filter(student=student, section__round=round_id)
    assert answers.count() == Question.objects.filter(section__round=round_id).count() > 0
    assert sections.count() == Section.objects.filter(round=round_id).count()
    assert list(answers.exclude(marks=None).values_list("marks", flat=True)) == []
    assert list(sections.exclude(marks=None).values_list("marks", flat=True)) == []
    assert Round_Info.objects.get(student=student, round=round_id)._marks_obtained is None

    # The Marking page lists each question's answers as checked or unchecked.
    for question in answers.values_list("question", flat=True):
        response = fourth_year.get(f"/api/marks/get_status_by_question/{question}/")
        assert student in [row["student"]["id"] for row in response.data["unchecked"]]
        assert student not in [row["student"]["id"] for row in response.data["checked"]]


def test_adding_one_candidate_leaves_their_marks_empty(fourth_year):
    [(student, round_id)] = waiting_candidates(1)

    response = fourth_year.post(
        "/api/round_candidates/", {"student": student, "round": round_id}, format="json"
    )

    assert response.status_code == 201
    assert_unmarked(fourth_year, student, round_id)


def test_adding_several_candidates_leaves_their_marks_empty(fourth_year):
    added = waiting_candidates(2)

    response = fourth_year.post(
        "/api/round_candidates/multiple_create/",
        [{"student": student, "round": round_id} for student, round_id in added],
        format="json",
    )

    assert response.status_code == 201
    for student, round_id in added:
        assert_unmarked(fourth_year, student, round_id)


def test_adding_a_candidate_keeps_the_rest_of_the_round(fourth_year):
    """An unmarked newcomer doesn't change anyone else's total or z-score."""
    [(student, round_id)] = waiting_candidates(1)
    before = dict(Round_Info.objects.filter(round=round_id).values_list("pk", "normalized_marks"))

    fourth_year.post("/api/round_candidates/", {"student": student, "round": round_id}, format="json")

    after = dict(
        Round_Info.objects.filter(round=round_id, pk__in=before).values_list("pk", "normalized_marks")
    )
    assert after == before


def test_rows_a_candidate_already_has_are_kept(seeded):
    """Running it for someone already in the round adds nothing and keeps their marks."""
    answer = Question_Status.objects.filter(marks__isnull=False).select_related("question__section").first()
    round_id = answer.question.section.round_id
    before = Question_Status.objects.filter(student=answer.student_id).count()

    create_empty_marks(answer.student_id, round_id)

    assert Question_Status.objects.filter(student=answer.student_id).count() == before
    assert (
        Sectional_Marks.objects.filter(student=answer.student_id, section=answer.question.section).count()
        == 1
    )
    answer.refresh_from_db()
    assert answer.marks is not None
