"""The marking page's live channel (#47): who is on which answer, and marks as they're saved."""

import pytest
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator

from Inbound.asgi import application
from mainapp.models import Candidate, Question, Question_Status, Round, Season, Section, User

from .conftest import logged_in_client
from .test_websockets import ORIGIN, session_cookie

pytestmark = pytest.mark.django_db(transaction=True)


@sync_to_async
def make_answer():
    """One answer in a season far ahead, so only 4th years see its marks."""
    for username, name, year in [
        ("23114001", "Aarav Sharma", 4),
        ("23115002", "Meera Iyer", 4),
        ("24113003", "Kabir Singh", 3),
        ("25119005", "Rohan Verma", 2),
    ]:
        User.objects.get_or_create(username=username, defaults={"name": name, "year": year})
    season = Season.objects.create(name="Test season", session=2099, season_type="developer")
    section = Section.objects.create(
        round=Round.objects.create(season=season, name="Test", type="T"), name="Programming"
    )
    question = Question.objects.create(section=section, question_name="Q1", question_text="?", max_marks=10)
    candidate = Candidate.objects.create(name="Gauri Menon", season=season, candidate_from="T")
    return Question_Status.objects.create(question=question, student=candidate)


async def join(username, question):
    headers = [ORIGIN, await session_cookie(username)]
    socket = WebsocketCommunicator(application, f"/ws/marking/{question}/", headers=headers)
    connected, _ = await socket.connect()
    return socket if connected else None


async def test_markers_see_where_each_other_are_and_when_they_leave():
    answer = await make_answer()
    aarav = await join("23114001", answer.question_id)
    assert await aarav.receive_json_from() == {"data": {"kind": "joined"}}
    meera = await join("23115002", answer.question_id)
    assert await aarav.receive_json_from() == {"data": {"kind": "joined"}}
    await meera.receive_json_from()

    # Claims to be Aarav, but the session is Meera's.
    await meera.send_json_to({"answer": answer.pk, "marker": {"username": "23114001"}})
    where = {"kind": "marking", "marker": {"username": "23115002", "name": "Meera Iyer"}}
    assert await aarav.receive_json_from() == {"data": {**where, "answer": answer.pk}}

    await meera.disconnect()
    assert await aarav.receive_json_from() == {"data": {**where, "answer": None}}
    await aarav.disconnect()


async def test_a_saved_mark_reaches_the_room_without_the_candidate():
    answer = await make_answer()
    meera = await join("23115002", answer.question_id)
    await meera.receive_json_from()

    client = await sync_to_async(logged_in_client)("23114001")
    response = await sync_to_async(client.patch)(f"/api/marks/{answer.pk}/", {"marks": 6}, format="json")

    event = (await meera.receive_json_from())["data"]
    assert event["kind"] == "saved"
    assert (event["answer"]["id"], event["answer"]["marks"]) == (answer.pk, 6)
    assert event["answer"]["marked_by"]["name"] == "Aarav Sharma"
    assert event["answer"]["marked_at"] == response.data["marked_at"]
    assert "student" not in event["answer"]
    await meera.disconnect()


@pytest.mark.parametrize("username", ["24113003", "25119005"])
async def test_members_who_cannot_see_the_marks_are_refused(username):
    answer = await make_answer()
    assert await join(username, answer.question_id) is None


async def test_unknown_questions_and_logged_out_visitors_are_refused():
    answer = await make_answer()
    assert await join("23114001", 999999) is None
    socket = WebsocketCommunicator(application, f"/ws/marking/{answer.question_id}/", headers=[ORIGIN])
    connected, _ = await socket.connect()
    assert not connected
