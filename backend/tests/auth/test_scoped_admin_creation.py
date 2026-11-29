"""Covers POST /auth/admin — a super admin creating a community/location-
scoped admin account. Only difference from a plain "admin" login: super_admin
also holds the admin:create permission (see app/db/seed.py), which is what
this route is gated on (see app/api/v1/auth.py::create_admin).
"""

import pytest

from tests.auth.conftest import unique_email, unique_username

ADMIN_PAYLOAD = {
    "email": "",
    "username": "",
    "password": "StrongPass123",
    "community": "Mudhaliyar",
    "district": "Coimbatore",
    "place": "Sulur",
    "full_name": "Test Admin",
    "religion": "Hindu",
    "sub_community": "Sengunthar",
}


async def _seed_role_with_permissions(client, role_name: str, permission_codes: list[str]) -> None:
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


async def _register_and_login(client, email: str, password: str, role_name: str, permission_codes: list[str]):
    resp = await client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert resp.status_code == 201

    await _seed_role_with_permissions(client, role_name, permission_codes)
    if role_name != "admin":
        # create_scoped_admin assigns the target user the "admin" role, which
        # must exist in the roles table regardless of which role the caller
        # (super_admin here) is granted.
        await _seed_role_with_permissions(client, "admin", [])

    async with client.session_factory() as session:
        from sqlalchemy import select

        from app.modules.auth.models.role import Role
        from app.modules.auth.models.user import User
        from app.modules.auth.repositories.role_repository import RoleRepository

        user = (await session.execute(select(User).where(User.email == email))).scalar_one()
        role = (await session.execute(select(Role).where(Role.name == role_name))).scalar_one()
        await RoleRepository(session).assign_role_to_user(user.id, role.id)
        await session.commit()

    login_resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login_resp.status_code == 200
    return login_resp.json()["tokens"]["access_token"]


@pytest.mark.asyncio
async def test_super_admin_can_create_scoped_admin(client):
    token = await _register_and_login(
        client, unique_email(), "SuperAdminPass1", "super_admin", ["admin:create"]
    )

    payload = {**ADMIN_PAYLOAD, "email": unique_email(), "username": unique_username()}
    response = await client.post(
        "/api/v1/auth/admin", json=payload, headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 201
    body = response.json()
    assert "admin" in body["roles"]
    assert body["community"] == "Mudhaliyar"
    assert body["district"] == "Coimbatore"
    assert body["place"] == "Sulur"


@pytest.mark.asyncio
async def test_plain_admin_without_admin_create_permission_is_forbidden(client):
    token = await _register_and_login(
        client, unique_email(), "AdminPass123", "admin", ["users:read", "users:manage"]
    )

    payload = {**ADMIN_PAYLOAD, "email": unique_email(), "username": unique_username()}
    response = await client.post(
        "/api/v1/auth/admin", json=payload, headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_unauthenticated_request_is_rejected(client):
    payload = {**ADMIN_PAYLOAD, "email": unique_email(), "username": unique_username()}
    response = await client.post("/api/v1/auth/admin", json=payload)

    assert response.status_code == 401


@pytest.mark.asyncio
async def test_duplicate_email_is_rejected(client):
    token = await _register_and_login(
        client, unique_email(), "SuperAdminPass1", "super_admin", ["admin:create"]
    )

    email = unique_email()
    payload = {**ADMIN_PAYLOAD, "email": email, "username": unique_username()}
    first = await client.post(
        "/api/v1/auth/admin", json=payload, headers={"Authorization": f"Bearer {token}"}
    )
    assert first.status_code == 201

    second = await client.post(
        "/api/v1/auth/admin", json=payload, headers={"Authorization": f"Bearer {token}"}
    )
    assert second.status_code == 409
