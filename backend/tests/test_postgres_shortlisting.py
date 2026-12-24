import pytest

from mainapp.models import Candidate, Round, Round_Info, Section, Sectional_Marks


@pytest.mark.parametrize("field", ["total_marks", "Ranking section"])
@pytest.mark.parametrize("percent,expected", [(40, [1, 3]), (80, [1, 2, 3, 4])])
def test_shortlist_ranks_scores_before_unmarked_rows_and_breaks_ties(fourth_year, field, percent, expected):
    season = Round.objects.first().season
    rnd = Round.objects.create(season=season, name="Ranking round", type="T")
    section = Section.objects.create(round=rnd, name="Ranking section", max_marks=20, weightage=1)
    students = []
    for index, score in enumerate([None, 10, 10, 20, 0]):
        student = Candidate.objects.create(season=season, name=f"Ranking candidate {index}")
        students.append(student.pk)
        Round_Info.objects.create(round=rnd, student=student, _marks_obtained=score)
        Sectional_Marks.objects.create(section=section, student=student, marks=score)

    response = fourth_year.get(
        f"/api/round_candidates/get_marks_by_round/{rnd.pk}/",
        {"filter-field": field, "percent": percent},
    )
    assert response.status_code == 200
    assert {row["student_id"] for row in response.json()} == {students[index] for index in expected}
