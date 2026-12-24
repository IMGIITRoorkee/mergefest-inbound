import datetime
import json

import pytest
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator

from Inbound.asgi import application
from mainapp.models import User
from tests.test_websockets import ORIGIN, session_cookie


@pytest.mark.django_db(transaction=True)
async def test_live_chat_messages_say_which_time_zone_their_time_is_in():
    await sync_to_async(User.objects.get_or_create)(
        username="23114001", defaults={"name": "Aarav Sharma", "year": 4}
    )
    communicator = WebsocketCommunicator(
        application, "/ws/chat/0/", headers=[ORIGIN, await session_cookie("23114001")]
    )
    connected, _ = await communicator.connect()
    assert connected
    await communicator.send_json_to({"message": "Panel A is free"})
    answer = await communicator.receive_json_from()
    await communicator.disconnect()

    time = datetime.datetime.fromisoformat(json.loads(answer["data"]["message"])["time"])
    assert time.utcoffset() is not None
    assert abs(datetime.datetime.now(datetime.timezone.utc) - time) < datetime.timedelta(minutes=1)
