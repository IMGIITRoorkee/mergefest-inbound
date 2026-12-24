"""One row of marks per candidate and question, and per candidate and section.

Copies made before this are deleted first. In each group of copies it looks at the rows with marks,
or at all of them if none has marks, and keeps:

- the one with the latest marked_at, as that is the last one somebody marked
- if none has a marked_at, the oldest, or the newest if the marks differ

A POST never sets marked_at, so the id alone could keep a stray 0 over a mark given on the Marking page.

Comments are never dropped: those on deleted rows are added to the kept row. If the kept answer
has no rubric marks, it gets those of a deleted copy with the same total. If it has no marked_at,
it gets the latest one of the deleted copies, with its marked_by.
It prints every group it changes, with ids only. Groups marked CHECK had different marks, so
a senior should look at them. Their deleted rubric marks are printed too.

This can't be undone. Reversing the migration removes the constraint, but the deleted rows
don't come back. What it printed is the only record of them, so save it.

The totals of the affected rounds counted the copies, so they are worked out again with
mainapp.marks.recalculate(). That is today's app code, not this migration's, so it is imported
and called only if there were duplicates. A fresh database never runs it.
"""

from django.db import migrations
from django.db.models import Count


def last_marked(rows):
    """The row with the latest marked_at, or None if no row has one. Section marks don't have the field."""
    dated = [row for row in rows if getattr(row, "marked_at", None)]
    return max(dated, key=lambda row: (row.marked_at, row.pk), default=None)


def row_to_keep(rows):
    """Pick one of the copies, given oldest first."""
    rows = [row for row in rows if row.marks is not None] or rows
    marks_differ = len({row.marks for row in rows}) > 1
    return last_marked(rows) or rows[-1 if marks_differ else 0]


def describe(row, with_rubric):
    """What is printed about a deleted row: ids and marks only."""
    text = f"marks {row.marks}"
    if with_rubric and hasattr(row, "rubric_marks"):
        lines = row.rubric_marks.order_by("line").values_list("line", "marks")
        text += "".join(f", rubric line {line}: {marks}" for line, marks in lines)
    return f"{row.pk} ({text})"


def merge_copies(model, target, round_path):
    """Delete the copies in one table. Returns the affected rounds, and how many were deleted and to check."""
    rounds, deleted_count, check_count = set(), 0, 0
    groups = (
        model.objects.values_list("student", target)
        .annotate(copies=Count("pk"))
        .filter(copies__gt=1)
        .order_by("student", target)
    )
    for student, target_id, _ in list(groups):
        copies = model.objects.filter(student=student, **{target: target_id})
        round_id = copies.values_list(round_path, flat=True)[0]
        rows = list(copies.order_by("pk"))
        kept = row_to_keep(rows)
        deleted = [row for row in rows if row.pk != kept.pk]
        check = len({row.marks for row in rows if row.marks is not None}) > 1
        deleted_rows = ", ".join(describe(row, with_rubric=check) for row in deleted)

        comments = [row.comment for row in [kept, *deleted] if row.comment]
        if comments:
            kept.comment = "\n".join(dict.fromkeys(comments))
            kept.save(update_fields=["comment"])
        if hasattr(kept, "rubric_marks") and not kept.rubric_marks.exists():
            for row in deleted:
                # Moves the lines of the first copy that has any. They only add up to the same total.
                if row.marks == kept.marks and row.rubric_marks.update(answer=kept):
                    break
        latest = last_marked(deleted)
        if latest and not kept.marked_at:
            kept.marked_at, kept.marked_by_id = latest.marked_at, latest.marked_by_id
            kept.save(update_fields=["marked_at", "marked_by"])
        model.objects.filter(pk__in=[row.pk for row in deleted]).delete()

        print(
            f"    {'CHECK ' if check else ''}{model.__name__} student {student}, {target} {target_id}, "
            f"round {round_id}: kept {kept.pk} (marks {kept.marks}), deleted {deleted_rows}"
        )
        rounds.add(round_id)
        deleted_count += len(deleted)
        check_count += check
    return rounds, deleted_count, check_count


def remove_duplicates(apps, schema_editor):
    print()  # migrate leaves the cursor after "Applying ..."
    answers = merge_copies(
        apps.get_model("mainapp", "Question_Status"), "question", "question__section__round"
    )
    sections = merge_copies(apps.get_model("mainapp", "Sectional_Marks"), "section", "section__round")
    rounds = answers[0] | sections[0]
    if not rounds:
        print("    No duplicate marks found")
        return

    from mainapp.marks import recalculate

    for round_id in sorted(rounds):
        recalculate(round_id)
    # Postgres can't add the constraints while foreign key checks on the changed rows are waiting.
    schema_editor.connection.check_constraints()
    print(
        f"    Removed {answers[1]} duplicate answers and {sections[1]} duplicate section marks "
        f"in {len(rounds)} round{'' if len(rounds) == 1 else 's'} ({answers[2] + sections[2]} to check)"
    )


class Migration(migrations.Migration):

    dependencies = [
        ("mainapp", "0034_rubric_and_marked_by"),
    ]

    operations = [
        migrations.RunPython(remove_duplicates, migrations.RunPython.noop),
        migrations.AlterUniqueTogether(
            name="question_status",
            unique_together={("student", "question")},
        ),
        migrations.AlterUniqueTogether(
            name="sectional_marks",
            unique_together={("student", "section")},
        ),
    ]
