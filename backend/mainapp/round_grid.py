"""Build the marks grid in batches. Field keys never depend on editable section names."""

from mainapp.models import Question_Status, Round_Info, Section, Sectional_Marks
from mainapp.permissions import is_blind


def round_grid(rnd, field, percent, limit):
    sections = []
    fields = {"total_marks"}
    for section in Section.objects.filter(round=rnd).order_by("pk").prefetch_related("question_section"):
        questions = [
            {"field": f"q{q.pk}", "name": q.question_name, "max": q.max_marks}
            for q in sorted(section.question_section.all(), key=lambda q: q.pk)
        ]
        key = f"s{section.pk}"
        sections.append(
            {"field": key, "name": section.name, "max": section.max_marks, "questions": questions}
        )
        fields.add(key)
        fields.update(q["field"] for q in questions)
    if field not in fields:
        return None

    # While names are hidden, a row has a code and nothing that says whose it is.
    blind = is_blind(rnd)
    key_field, records_field = ("candidate_code", "mark_ids") if blind else ("id", "records")
    following = rnd.season.round_season.filter(pk__gt=rnd.pk).order_by("pk").first()
    moved = set(following.round_info.values_list("student_id", flat=True)) if following else set()
    rows = {}
    for info in Round_Info.objects.filter(round=rnd).select_related("student", "panel").order_by("pk"):
        if blind:
            row = {"candidate_code": info.blind_code}
        else:
            row = {
                "id": info.pk,
                "student_id": info.student_id,
                "student_name": info.student.name,
                "is_exterminated": info.student.is_exterminated,
                "in_next_round": info.student_id in moved,
                "panel": info.panel.location if info.panel else None,
                "submission_link": info.submission_link,
            }
        rows[info.student_id] = {
            **row,
            "total_marks": info._marks_obtained,
            "z": {"total_marks": info.normalized_marks},
            records_field: {},
        }
    for score in Sectional_Marks.objects.filter(section__round=rnd):
        if score.student_id in rows:
            row = rows[score.student_id]
            key = f"s{score.section_id}"
            row[key] = score.marks
            row["z"][key] = score.normalized_marks
            row[records_field][key] = score.pk
    for answer in Question_Status.objects.filter(question__section__round=rnd):
        if answer.student_id in rows:
            row = rows[answer.student_id]
            key = f"q{answer.question_id}"
            row[key] = answer.marks
            row[records_field][key] = answer.pk

    listed = list(rows.values())
    if blind:
        # The candidates' order would show whose code is whose.
        listed.sort(key=lambda r: r["candidate_code"])

    # Keep the existing quota. Stable ordering makes ties explicit without moving anyone automatically.
    # A blind cut counts everyone, as leaving a code out would show that its candidate is eliminated.
    ranked = sorted(
        (r for r in listed if r.get(field) is not None and not r.get("is_exterminated")),
        key=lambda r: (-r[field], r[key_field]),
    )
    chosen = ranked[:limit]
    mark = chosen[-1][field] if chosen else None
    return {
        "sections": sections,
        "rows": listed,
        "cut": {
            "field": field,
            "percent": percent,
            "mark": mark,
            "ids": [r[key_field] for r in chosen],
            "edge": [r[key_field] for r in ranked if r[field] == mark],
        },
    }
