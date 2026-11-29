"""Authorization: a user must never be able to read/write another pair's
conversation by guessing/changing conversation_id (plan section 15/21)."""

import uuid

import pytest

from tests.chat.conftest import auth_headers


@pytest.mark.asyncio
async def test_stranger_cannot_access_someone_elses_conversation(client):
    user_a_id, headers_a = auth_headers()
    user_b_id, headers_b = auth_headers()
    _, headers_stranger = auth_headers()

    created = await client.post("/api/v1/conversations", json={"recipient_user_id": user_b_id}, headers=headers_a)
    conversation_id = created.json()["id"]

    get_resp = await client.get(f"/api/v1/conversations/{conversation_id}", headers=headers_stranger)
    assert get_resp.status_code == 403

    messages_resp = await client.get(f"/api/v1/conversations/{conversation_id}/messages", headers=headers_stranger)
    assert messages_resp.status_code == 403

    send_resp = await client.post(
        f"/api/v1/conversations/{conversation_id}/messages", json={"content": "sneaky"}, headers=headers_stranger
    )
    assert send_resp.status_code == 403

    read_resp = await client.post(f"/api/v1/conversations/{conversation_id}/read", headers=headers_stranger)
    assert read_resp.status_code == 403


@pytest.mark.asyncio
async def test_nonexistent_conversation_id_is_404_not_403(client):
    _, headers = auth_headers()
    response = await client.get(f"/api/v1/conversations/{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404
