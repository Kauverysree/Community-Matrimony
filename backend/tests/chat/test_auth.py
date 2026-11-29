"""REST authentication: every /api/v1 endpoint requires a valid bearer
token minted with the shared JWT secret (see app/core/security.py)."""

import uuid

import pytest

from tests.chat.conftest import auth_headers


@pytest.mark.asyncio
async def test_list_conversations_without_token_is_rejected(client):
    response = await client.get("/api/v1/conversations")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_list_conversations_with_garbage_token_is_rejected(client):
    response = await client.get("/api/v1/conversations", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_create_conversation_without_token_is_rejected(client):
    response = await client.post("/api/v1/conversations", json={"recipient_user_id": str(uuid.uuid4())})
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_valid_token_is_accepted(client):
    _, headers = auth_headers()
    response = await client.get("/api/v1/conversations", headers=headers)
    assert response.status_code == 200
    assert response.json() == []
