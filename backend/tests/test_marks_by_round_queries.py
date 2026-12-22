"""Snapshot from the original endpoint on the default, entirely fictional seed."""

import json
from pathlib import Path

import pytest
from rest_framework.test import APIClient

from mainapp.models import User
from tests.conftest import logged_in_client

BASELINE = json.loads((Path(__file__).parent / "fixtures" / "marks_by_round.json").read_text())


def marks(client, round_id, field, percent):
    response = client.get(
        f"/api/round_candidates/get_marks_by_round/{round_id}/",
        {"filter-field": field, "percent": percent},
    )
    assert response.status_code == 200
    return response.json()


# Identical responses share one saved payload, including the empty list for hidden marks.
@pytest.mark.parametrize("case,expected", BASELINE["cases"].items())
def test_seeded_response(seeded, case, expected):
    username, round_id, field, percent = case.split("/")
    actual = marks(logged_in_client(username), round_id, field, percent)
    assert actual == BASELINE["responses"][expected]


@pytest.mark.parametrize("round_id,size,question", [(1, 30, "1"), (6, 10, "12")])
@pytest.mark.parametrize("field,budget", [("total_marks", 5), ("Programming", 6), ("question", 5)])
def test_query_budget(seeded, django_assert_max_num_queries, round_id, size, question, field, budget):
    # Authenticate outside the query budget to count only the endpoint's work.
    client = APIClient()
    client.force_authenticate(user=User.objects.get(username="23114001"))
    with django_assert_max_num_queries(budget):
        rows = marks(client, round_id, question if field == "question" else field, 100)
    assert len(rows) == size
