import pytest
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator
from django.test import Client

from Inbound.asgi import application
from mainapp.models import Chats, User

ORIGIN = (b"origin", b"http://localhost:3000")


@sync_to_async
def session_cookie(username):
    client = Client()
    client.force_login(User.objects.get(username=username))
    return (b"cookie", f"sessionid={client.cookies['sessionid'].value}".encode())


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("path", ["/ws/chat/0/", "/ws/anchor", "/ws/panelws/"])
async def test_logged_out_connections_are_refused(path):
    communicator = WebsocketCommunicator(application, path, headers=[ORIGIN])
    connected, _ = await communicator.connect()
    assert not connected


@pytest.mark.django_db(transaction=True)
async def test_chat_messages_are_sent_as_the_logged_in_user():
    await sync_to_async(User.objects.get_or_create)(
        username="23114001", defaults={"name": "Aarav Sharma", "year": 4}
    )
    await sync_to_async(User.objects.get_or_create)(
        username="23115002", defaults={"name": "Meera Iyer", "year": 4}
    )
    await sync_to_async(Chats.objects.all().delete)()

    communicator = WebsocketCommunicator(
        application, "/ws/chat/0/", headers=[ORIGIN, await session_cookie("23114001")]
    )
    connected, _ = await communicator.connect()
    assert connected

    # Claims to be Meera, but the session is Aarav's.
    await communicator.send_json_to({"message": "Panel A is free", "sender": "23115002"})
    await communicator.receive_json_from()
    await communicator.disconnect()

    chat = await sync_to_async(Chats.objects.get)()
    assert chat.message == "Panel A is free"
    assert chat.sender_id == "23114001"
