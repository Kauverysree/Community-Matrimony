import pytest

from tests.chat.conftest import auth_headers


async def _create_conversation(client) -> tuple[str, dict, str, dict, str]:
    user_a_id, headers_a = auth_headers()
    user_b_id, headers_b = auth_headers()
    created = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)
    return user_a_id, headers_a, user_b_id, headers_b, created.json()["id"]


@pytest.mark.asyncio
async def test_send_and_persist_message(client):
    user_a_id, headers_a, _, _, conversation_id = await _create_conversation(client)

    response = await client.post(
        f"/api/v1/conversations/{conversation_id}/messages",
        json={"content": "Hello!", "client_message_id": "local-1"},
        headers=headers_a,
    )

    assert response.status_code == 201
    body = response.json()
    assert body["content"] == "Hello!"
    assert body["sender_id"] == user_a_id
    assert body["status"] == "sent"
    assert body["client_message_id"] == "local-1"

    # Persisted: a fresh GET returns it (not just an in-memory echo).
    messages = await client.get(f"/api/v1/conversations/{conversation_id}/messages", headers=headers_a)
    assert messages.status_code == 200
    assert [m["content"] for m in messages.json()["messages"]] == ["Hello!"]


@pytest.mark.asyncio
async def test_empty_message_is_rejected(client):
    _, headers_a, _, _, conversation_id = await _create_conversation(client)

    response = await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "   "}, headers=headers_a
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_oversized_message_is_rejected(client):
    _, headers_a, _, _, conversation_id = await _create_conversation(client)

    response = await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "x" * 5000}, headers=headers_a
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_unsupported_message_type_is_rejected(client):
    _, headers_a, _, _, conversation_id = await _create_conversation(client)

    response = await client.post(
        f"/api/v1/conversations/{conversation_id}/messages",
        json={"content": "hi", "message_type": "image"},
        headers=headers_a,
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_message_pagination_cursor(client):
    _, headers_a, _, _, conversation_id = await _create_conversation(client)

    for i in range(5):
        await client.post(
            f"/api/v1/conversations/{conversation_id}/messages", json={"content": f"msg-{i}"}, headers=headers_a
        )

    first_page = await client.get(
        f"/api/v1/conversations/{conversation_id}/messages", params={"limit": 2}, headers=headers_a
    )
    assert first_page.status_code == 200
    body = first_page.json()
    assert len(body["messages"]) == 2
    assert body["has_more"] is True
    assert [m["content"] for m in body["messages"]] == ["msg-3", "msg-4"]

    oldest_id = body["messages"][0]["id"]
    second_page = await client.get(
        f"/api/v1/conversations/{conversation_id}/messages",
        params={"limit": 2, "before": oldest_id},
        headers=headers_a,
    )
    body2 = second_page.json()
    assert [m["content"] for m in body2["messages"]] == ["msg-1", "msg-2"]
