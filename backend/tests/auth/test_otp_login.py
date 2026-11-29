"""Covers the OTP-based login flow (request code -> verify code -> tokens)
for both identifier types it accepts (email and phone), mirroring
test_login.py's coverage of the password flow: success returns tokens, and
failure paths (wrong code, unknown identifier) return the same generic 401
so account existence isn't leaked.
"""

from unittest.mock import AsyncMock

import pytest

from tests.auth.conftest import unique_email

TEST_PASSWORD = "CorrectHorseBattery9"


def unique_phone() -> str:
    import random

    return f"9{random.randint(100000000, 999999999)}"


async def _register(client, email, phone=None):
    payload = {"email": email, "password": TEST_PASSWORD}
    if phone:
        payload["phone"] = phone
    resp = await client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 201
    return resp.json()


async def _request_otp_and_capture_code(client, monkeypatch, identifier) -> str:
    captured = {}

    async def fake_send_otp(email_, phone_, channel, code):
        captured["code"] = code

    monkeypatch.setattr("app.modules.auth.api.v1.auth.notification_client.send_otp", AsyncMock(side_effect=fake_send_otp))

    resp = await client.post("/api/v1/auth/otp/login/request", json={"identifier": identifier})
    assert resp.status_code == 200
    assert "code" in captured
    return captured["code"]


@pytest.mark.asyncio
async def test_otp_login_success_via_email_returns_tokens_and_user(client, monkeypatch):
    email = unique_email()
    await _register(client, email)

    code = await _request_otp_and_capture_code(client, monkeypatch, email)

    response = await client.post("/api/v1/auth/otp/login/verify", json={"identifier": email, "code": code})

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == email
    assert "access_token" in body["tokens"]
    assert "refresh_token" in body["tokens"]


@pytest.mark.asyncio
async def test_otp_login_success_via_phone_returns_tokens_and_user(client, monkeypatch):
    email = unique_email()
    phone = unique_phone()
    await _register(client, email, phone=phone)

    code = await _request_otp_and_capture_code(client, monkeypatch, phone)

    response = await client.post("/api/v1/auth/otp/login/verify", json={"identifier": phone, "code": code})

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == email
    assert "access_token" in body["tokens"]


@pytest.mark.asyncio
async def test_otp_login_failure_wrong_code(client, monkeypatch):
    email = unique_email()
    await _register(client, email)
    await _request_otp_and_capture_code(client, monkeypatch, email)

    response = await client.post("/api/v1/auth/otp/login/verify", json={"identifier": email, "code": "000000"})

    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Invalid or expired code"


@pytest.mark.asyncio
async def test_otp_login_failure_unknown_identifier(client):
    response = await client.post(
        "/api/v1/auth/otp/login/verify", json={"identifier": unique_email(), "code": "123456"}
    )

    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Invalid or expired code"


@pytest.mark.asyncio
async def test_otp_login_request_unknown_identifier_returns_generic_message(client):
    response = await client.post("/api/v1/auth/otp/login/request", json={"identifier": unique_email()})

    assert response.status_code == 200
    assert response.json()["message"] == "If that account exists, a login code has been sent"
