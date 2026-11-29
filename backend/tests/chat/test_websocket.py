"""WebSocket auth/authorization/message-flow. Uses the sync `ws_client`
fixture (Starlette's TestClient) because httpx's async client has no
WebSocket support. See tests/conftest.py::ws_client for how it points the
WS handler's module-level DB/Redis lookups at the in-memory test DB and
fakeredis without running the app's real lifespan."""

import uuid

import pytest
from starlette.websockets import WebSocketDisconnect

from tests.chat.conftest import make_access_token


def _create_conversation_sync(ws_client, headers_a, recipient_user_id) -> str:
    response = ws_client.post(
        "/api/v1/conversations", json={"recipient_user_id": recipient_user_id}, headers=headers_a
    )
    assert response.status_code == 201
    return response.json()["id"]


def test_websocket_rejects_missing_token(ws_client):
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with ws_client.websocket_connect(f"/ws/chat/{uuid.uuid4()}"):
            pass
    assert exc_info.value.code == 1008


def test_websocket_rejects_invalid_token(ws_client):
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with ws_client.websocket_connect(f"/ws/chat/{uuid.uuid4()}?token=not-a-real-token"):
            pass
    assert exc_info.value.code == 1008


def test_websocket_rejects_non_participant(ws_client):
    user_a_id, token_a = make_access_token()
    user_b_id, _ = make_access_token()
    _, stranger_token = make_access_token()

    headers_a = {"Authorization": f"Bearer {token_a}"}
    conversation_id = _create_conversation_sync(ws_client, headers_a, user_b_id)

    with pytest.raises(WebSocketDisconnect) as exc_info:
        with ws_client.websocket_connect(f"/ws/chat/{conversation_id}?token={stranger_token}"):
            pass
    assert exc_info.value.code == 1008


def test_websocket_send_message_persists_and_acks(ws_client):
    user_a_id, token_a = make_access_token()
    user_b_id, token_b = make_access_token()
    headers_a = {"Authorization": f"Bearer {token_a}"}

    conversation_id = _create_conversation_sync(ws_client, headers_a, user_b_id)

    with ws_client.websocket_connect(f"/ws/chat/{conversation_id}?token={token_a}") as ws:
        ws.send_json({"event": "message.send", "data": {"content": "hello from A", "client_message_id": "c-1"}})
        ack = ws.receive_json()
        assert ack["event"] == "message.new"
        assert ack["data"]["content"] == "hello from A"
        assert ack["data"]["client_message_id"] == "c-1"

    # Persisted: fetchable over REST after the socket closes.
    messages = ws_client.get(f"/api/v1/conversations/{conversation_id}/messages", headers=headers_a)
    assert [m["content"] for m in messages.json()["messages"]] == ["hello from A"]


def test_websocket_read_event_marks_messages_read(ws_client):
    user_a_id, token_a = make_access_token()
    user_b_id, token_b = make_access_token()
    headers_a = {"Authorization": f"Bearer {token_a}"}

    conversation_id = _create_conversation_sync(ws_client, headers_a, user_b_id)

    with ws_client.websocket_connect(f"/ws/chat/{conversation_id}?token={token_a}") as ws_a:
        ws_a.send_json({"event": "message.send", "data": {"content": "hi B"}})
        ws_a.receive_json()

    with ws_client.websocket_connect(f"/ws/chat/{conversation_id}?token={token_b}") as ws_b:
        ws_b.send_json({"event": "message.read", "data": {}})
        ack = ws_b.receive_json()
        assert ack["event"] == "message.read"

    messages = ws_client.get(f"/api/v1/conversations/{conversation_id}/messages", headers=headers_a)
    assert messages.json()["messages"][0]["status"] == "read"


# NOTE: true cross-connection delivery (message.new / typing.* reaching a
# SECOND, concurrently-open WebSocket) is covered in tests/test_relay.py
# instead of here. Starlette's synchronous TestClient runs every
# websocket_connect() in its own dedicated background thread + event loop
# ("portal") — with two connections open at once that's two separate event
# loops, so the in-process Redis-relay task (which normally does this
# fan-out within a single process/event loop, see app/ws/relay.py) can't
# bridge them in this test harness. That's a test-harness artifact of
# Starlette's TestClient, not a real multi-instance limitation — production
# runs one event loop per process and every connection shares it, which is
# exactly what test_relay.py exercises directly.
