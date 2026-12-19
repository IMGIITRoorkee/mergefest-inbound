"""Section totals, round totals and their z-scores. Call recalculate() after anything that changes marks."""

import math

from django.db import transaction

from mainapp.models import Question_Status, Round_Info, Sectional_Marks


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
    infos = list(Round_Info.objects.filter(round=round_id))
    for info in infos:
        info._marks_obtained = round_totals.get(info.student_id)
    round_z = z_scores({info.pk: info._marks_obtained for info in infos})
    for info in infos:
        info.normalized_marks = round_z[info.pk]
    Round_Info.objects.bulk_update(infos, ["_marks_obtained", "normalized_marks"])
