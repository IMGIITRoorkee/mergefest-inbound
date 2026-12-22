from unittest.mock import AsyncMock

import pytest
from channels.layers import get_channel_layer

from mainapp.models import Interview_Panel, Round_Info


@pytest.fixture
def interview(seeded, monkeypatch):
    panel = Interview_Panel.objects.get(current_student__isnull=False, current_round__isnull=False)
    result = Round_Info.objects.get(student=panel.current_student, round=panel.current_round)
    result.panel = None
    result.save(update_fields=["panel"])
    notify = AsyncMock()
    monkeypatch.setattr(get_channel_layer(), "group_send", notify)
    return panel, result, notify


def end(panel):
    return f"/api/panels/{panel.pk}/end_interview/"


def state(panel):
    panel.refresh_from_db()
    return panel.current_student_id, panel.current_round_id, panel.start_time


def test_end_uses_the_panel_and_notifies_after_commit(
    fourth_year, interview, django_capture_on_commit_callbacks
):
    panel, result, notify = interview
    with django_capture_on_commit_callbacks(execute=True):
        response = fourth_year.post(end(panel), {"current_student": -1, "current_round": -1}, format="json")
        assert response.status_code == 200
        notify.assert_not_awaited()

    assert state(panel) == (None, None, None)
    assert response.json()["current_student"] is None
    result.refresh_from_db()
    assert result.panel_id == panel.pk
    notify.assert_awaited_once_with(
        "Panel", {"type": "echo_message", "message": "Panel Info Changed", "panel": str(panel.pk)}
    )
    assert fourth_year.post(end(panel)).status_code == 400


@pytest.mark.parametrize("field", ["current_student", "current_round"])
def test_incomplete_interview_is_rejected(fourth_year, interview, field):
    panel, result, _ = interview
    setattr(panel, field, None)
    panel.save(update_fields=[field])
    before = state(panel)
    assert fourth_year.post(end(panel)).status_code == 400
    assert state(panel) == before
    result.refresh_from_db()
    assert result.panel_id is None


def test_missing_result_keeps_interview_running(fourth_year, interview):
    panel, result, _ = interview
    before = state(panel)
    result.delete()
    assert fourth_year.post(end(panel)).status_code == 400
    assert state(panel) == before


def test_junior_cannot_end_interview(second_year, interview):
    panel, result, _ = interview
    before = state(panel)
    assert second_year.post(end(panel)).status_code == 403
    assert state(panel) == before
    result.refresh_from_db()
    assert result.panel_id is None


def test_result_save_failure_rolls_back(
    fourth_year, interview, monkeypatch, django_capture_on_commit_callbacks
):
    panel, result, notify = interview
    before = state(panel)

    def fail_save(self, **kwargs):
        assert state(panel) == (None, None, None)
        raise RuntimeError("result save failed")

    monkeypatch.setattr(Round_Info, "save", fail_save)
    with (
        django_capture_on_commit_callbacks(execute=True),
        pytest.raises(RuntimeError, match="result save failed"),
    ):
        fourth_year.post(end(panel))
    assert state(panel) == before
    result.refresh_from_db()
    assert result.panel_id is None
    notify.assert_not_awaited()
