from typing import Any, Literal

from pydantic import BaseModel

EventType = Literal[
    "message.new",
    "message.delivered",
    "message.read",
    "typing.start",
    "typing.stop",
    "presence.online",
    "presence.offline",
]


class ChatEvent(BaseModel):
    """The envelope every WebSocket event uses, both inbound (client ->
    server, event in {message.send, typing.start, typing.stop}) and outbound
    (server -> client, event in EventType)."""

    event: str
    data: dict[str, Any]


class PubSubEnvelope(BaseModel):
    """Internal-only shape published to the Redis `chat:events` channel — one
    extra field (`target_user_ids`) beyond the public ChatEvent so every
    chat-service instance can decide, without a DB round trip, whether it
    holds a local WebSocket connection worth delivering to."""

    event: EventType
    target_user_ids: list[str]
    data: dict[str, Any]
