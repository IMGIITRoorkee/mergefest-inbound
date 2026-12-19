from mainapp.models import Question_Status, Round_Info, Sectional_Marks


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
