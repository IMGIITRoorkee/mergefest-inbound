import json
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from mainapp.serializers import ChatsDefaultSerializer
from asgiref.sync import sync_to_async
from channels.db import database_sync_to_async
from django.utils import timezone
from mainapp.models import Question, User
from mainapp.permissions import can_see_marks
from mainapp.serializers import UserNameSerializer


@database_sync_to_async
def return_validated_serializer(data):
    serializer = ChatsDefaultSerializer(data=data)
    if serializer.is_valid():
        serializer.save()


@database_sync_to_async
def return_sender_object(data):
    sender = User.objects.get(pk=data["sender"])
    serializer = UserNameSerializer(sender)
    return serializer.data


class LoggedInConsumer(AsyncJsonWebsocketConsumer):
    """Refuses the connection unless the session belongs to a logged-in user."""

    def is_logged_in(self):
        user = self.scope.get("user")
        return user is not None and user.is_authenticated


class AsyncIMGUser(LoggedInConsumer):
    groups = ["IMG"]

    async def connect(self):
        if not self.is_logged_in():
            await self.close()
            return
        await self.channel_layer.group_add(group="IMG", channel=self.channel_name)

        await self.accept()

    async def receive_json(self, text_data, **kwargs):
        await self.send_json(
            {
                "data": text_data.get("message"),
            }
        )

    async def echo_message(self, message):
        await self.send_json(
            {
                "data": message,
            }
        )

    async def disconnect(self, code):
        await self.channel_layer.group_discard(group="IMG", channel=self.channel_name)
        await super().disconnect(code)


class AsyncChatUser(LoggedInConsumer):
    groups = ["Chat"]

    async def connect(self):
        if not self.is_logged_in():
            await self.close()
            return
        if self.scope["url_route"]["kwargs"]["room_name"] != 0:
            self.room_name = self.scope["url_route"]["kwargs"]["room_name"]
            self.room_group_name = "chat_%s" % self.room_name
        else:
            self.room_name = "Chat"
            self.room_group_name = "Chat"
        await self.channel_layer.group_add(group=self.room_group_name, channel=self.channel_name)
        await self.accept()

    async def echo_message(self, message):
        await self.send_json({"data": message})

    async def receive_json(self, data, **kwargs):
        # With its time zone, as the API sends it, so the page shows the same time after a reload.
        data["time"] = timezone.now().isoformat()
        # The sender is whoever is logged in, never what the client says.
        data["sender"] = self.scope["user"].pk
        await return_validated_serializer(data)
        sender = await return_sender_object(data)
        data["sender"] = json.dumps(sender)
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                "type": "echo_message",
                "message": json.dumps(data, indent=4, sort_keys=True, default=str),
            },
        )

    async def disconnect(self, code):
        await self.channel_layer.group_discard(group="Chat", channel=self.channel_name)
        await super().disconnect(code)


class AsyncIMGPanelUser(LoggedInConsumer):
    groups = ["Panel"]

    async def connect(self):
        if not self.is_logged_in():
            await self.close()
            return
        await self.channel_layer.group_add(group="Panel", channel=self.channel_name)

        await self.accept()

    async def receive_json(self, text_data, **kwargs):
        await self.send_json(
            {
                "data": text_data.get("message"),
            }
        )

    async def echo_message(self, message):
        await self.send_json(
            {
                "data": message,
            }
        )

    async def disconnect(self, code):
        await self.channel_layer.group_discard(group="Panel", channel=self.channel_name)
        await super().disconnect(code)


def marking_group(question_id):
    return f"marking_{int(question_id)}"


@database_sync_to_async
def can_mark(user, question_id):
    question = Question.objects.select_related("section__round__season").filter(pk=question_id).first()
    return question is not None and can_see_marks(user, question.section.round.season)


class MarkingConsumer(LoggedInConsumer):
    """Who is marking which answer of one question, and each mark as it's saved.

    The server keeps no list of who is where. Markers repeat it every few seconds and are forgotten when they
    stop, so nobody can leave an answer locked. Messages name the mark row, never the candidate.
    """

    group = None

    async def connect(self):
        question_id = self.scope["url_route"]["kwargs"]["question_id"]
        if not self.is_logged_in() or not await can_mark(self.scope["user"], question_id):
            await self.close()
            return
        self.group = marking_group(question_id)
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()
        # Asks everyone already here to say where they are.
        await self.tell_everyone({"kind": "joined"})

    async def receive_json(self, content, **kwargs):
        answer = content.get("answer") if isinstance(content, dict) else None
        await self.say_where(answer if type(answer) is int else None)

    async def disconnect(self, code):
        if self.group:
            await self.channel_layer.group_discard(self.group, self.channel_name)
            await self.say_where(None)
        await super().disconnect(code)

    async def say_where(self, answer):
        # The marker is whoever is logged in, never what the client says.
        user = self.scope["user"]
        marker = {"username": user.username, "name": user.name}
        await self.tell_everyone({"kind": "marking", "answer": answer, "marker": marker})

    async def tell_everyone(self, event):
        await self.channel_layer.group_send(self.group, {"type": "marking_event", "event": event})

    async def marking_event(self, message):
        await self.send_json({"data": message["event"]})
