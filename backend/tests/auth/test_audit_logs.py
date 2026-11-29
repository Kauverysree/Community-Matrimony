"""Covers GET /api/v1/audit-logs — read access to the audit trail written by
the /admin console (see app/core/admin.py). Restricted to audit:read, seeded
only on super_admin (see app/db/seed.py) — mirrors the /admin console itself
being super_admin-only.
"""

import pytest
from sqlalchemy import select

from tests.auth.conftest import unique_email


async def _seed_role_with_permissions(client, role_name: str, permission_codes: list[str]):
    from app.modules.auth.models.permission import Permission
    from app.modules.auth.models.role import Role
    from app.modules.auth.models.role_permission import RolePermission

    async with client.session_factory() as session:
        role = Role(name=role_name, description=f"Seeded {role_name}")
        session.add(role)
        await session.flush()
        for code in permission_codes:
            permission = Permission(code=code, description=f"Seeded {code}")
            session.add(permission)
            await session.flush()
            session.add(RolePermission(role_id=role.id, permission_id=permission.id))
        await session.commit()
        return role.id


async def _register_and_login(client, role_name: str, permission_codes: list[str]):
    from app.modules.auth.models.user import User
    from app.modules.auth.models.user_role import UserRole

    email = unique_email()
    password = "StrongPass123"
    resp = await client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert resp.status_code == 201
    user_id = resp.json()["id"]

    role_id = await _seed_role_with_permissions(client, role_name, permission_codes)
    async with client.session_factory() as session:
        session.add(UserRole(user_id=__import__("uuid").UUID(user_id), role_id=role_id))
        await session.commit()

    login = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['tokens']['access_token']}"}


@pytest.mark.asyncio
async def test_super_admin_can_list_audit_logs(client):
    from app.modules.auth.models.audit_log import AuditLog

    async with client.session_factory() as session:
        session.add(AuditLog(action="update", target_table="users", target_id="id=1", diff={"email": {"old": "a", "new": "b"}}))
        await session.commit()

    headers = await _register_and_login(client, "super_admin", ["audit:read"])
    response = await client.get("/api/v1/audit-logs", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["target_table"] == "users"


@pytest.mark.asyncio
async def test_plain_admin_without_audit_read_is_forbidden(client):
    headers = await _register_and_login(client, "admin", ["users:read"])

    response = await client.get("/api/v1/audit-logs", headers=headers)

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_unauthenticated_is_rejected(client):
    response = await client.get("/api/v1/audit-logs")
    assert response.status_code == 401
