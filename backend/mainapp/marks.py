"""Section totals, round totals and their z-scores. Call recalculate() after anything that changes marks."""

import math

from django.db import transaction

from mainapp.models import Question, Question_Status, Round_Info, Section, Sectional_Marks


def z_scores(marks):
    """Map each key to (marks - mean) / SD over the marked values. Unmarked (None) stays None."""
    marked = [m for m in marks.values() if m is not None]
    if not marked:
        return dict.fromkeys(marks)
    mean = sum(marked) / len(marked)
    sd = math.sqrt(sum((m - mean) ** 2 for m in marked) / len(marked))
    return {key: None if m is None else (m - mean) / sd if sd else 0.0 for key, m in marks.items()}


@transaction.atomic
def recalculate(round_id):
    """Recompute one round's totals and z-scores in a few queries, whatever its size."""
    # Lock the round's totals first, so of two marks saved at once, the later one counts both.
    infos = list(Round_Info.objects.select_for_update().filter(round=round_id).order_by("pk"))

    section_totals = {}
    answers = Question_Status.objects.filter(question__section__round=round_id)
    for student, section, marks in answers.values_list("student", "question__section", "marks"):
        total = section_totals.get((student, section))
        section_totals[(student, section)] = total if marks is None else (total or 0) + marks

    # Sections without questions (interviews, projects) get their marks typed in, so keep those.
    sections_with_questions = {section for _, section in section_totals}
    section_rows = list(Sectional_Marks.objects.filter(section__round=round_id))
    by_section = {}
    for row in section_rows:
        if row.section_id in sections_with_questions:
            row.marks = section_totals.get((row.student_id, row.section_id))
        by_section.setdefault(row.section_id, {})[row.pk] = row.marks
    section_z = {}
    for marks in by_section.values():
        section_z.update(z_scores(marks))
    for row in section_rows:
        row.normalized_marks = section_z[row.pk]
    Sectional_Marks.objects.bulk_update(section_rows, ["marks", "normalized_marks"])

    round_totals = {}
    for row in section_rows:
        if row.marks is not None:
            round_totals[row.student_id] = round_totals.get(row.student_id, 0) + row.marks
    for info in infos:
        info._marks_obtained = round_totals.get(info.student_id)
    round_z = z_scores({info.pk: info._marks_obtained for info in infos})
    for info in infos:
        info.normalized_marks = round_z[info.pk]
    Round_Info.objects.bulk_update(infos, ["_marks_obtained", "normalized_marks"])


def create_empty_marks(student_id, round_id):
    """Give a candidate who has just joined a round one empty row per section and per question.

    Empty is NULL, never 0, so they show as unmarked. Rows they already have are kept as they are.
    """
    sections = Section.objects.filter(round=round_id).exclude(marks_section__student=student_id)
    Sectional_Marks.objects.bulk_create(
        Sectional_Marks(student_id=student_id, section_id=section_id)
        for section_id in sections.values_list("pk", flat=True)
    )
    questions = Question.objects.filter(section__round=round_id).exclude(question_info__student=student_id)
    Question_Status.objects.bulk_create(
        Question_Status(student_id=student_id, question_id=question_id)
        for question_id in questions.values_list("pk", flat=True)
    )
