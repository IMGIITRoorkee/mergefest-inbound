import pytest

from mainapp.models import Round
from tests.test_permissions import client_for, this_season


@pytest.fixture
def written(seeded):
    return Round.objects.filter(season=this_season(), type="T").first()


def grid(client, rnd, **params):
    return client.get(f"/api/round_candidates/get_marks_by_round/{rnd.pk}/", {"summary": 1, **params})


@pytest.mark.parametrize("year", ["2nd", "3rd"])
def test_hidden_grid_omits_all_metadata(written, year):
    assert grid(client_for(year), written).json() == {"rows": []}


def test_counts_scores_and_existing_response(written, fourth_year):
    rounds = fourth_year.get("/api/rounds/", {"season": written.season_id}).json()
    assert next(r for r in rounds if r["id"] == written.pk)["candidate_count"] == written.round_info.count()
    result = grid(fourth_year, written, percent=25).json()
    assert len(result["rows"]) == written.round_info.count()
    assert len(result["cut"]["ids"]) == len(result["rows"]) // 4
    row = result["rows"][0]
    assert row["z"]["total_marks"] == written.round_info.get(pk=row["id"]).normalized_marks
    assert isinstance(grid(fourth_year, written, summary=0, percent=100).json(), list)


def test_zero_ties_and_missing_scores(written, fourth_year):
    infos = written.round_info.filter(student__is_exterminated=False).order_by("pk")
    infos.update(_marks_obtained=None)
    ids = list(infos.values_list("pk", flat=True))
    infos.filter(pk__in=ids[:2]).update(_marks_obtained=0)
    percent = -(-100 // written.round_info.count())
    cut = grid(fourth_year, written, percent=percent).json()["cut"]
    assert cut["mark"] == 0
    assert cut["edge"] == ids[:2]
    assert cut["ids"] == ids[:1]
    assert grid(fourth_year, written, percent=100).json()["cut"]["ids"] == ids[:2]
    assert grid(fourth_year, written, percent=0).json()["cut"]["mark"] is None


@pytest.mark.parametrize(
    "params", [{"percent": -1}, {"percent": 101}, {"percent": "abc"}, {"filter-field": "id"}]
)
def test_bad_cut(written, fourth_year, params):
    assert grid(fourth_year, written, **params).status_code == 400
