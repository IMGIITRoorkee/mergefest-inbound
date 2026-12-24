"""Saving one answer's mark and one question's rubric, with the rules that keep them consistent."""

from contextlib import nullcontext

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from mainapp.models import Question_Status, RubricLine, RubricMark


class MarkCollision(Exception):
    """Someone else changed the answer after this marker opened it."""


def save_answer(answer, changes, rubric_marks=None, user=None, **expected):
    """Save changes to one answer.

    With expected_marked_at, saves only if nobody has changed the answer since then. The check is part of the
    UPDATE itself, so of two saves at the same moment exactly one wins and the other raises MarkCollision.
    """
    has_rubric = getattr(answer, "has_rubric", True)
    line_marks = None
    if rubric_marks is not None:
        line_marks = {mark.line_id: mark.marks for mark in answer.rubric_marks.all()}
        line_marks.update({row["line"].pk: row["marks"] for row in rubric_marks})
        line_marks = {line: marks for line, marks in line_marks.items() if marks is not None}
        changes["marks"] = sum(line_marks.values()) if line_marks else None
    elif has_rubric and "marks" in changes and changes["marks"] != answer.marks:
        # A total typed over a rubric: the old lines no longer add up to it.
        line_marks = {}

    changes.update(marked_by=user, marked_at=timezone.now())
    # Without a rubric it's a single UPDATE, which needs no transaction.
    with transaction.atomic() if line_marks is not None else nullcontext():
        rows = Question_Status.objects.filter(pk=answer.pk)
        if "expected_marked_at" in expected:
            rows = rows.filter(marked_at=expected["expected_marked_at"])
        if not rows.update(**changes):
            raise MarkCollision
        if line_marks is not None:
            answer.rubric_marks.all().delete()
            RubricMark.objects.bulk_create(
                RubricMark(answer=answer, line_id=line, marks=marks) for line, marks in line_marks.items()
            )
    for field, value in changes.items():
        setattr(answer, field, value)
    return answer


@transaction.atomic
def replace_rubric(question, lines):
    """Make `lines` the question's whole rubric. An empty list removes it and keeps the answers' totals."""
    saved = {line.pk: line for line in question.rubric.all()}
    if not lines:
        question.rubric.all().delete()
        return
    if question.max_marks is None:
        raise ValidationError({"detail": "Set the question's max marks before adding a rubric."})
    total = sum(line["max_marks"] for line in lines)
    if total != question.max_marks:
        raise ValidationError(
            {"detail": f"The lines add up to {total}, but the question is out of {question.max_marks}."}
        )
    ids = [line["id"] for line in lines if "id" in line]
    if len(set(ids)) != len(ids) or not set(ids) <= set(saved):
        raise ValidationError({"detail": "A line is not part of this question's rubric."})

    same_marks = {line["id"]: line["max_marks"] for line in lines if "id" in line} == {
        pk: line.max_marks for pk, line in saved.items()
    } and len(ids) == len(lines)
    if not same_marks and RubricMark.objects.filter(line__question=question).exists():
        raise ValidationError(
            {
                "detail": "Answers are already marked with this rubric. You can reword or reorder its lines, "
                "or remove the whole rubric and keep the totals."
            }
        )

    question.rubric.exclude(pk__in=ids).delete()
    for order, line in enumerate(lines):
        values = {"text": line["text"], "max_marks": line["max_marks"], "order": order}
        if "id" in line:
            question.rubric.filter(pk=line["id"]).update(**values)
        else:
            RubricLine.objects.create(question=question, **values)
