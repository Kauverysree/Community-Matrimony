"""Covers access control for the DB admin console mounted at /admin
(see app/core/admin.py): unauthenticated users, non-admin users, and plain
"admin"-role users (community admins) are all denied — only "super_admin"
clears the login gate for this raw, unscoped DB console.
"""

import uuid

import pytest

from tests.auth.conftest import seed_role, unique_email

TEST_PASSWORD = "CorrectHorseBattery9"


async def _register(client, email):
    resp = await client.post("/api/v1/auth/register", json={"email": email, "password": TEST_PASSWORD})
    assert resp.status_code == 201
    return resp.json()


async def _assign_role(client, user_id: str, role_name: str) -> None:
    await seed_role(client, role_name, role_name.title())
    from app.modules.auth.models.role import Role
    from app.modules.auth.models.user_role import UserRole
    from sqlalchemy import select

    async with client.session_factory() as session:
        role = (await session.execute(select(Role).where(Role.name == role_name))).scalar_one()
        session.add(UserRole(user_id=uuid.UUID(user_id), role_id=role.id))
        await session.commit()


async def _make_admin(client, user_id: str) -> None:
    await _assign_role(client, user_id, "admin")


@pytest.mark.asyncio
async def test_admin_db_list_requires_login(client):
    response = await client.get("/admin/user/list", follow_redirects=False)

    assert response.status_code == 302
    assert response.headers["location"].endswith("/admin/login")


@pytest.mark.asyncio
async def test_admin_db_login_rejects_non_admin_user(client):
    email = unique_email()
    await _register(client, email)

    response = await client.post("/admin/login", data={"username": email, "password": TEST_PASSWORD})

    # sqladmin re-renders the login form with an error (400) on failed auth,
    # rather than redirecting into the authenticated area.
    assert response.status_code == 400
    assert "Invalid credentials" in response.text


@pytest.mark.asyncio
async def test_admin_db_login_rejects_plain_admin_user(client):
    """A community admin (plain "admin" role, possibly with a community/
    district/place scope) must NOT reach the raw, unscoped DB console —
    only super_admin should. Tightened from admin-or-super_admin; see
    app/core/admin.py's ADMIN_CONSOLE_ROLES."""
    email = unique_email()
    user = await _register(client, email)
    await _make_admin(client, user["id"])

    response = await client.post("/admin/login", data={"username": email, "password": TEST_PASSWORD})

    assert response.status_code == 400
    assert "Invalid credentials" in response.text


@pytest.mark.asyncio
async def test_admin_db_login_accepts_super_admin_user(client):
    email = unique_email()
    user = await _register(client, email)
    await _assign_role(client, user["id"], "super_admin")

    response = await client.post(
        "/admin/login", data={"username": email, "password": TEST_PASSWORD}, follow_redirects=False
    )

    # sqladmin mounts against the module-level production engine (not the
    # get_db override the rest of this test suite uses), so a full
    # authenticated page render isn't exercisable against the in-memory test
    # DB here. The security-relevant behavior — a super_admin clears the
    # login gate and gets a signed session — is what this asserts.
    assert response.status_code == 302
    assert response.headers["location"].endswith("/admin/")
    assert "session" in response.cookies
