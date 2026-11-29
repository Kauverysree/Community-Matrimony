import pytest

from tests.chat.conftest import auth_headers


@pytest.mark.asyncio
async def test_create_conversation_returns_new_conversation(client):
    user_a_id, headers_a = auth_headers()

    response = await client.post("/api/v1/conversations", json={"recipient_user_id": user_a_id}, headers=headers_a)
    # Cannot start a conversation with yourself.
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_create_conversation_between_two_users(client):
    user_a_id, headers_a = auth_headers()
    user_b_id, _ = auth_headers()

    response = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)

    assert response.status_code == 201
    body = response.json()
    assert set(body["participant_user_ids"]) == {user_a_id, user_b_id}


@pytest.mark.asyncio
async def test_create_conversation_is_idempotent(client):
    """Starting a conversation with the same person twice returns the same
    thread instead of creating a duplicate (plan: dedupe by participant pair)."""
    user_a_id, headers_a = auth_headers()
    user_b_id, headers_b = auth_headers()

    first = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)
    second = await client.post("/api/v1/conversations", json={"recipient_user_id": user_a_id}, headers=headers_b)

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]


@pytest.mark.asyncio
async def test_list_conversations_shows_last_message_and_unread_count(client):
    user_a_id, headers_a = auth_headers()
    user_b_id, headers_b = auth_headers()

    created = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)
    conversation_id = created.json()["id"]

    await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "Hello there"}, headers=headers_a
    )
    await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "Second message"}, headers=headers_a
    )

    listing = await client.get("/api/v1/conversations", headers=headers_b)
    assert listing.status_code == 200
    items = listing.json()
    assert len(items) == 1
    assert items[0]["other_user_id"] == user_a_id
    assert items[0]["last_message"]["content"] == "Second message"
    assert items[0]["unread_count"] == 2


@pytest.mark.asyncio
async def test_mark_read_clears_unread_count_and_updates_sender_view(client):
    user_a_id, headers_a = auth_headers()
    user_b_id, headers_b = auth_headers()

    created = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)
    conversation_id = created.json()["id"]
    await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "Hello there"}, headers=headers_a
    )

    read = await client.post(f"/api/v1/conversations/{conversation_id}/read", headers=headers_b)
    assert read.status_code == 200
    assert read.json()["last_read_message_id"] is not None

    listing = await client.get("/api/v1/conversations", headers=headers_b)
    assert listing.json()[0]["unread_count"] == 0

    messages = await client.get(f"/api/v1/conversations/{conversation_id}/messages", headers=headers_a)
    assert messages.json()["messages"][0]["status"] == "read"
