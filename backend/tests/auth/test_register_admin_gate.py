"""Covers remediation item 1.1: POST /auth/register-admin must be reachable
in dev-like environments and return 404 in production-like environments.
See app/api/v1/auth.py::register_admin and app/core/config.py::Settings.is_production.
"""

import pytest

from app.modules.auth.core.config import settings
from tests.auth.conftest import seed_role, unique_email


@pytest.mark.asyncio
async def test_register_admin_works_in_development(client, monkeypatch):
    monkeypatch.setattr(settings, "environment", "development")
    await seed_role(client, "admin", "Seeded for test")

    response = await client.post(
        "/api/v1/auth/register-admin",
        json={"email": unique_email(), "password": "StrongPass123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert "admin" in body["roles"]


@pytest.mark.asyncio
async def test_register_admin_returns_404_in_production(client, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")

    response = await client.post(
        "/api/v1/auth/register-admin",
        json={"email": unique_email(), "password": "StrongPass123"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_register_admin_returns_404_for_unrecognized_environment(client, monkeypatch):
    # Anything not explicitly in the allow-list (development/staging/local/test)
    # must be treated as production-like - fail closed, not open.
    monkeypatch.setattr(settings, "environment", "some-new-env-nobody-configured")

    response = await client.post(
        "/api/v1/auth/register-admin",
        json={"email": unique_email(), "password": "StrongPass123"},
    )

    assert response.status_code == 404
