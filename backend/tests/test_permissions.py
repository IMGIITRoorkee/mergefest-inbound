"""Every year against every endpoint, reading and writing. docs/how-it-works.md has the same table."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from mainapp.models import (
    Candidate,
    InfoToConvey,
    Interview_Panel,
    Question,
    Question_Status,
    Round,
    Round_Info,
    Season,
    Section,
    Sectional_Marks,
    User,
    Waitlist,
)

USERNAMES = {"2nd": "25119005", "3rd": "24113003", "4th": "23114001"}


def client_for(year):
    client = APIClient()
    if year != "logged out":
        client.force_login(User.objects.get(username=USERNAMES[year]))
    return client


def this_season():
    return Season.objects.get(session=timezone.now().year, season_type="developer")


def old_season():
    return Season.objects.get(session=timezone.now().year - 2)


def objects(season):
    """One object of each kind in the season, as (endpoint, id)."""
    return {
        "seasons": season.pk,
        "rounds": Round.objects.filter(season=season).first().pk,
        "panels": Interview_Panel.objects.filter(season=season).first().pk,
        "candidates": Candidate.objects.filter(season=season).first().pk,
        "round_candidates": Round_Info.objects.filter(round__season=season).first().pk,
        "sections": Section.objects.filter(round__season=season).first().pk,
        "questions": Question.objects.filter(section__round__season=season).first().pk,
        "marks": Question_Status.objects.filter(question__section__round__season=season).first().pk,
        "sectional_marks": Sectional_Marks.objects.filter(section__round__season=season).first().pk,
        "waitlist": Waitlist.objects.first().pk,
        "info": InfoToConvey.objects.first().pk,
        "users": User.objects.first().pk,
    }


ALL = {"logged out": 403, "2nd": 200, "3rd": 200, "4th": 200}
SENIORS = {"logged out": 403, "2nd": 403, "3rd": 200, "4th": 200}
FOURTH_YEARS = {"logged out": 403, "2nd": 403, "3rd": 403, "4th": 200}

# endpoint: (who can read it, who can change it), for this season's objects.
THIS_SEASON = {
    "seasons": (ALL, SENIORS),
    "rounds": (ALL, SENIORS),
    "panels": (ALL, SENIORS),
    "candidates": (ALL, SENIORS),
    "round_candidates": (ALL, SENIORS),
    "sections": (SENIORS, SENIORS),
    "questions": (SENIORS, SENIORS),
    # 3rd years see and change marks only for seasons at least two years old.
    "marks": (FOURTH_YEARS, FOURTH_YEARS),
    "sectional_marks": (FOURTH_YEARS, FOURTH_YEARS),
    "waitlist": (ALL, ALL),
    "info": (ALL, ALL),
    "users": (ALL, {"logged out": 403, "2nd": 405, "3rd": 405, "4th": 405}),
}

CASES = [
    (endpoint, year, action)
    for endpoint in THIS_SEASON
    for year in ["logged out", "2nd", "3rd", "4th"]
    for action in ["read", "write"]
]


@pytest.mark.parametrize("endpoint,year,action", CASES)
def test_this_season(seeded, endpoint, year, action):
    pk = objects(this_season())[endpoint]
    client = client_for(year)
    if action == "read":
        response = client.get(f"/api/{endpoint}/{pk}/")
    else:
        response = client.patch(f"/api/{endpoint}/{pk}/", {}, format="json")
    readers, writers = THIS_SEASON[endpoint]
    expected = (readers if action == "read" else writers)[year]
    assert response.status_code == expected


@pytest.mark.parametrize("endpoint", ["marks", "sectional_marks"])
@pytest.mark.parametrize("action", ["read", "write"])
def test_3rd_years_can_see_and_change_marks_from_two_years_ago(seeded, endpoint, action):
    pk = objects(old_season())[endpoint]
    client = client_for("3rd")
    if action == "read":
        response = client.get(f"/api/{endpoint}/{pk}/")
    else:
        response = client.patch(f"/api/{endpoint}/{pk}/", {}, format="json")
    assert response.status_code == 200


def test_a_2nd_year_cannot_change_round_results(seeded):
    info = Round_Info.objects.filter(round__season=this_season()).first()
    response = client_for("2nd").patch(
        f"/api/round_candidates/{info.pk}/", {"remarks": "changed", "_marks_obtained": 999}, format="json"
    )
    assert response.status_code == 403
    info.refresh_from_db()
    assert info.remarks != "changed"


def test_nobody_can_set_totals_or_z_scores_directly(seeded):
    info = Round_Info.objects.filter(round__season=this_season(), _marks_obtained__isnull=False).first()
    before = (info._marks_obtained, info.normalized_marks)
    response = client_for("4th").patch(
        f"/api/round_candidates/{info.pk}/",
        {"_marks_obtained": 999, "normalized_marks": 9.9},
        format="json",
    )
    assert response.status_code == 200
    info.refresh_from_db()
    assert (info._marks_obtained, info.normalized_marks) == before


@pytest.mark.parametrize("year", ["2nd", "3rd"])
def test_round_results_hide_this_seasons_marks_from(seeded, year):
    rows = (
        client_for(year)
        .get("/api/round_candidates/", {"round": Round.objects.filter(season=this_season()).first().pk})
        .json()
    )
    assert rows
    for row in rows:
        assert "_marks_obtained" not in row
        assert "normalized_marks" not in row


def test_3rd_years_see_marks_in_round_results_from_two_years_ago(seeded):
    rnd = Round.objects.filter(season=old_season()).first()
    rows = client_for("3rd").get("/api/round_candidates/", {"round": rnd.pk}).json()
    assert rows
    assert all("_marks_obtained" in row for row in rows)


def test_3rd_years_get_an_empty_marks_table_for_this_season(seeded):
    rnd = Round.objects.filter(season=this_season(), type="T").first()
    response = client_for("3rd").get(f"/api/round_candidates/get_marks_by_round/{rnd.pk}/", {"percent": 100})
    assert response.status_code == 200
    assert response.json() == []
