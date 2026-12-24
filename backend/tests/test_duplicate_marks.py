"""Issue #66: a candidate has one row of marks per question and per section, so no answer counts twice."""

from datetime import timedelta

import pytest
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.utils import timezone
from rest_framework.validators import UniqueTogetherValidator

from mainapp.models import Candidate, Question_Status, Round_Info, RubricMark, Sectional_Marks

BEFORE = ("mainapp", "0034_rubric_and_marked_by")
AFTER = ("mainapp", "0035_unique_marks")


@pytest.fixture(params=["question", "section"])
def duplicate(request, seeded):
    """A marked row, with the URL and body that would save it a second time."""
    if request.param == "question":
        row = Question_Status.objects.filter(marks__gt=0).select_related("question__section").first()
        url, target, round_id = "/api/marks/", row.question_id, row.question.section.round_id
    else:
        # Interviews and projects: a section without questions has its marks typed in.
        rows = Sectional_Marks.objects.filter(section__question_section__isnull=True, marks__gt=0)
        row = rows.select_related("section").first()
        url, target, round_id = "/api/sectional_marks/", row.section_id, row.section.round_id
    body = {request.param: target, "student": row.student_id, "marks": row.marks}
    return row, url, body, Round_Info.objects.get(student=row.student_id, round=round_id)


def copies(body):
    """How many rows there are for the same answer or section."""
    model = Question_Status if "question" in body else Sectional_Marks
    return model.objects.filter(**{key: value for key, value in body.items() if key != "marks"}).count()


def new_row(body):
    """The same question or section, for a candidate without marks."""
    student = Candidate.objects.get(pk=body["student"])
    other = Candidate.objects.create(name="Test candidate", season=student.season, candidate_from="T")
    return {**body, "student": other.pk}


def test_a_second_post_is_refused_and_the_total_stays(fourth_year, duplicate):
    row, url, body, info = duplicate
    total = info._marks_obtained

    response = fourth_year.post(url, body, format="json")
    # Changing any mark in the round works out the totals again.
    fourth_year.patch(f"{url}{row.pk}/", {"marks": row.marks}, format="json")

    info.refresh_from_db()
    assert info._marks_obtained == total
    assert response.status_code == 400
    assert copies(body) == 1


def test_a_list_with_an_existing_row_saves_nothing(fourth_year, duplicate):
    _, url, body, _ = duplicate
    other = new_row(body)

    response = fourth_year.post(f"{url}multiple_create/", [other, body], format="json")

    assert response.status_code == 400
    assert (copies(other), copies(body)) == (0, 1)


def test_a_list_with_the_same_row_twice_saves_nothing(fourth_year, duplicate):
    _, url, body, _ = duplicate
    twice, once = new_row(body), new_row(body)

    response = fourth_year.post(f"{url}multiple_create/", [twice, once, {**twice, "marks": 1}], format="json")

    assert response.status_code == 400
    # The error is at the position of the repeated row.
    assert response.json()[:2] == [{}, {}]
    assert "more than once" in response.json()[2]["non_field_errors"][0]
    assert (copies(twice), copies(once)) == (0, 0)


def test_a_list_of_different_rows_is_saved(fourth_year, duplicate):
    _, url, body, _ = duplicate
    rows = [new_row(body), new_row(body)]

    response = fourth_year.post(f"{url}multiple_create/", rows, format="json")

    assert response.status_code == 201
    assert [copies(row) for row in rows] == [1, 1]


@pytest.mark.parametrize("bulk", [False, True], ids=["single", "bulk"])
def test_two_posts_at_the_same_moment(fourth_year, duplicate, bulk, monkeypatch):
    """Both pass the validator, because neither has saved yet. The database refuses the second."""
    _, url, body, _ = duplicate
    monkeypatch.setattr(UniqueTogetherValidator, "__call__", lambda *args: None)
    other = new_row(body)

    if bulk:
        response = fourth_year.post(f"{url}multiple_create/", [other, body], format="json")
    else:
        response = fourth_year.post(url, body, format="json")

    assert response.status_code == 400
    assert "already" in response.json()["non_field_errors"][0]
    assert (copies(other), copies(body)) == (0, 1)


def migrate(target):
    executor = MigrationExecutor(connection)
    executor.migrate([target])
    return executor.loader.project_state([target]).apps


@pytest.fixture
def old_apps(transactional_db):
    """The models as they were before the constraint. Puts the constraint back afterwards."""
    yield migrate(BEFORE)
    migrate(AFTER)


@pytest.fixture
def old_round(old_apps):
    """A test with one section, an interview section without questions, and one candidate."""

    def get(name):
        return old_apps.get_model("mainapp", name)

    season = get("Season").objects.create(name="Test season", season_type="developer")
    rnd = get("Round").objects.create(name="Test", type="T", season=season)
    written = get("Section").objects.create(name="Written", round=rnd, weightage=1)
    interview = get("Section").objects.create(name="Interview", round=rnd, weightage=1)
    student = get("Candidate").objects.create(name="Test candidate", season=season, candidate_from="T")
    get("Round_Info").objects.create(round=rnd, student=student)
    get("Sectional_Marks").objects.create(section=written, student=student)
    return get, rnd, written, interview, student


@pytest.mark.parametrize(
    "marks,kept,check",
    [
        ([None, 7], 1, False),
        ([7, None], 0, False),
        ([None, None], 0, False),
        ([4, 4], 0, False),
        ([None, 4, 4], 1, False),
        ([3, 5], 1, True),
        ([3, 5, None], 1, True),
    ],
    ids=[
        "marked over empty",
        "marked over newer empty",
        "oldest of the empty ones",
        "oldest of the same marks",
        "oldest marked one",
        "newest when marks differ",
        "newest marked one when marks differ",
    ],
)
def test_migration_keeps_one_answer(old_round, capsys, marks, kept, check):
    get, rnd, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    rows = [get("Question_Status").objects.create(question=question, student=student, marks=m) for m in marks]
    capsys.readouterr()

    migrate(AFTER)

    row = Question_Status.objects.get(question=question.pk, student=student.pk)
    assert (row.pk, row.marks) == (rows[kept].pk, marks[kept])
    # The total no longer has the copies in it.
    assert Sectional_Marks.objects.get(section=written.pk).marks == marks[kept]
    assert Round_Info.objects.get(round=rnd.pk)._marks_obtained == marks[kept]

    output = capsys.readouterr().out
    assert f"student {student.pk}, question {question.pk}, round {rnd.pk}: kept {row.pk}" in output
    for deleted, mark in zip(rows, marks):
        if deleted.pk != row.pk:
            assert f"{deleted.pk} (marks {mark})" in output
    assert ("CHECK" in output) is check
    assert f"Removed {len(rows) - 1} duplicate answers and 0 duplicate section marks" in output
    assert f"in 1 round ({int(check)} to check)" in output
    assert student.name not in output


@pytest.mark.parametrize(
    "comments,expected",
    [
        ([None, "Quick learner."], "Quick learner."),
        (["Strong basics.", ""], "Strong basics."),
        (["Strong basics.", "Quick learner."], "Quick learner.\nStrong basics."),
        (["Strong basics.", "Strong basics."], "Strong basics."),
        ([None, None], None),
    ],
)
def test_migration_keeps_interview_marks_and_comments(old_round, capsys, comments, expected):
    get, rnd, _, interview, student = old_round
    rows = [
        get("Sectional_Marks").objects.create(section=interview, student=student, marks=m, comment=c)
        for m, c in zip([3, 5], comments)
    ]
    capsys.readouterr()

    migrate(AFTER)

    row = Sectional_Marks.objects.get(section=interview.pk, student=student.pk)
    assert (row.pk, row.marks, row.comment) == (rows[1].pk, 5, expected)
    assert Round_Info.objects.get(round=rnd.pk)._marks_obtained == 5
    output = capsys.readouterr().out
    assert "CHECK" in output
    # Interview remarks are private.
    assert not any(comment in output for comment in comments if comment)


@pytest.mark.parametrize(
    "marks,rubric_on,kept,lines",
    [
        ([4, 4], [1], 0, [3, 1]),
        ([4, 4], [0, 1], 0, [3, 1]),
        ([4, 4, 4], [1, 2], 0, [3, 1]),
        ([4, 6], [0], 1, []),
    ],
    ids=["moved to the kept answer", "kept answer has its own", "from one copy only", "not if marks differ"],
)
def test_migration_keeps_rubric_marks_and_comments(old_round, marks, rubric_on, kept, lines):
    get, _, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    rubric = [get("RubricLine").objects.create(question=question, text="?", max_marks=5) for _ in range(2)]
    rows = [
        get("Question_Status").objects.create(
            question=question, student=student, marks=m, comment=f"Note {i}"
        )
        for i, m in enumerate(marks)
    ]
    for i in rubric_on:
        for line, line_marks in zip(rubric, [3, 1]):
            get("RubricMark").objects.create(line=line, answer=rows[i], marks=line_marks)

    migrate(AFTER)

    row = Question_Status.objects.get(question=question.pk, student=student.pk)
    assert (row.pk, row.marks) == (rows[kept].pk, marks[kept])
    assert sorted(row.comment.split("\n")) == [f"Note {i}" for i in range(len(marks))]
    assert list(RubricMark.objects.order_by("line").values_list("answer", "marks")) == [
        (row.pk, line_marks) for line_marks in lines
    ]


def test_migration_keeps_a_rubric_mark_over_a_later_stray_post(old_round, capsys):
    """A POST adds a copy with 0 marks, then a senior marks the original with the rubric."""
    get, rnd, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    senior = get("User").objects.create(username="test-senior")
    marked_at = timezone.now()
    answers = get("Question_Status").objects
    original = answers.create(
        question=question, student=student, marks=10, marked_by=senior, marked_at=marked_at
    )
    for marks in [4, 3, 3]:
        line = get("RubricLine").objects.create(question=question, text="?", max_marks=marks)
        get("RubricMark").objects.create(line=line, answer=original, marks=marks)
    stray = answers.create(question=question, student=student, marks=0)
    capsys.readouterr()

    migrate(AFTER)

    row = Question_Status.objects.get(question=question.pk, student=student.pk)
    assert (row.pk, row.marks) == (original.pk, 10)
    assert (row.marked_by_id, row.marked_at) == (senior.pk, marked_at)
    assert list(row.rubric_marks.order_by("line").values_list("marks", flat=True)) == [4, 3, 3]
    assert Round_Info.objects.get(round=rnd.pk)._marks_obtained == 10
    output = capsys.readouterr().out
    assert "CHECK" in output
    assert f"kept {original.pk} (marks 10), deleted {stray.pk} (marks 0)" in output


@pytest.mark.parametrize(
    "marks,minutes,kept,marked_by",
    [
        ([10, 0], [1, 2], 1, 1),
        ([10, 0], [2, 1], 0, 0),
        ([4, 4], [None, 1], 1, 1),
        ([7, None], [None, 1], 0, 1),
        ([7, None], [1, 2], 0, 0),
        ([None, None], [None, 1], 1, 1),
    ],
    ids=[
        "last marked is the newer copy",
        "last marked is the older copy",
        "same marks",
        "a comment on an empty copy doesn't lose the mark",
        "kept copy has its own marker",
        "no marks",
    ],
)
def test_migration_keeps_the_answer_marked_last(old_round, marks, minutes, kept, marked_by):
    get, _, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    seniors = [get("User").objects.create(username=f"test-senior-{i}") for i in range(2)]
    start = timezone.now()
    times = [None if m is None else start + timedelta(minutes=m) for m in minutes]
    rows = [
        get("Question_Status").objects.create(
            question=question, student=student, marks=m, marked_at=time, marked_by=senior if time else None
        )
        for m, time, senior in zip(marks, times, seniors)
    ]

    migrate(AFTER)

    row = Question_Status.objects.get(question=question.pk, student=student.pk)
    assert (row.pk, row.marks) == (rows[kept].pk, marks[kept])
    assert (row.marked_by_id, row.marked_at) == (seniors[marked_by].pk, times[marked_by])


def test_migration_prints_the_rubric_marks_it_deletes(old_round, capsys):
    get, _, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    answers = get("Question_Status").objects
    old = answers.create(question=question, student=student, marks=4)
    answers.create(question=question, student=student, marks=6)
    lines = [
        get("RubricLine").objects.create(question=question, text="Secret", max_marks=5) for _ in range(2)
    ]
    for line, marks in zip(lines, [3, 1]):
        get("RubricMark").objects.create(line=line, answer=old, marks=marks)
    capsys.readouterr()

    migrate(AFTER)

    output = capsys.readouterr().out
    assert f"deleted {old.pk} (marks 4, rubric line {lines[0].pk}: 3, rubric line {lines[1].pk}: 1)" in output
    assert "Secret" not in output


def test_migration_without_duplicates_changes_nothing(old_round, capsys, monkeypatch):
    def not_called(round_id):
        raise AssertionError("a database without duplicates must not run app code")

    monkeypatch.setattr("mainapp.marks.recalculate", not_called)
    get, _, written, _, student = old_round
    question = get("Question").objects.create(section=written, question_text="?", max_marks=10)
    get("Question_Status").objects.create(question=question, student=student, marks=4)
    capsys.readouterr()

    migrate(AFTER)

    assert Question_Status.objects.get(question=question.pk).marks == 4
    assert "No duplicate marks found" in capsys.readouterr().out
