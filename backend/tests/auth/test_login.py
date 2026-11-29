"""Covers login success and login failure paths (audit item: login logging /
general login correctness), plus that failure does not leak whether an
account exists vs. a wrong password (both return the same generic message).
"""

import pytest

from tests.auth.conftest import unique_email

TEST_PASSWORD = "CorrectHorseBattery9"


async def _register(client, email):
    resp = await client.post("/api/v1/auth/register", json={"email": email, "password": TEST_PASSWORD})
    assert resp.status_code == 201
    return resp.json()


@pytest.mark.asyncio
async def test_login_success_returns_tokens_and_user(client):
    email = unique_email()
    await _register(client, email)

    response = await client.post("/api/v1/auth/login", json={"email": email, "password": TEST_PASSWORD})

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == email
    assert "access_token" in body["tokens"]
    assert "refresh_token" in body["tokens"]


@pytest.mark.asyncio
async def test_login_failure_wrong_password(client):
    email = unique_email()
    await _register(client, email)

    response = await client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword123"})

    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Invalid email or password"


@pytest.mark.asyncio
async def test_login_failure_unknown_email(client):
    response = await client.post(
        "/api/v1/auth/login", json={"email": unique_email(), "password": "WhateverPassword1"}
    )

    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Invalid email or password"
