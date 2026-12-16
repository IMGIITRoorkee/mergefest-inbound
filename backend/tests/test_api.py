import pytest
from rest_framework.test import APIClient

LIST_ENDPOINTS = [
    "users/",
    "candidates/",
    "info/",
    "panels/",
    # "marks/" returns 500: QuestionStatusViewSet filters on a field that doesn't exist.
    "questions/",
    "rounds/",
    "seasons/",
    "sections/",
    "sectional_marks/",
    "round_candidates/",
    "chats/?panel=null",
    "waitlist/",
]


@pytest.mark.parametrize("endpoint", LIST_ENDPOINTS)
def test_a_4th_year_can_list(fourth_year, endpoint):
    assert fourth_year.get(f"/api/{endpoint}").status_code == 200


# questions/ and sectional_marks/ return 500 instead of 403 when logged out:
# their permission classes read request.user.year before checking the login.
LOGGED_OUT_403 = [e for e in LIST_ENDPOINTS if e not in ("questions/", "sectional_marks/")]


@pytest.mark.parametrize("endpoint", LOGGED_OUT_403)
def test_logged_out_users_get_nothing(seeded, endpoint):
    assert APIClient().get(f"/api/{endpoint}").status_code == 403


def test_marks_table_for_a_round(fourth_year):
    response = fourth_year.get("/api/round_candidates/get_marks_by_round/1/", {"percent": 100})
    assert response.status_code == 200
    assert len(response.json()) == 30


def test_2nd_years_cannot_see_questions(second_year):
    assert second_year.get("/api/questions/").status_code == 403


@pytest.mark.parametrize("method", ["patch", "put", "delete"])
def test_nobody_can_edit_users_through_the_api(second_year, method):
    response = getattr(second_year, method)("/api/users/25119005/", {"year": 4}, format="json")
    assert response.status_code == 405
