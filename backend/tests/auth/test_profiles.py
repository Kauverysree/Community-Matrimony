"""Covers POST/GET/PATCH/DELETE /api/v1/profiles — bride/groom profile
persistence and community-admin scope enforcement (see
app/services/profile_service.py). A scoped admin (User.community set) may
only create/see/edit profiles stamped with their own (community, district);
an unscoped admin (e.g. super_admin) sees everything. Scope is enforced both
at the list-filter level and object-level (by id), per requirement: a scoped
admin must not reach another community's profile by changing an id.
"""

import uuid

import pytest
from sqlalchemy import select

from tests.auth.conftest import unique_email

PROFILE_PAYLOAD = {
    "profile_type": "bride",
    "password": "ProfilePass123",
    "name": "Test Profile",
    "date_of_birth": "1998-05-10",
    "height": "5'4\"",
    "marital_status": "Never Married",
    "mother_tongue": "Tamil",
    "religion": "Hindu",
    "mobile_number": "9876543210",
    "email": "profile-contact@example.com",
    "state": "Tamil Nadu",
    "highest_qualification": "B.E CSE",
    "occupation": "Software Engineer",
}


async def _seed_role_with_permissions(client, role_name: str, permission_codes: list[str]):
    from app.modules.auth.models.permission import Permission
    from app.modules.auth.models.role import Role
    from app.modules.auth.models.role_permission import RolePermission

    async with client.session_factory() as session:
        existing = (await session.execute(select(Role).where(Role.name == role_name))).scalar_one_or_none()
        role = existing or Role(name=role_name, description=f"Seeded {role_name}")
        if not existing:
            session.add(role)
            await session.flush()
        for code in permission_codes:
            permission = (await session.execute(select(Permission).where(Permission.code == code))).scalar_one_or_none()
            if not permission:
                permission = Permission(code=code, description=f"Seeded {code}")
                session.add(permission)
                await session.flush()
            has_it = (
                await session.execute(
                    select(RolePermission).where(
                        RolePermission.role_id == role.id, RolePermission.permission_id == permission.id
                    )
                )
            ).scalar_one_or_none()
            if not has_it:
                session.add(RolePermission(role_id=role.id, permission_id=permission.id))
        await session.commit()
        return role.id


async def _create_admin_and_login(
    client, *, community: str | None, district: str | None, place: str | None,
    permission_codes: list[str] = ("profiles:read", "profiles:manage"),
):
    from app.modules.auth.models.user import User
    from app.modules.auth.models.user_role import UserRole

    email = unique_email()
    password = "StrongPass123"
    resp = await client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert resp.status_code == 201
    user_id = resp.json()["id"]

    role_id = await _seed_role_with_permissions(client, "admin", list(permission_codes))

    async with client.session_factory() as session:
        user = (await session.execute(select(User).where(User.id == uuid.UUID(user_id)))).scalar_one()
        user.community, user.district, user.place = community, district, place
        session.add(UserRole(user_id=user.id, role_id=role_id))
        await session.commit()

    login = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    token = login.json()["tokens"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_scoped_admin_create_profile_is_stamped_with_own_scope(client):
    headers = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")

    response = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=headers)

    assert response.status_code == 201
    body = response.json()
    assert body["community"] == "Mudhaliyar"
    assert body["district"] == "Coimbatore"
    assert body["place"] == "Sulur"
    assert body["profile_code"].startswith("CMB")
    assert body["status"] == "pending_approval"


@pytest.mark.asyncio
async def test_scoped_admin_cannot_override_own_scope_via_payload(client):
    """A submitted community/district in the payload must be ignored for a
    scoped admin — otherwise a Mudhaliyar admin could author an Iyer-scoped
    profile just by filling in a different value in the form."""
    headers = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")

    payload = {**PROFILE_PAYLOAD, "community": "Iyer", "district": "Chennai", "place": "T Nagar"}
    response = await client.post("/api/v1/profiles", json=payload, headers=headers)

    assert response.status_code == 201
    body = response.json()
    assert body["community"] == "Mudhaliyar"
    assert body["district"] == "Coimbatore"


@pytest.mark.asyncio
async def test_scoped_admin_list_only_sees_own_community(client):
    admin_a = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")
    admin_b = await _create_admin_and_login(client, community="Iyer", district="Chennai", place="T Nagar")

    create_a = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=admin_a)
    create_b = await client.post(
        "/api/v1/profiles",
        json={**PROFILE_PAYLOAD, "profile_type": "groom", "email": unique_email(), "mobile_number": "9876500000"},
        headers=admin_b,
    )
    assert create_a.status_code == 201 and create_b.status_code == 201

    list_a = await client.get("/api/v1/profiles", headers=admin_a)
    assert list_a.status_code == 200
    ids_a = {p["id"] for p in list_a.json()}
    assert create_a.json()["id"] in ids_a
    assert create_b.json()["id"] not in ids_a


@pytest.mark.asyncio
async def test_scoped_admin_cannot_fetch_another_communitys_profile_by_id(client):
    """Object-level check: guessing/knowing another community's profile id
    must still be denied, not just filtered out of the list view."""
    admin_a = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")
    admin_b = await _create_admin_and_login(client, community="Iyer", district="Chennai", place="T Nagar")

    created = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=admin_a)
    profile_id = created.json()["id"]

    response = await client.get(f"/api/v1/profiles/{profile_id}", headers=admin_b)
    assert response.status_code == 403

    patch = await client.patch(f"/api/v1/profiles/{profile_id}", json={"name": "Hijacked"}, headers=admin_b)
    assert patch.status_code == 403

    delete = await client.delete(f"/api/v1/profiles/{profile_id}", headers=admin_b)
    assert delete.status_code == 403


@pytest.mark.asyncio
async def test_unscoped_admin_sees_all_communities(client):
    scoped = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")
    unscoped = await _create_admin_and_login(client, community=None, district=None, place=None)

    created = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=scoped)
    assert created.status_code == 201

    listing = await client.get("/api/v1/profiles", headers=unscoped)
    assert listing.status_code == 200
    assert created.json()["id"] in {p["id"] for p in listing.json()}

    detail = await client.get(f"/api/v1/profiles/{created.json()['id']}", headers=unscoped)
    assert detail.status_code == 200


@pytest.mark.asyncio
async def test_create_profile_without_permission_is_forbidden(client):
    headers = await _create_admin_and_login(client, community=None, district=None, place=None, permission_codes=["users:read"])

    response = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=headers)

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_profile_unauthenticated_is_rejected(client):
    response = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_update_and_delete_profile_within_scope(client):
    headers = await _create_admin_and_login(client, community="Mudhaliyar", district="Coimbatore", place="Sulur")
    created = await client.post("/api/v1/profiles", json=PROFILE_PAYLOAD, headers=headers)
    profile_id = created.json()["id"]

    patch = await client.patch(f"/api/v1/profiles/{profile_id}", json={"status": "approved"}, headers=headers)
    assert patch.status_code == 200
    assert patch.json()["status"] == "approved"

    delete = await client.delete(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert delete.status_code == 204

    getresp = await client.get(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert getresp.status_code == 404


@pytest.mark.asyncio
async def test_empty_list_returns_empty_array_not_fake_rows(client):
    headers = await _create_admin_and_login(client, community="NoDataCommunity", district="Nowhere", place="Nowhere")

    response = await client.get("/api/v1/profiles", headers=headers)

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_search_filters_by_name_email_mobile(client):
    headers = await _create_admin_and_login(client, community=None, district=None, place=None)
    await client.post("/api/v1/profiles", json={**PROFILE_PAYLOAD, "name": "Searchable Person"}, headers=headers)
    await client.post("/api/v1/profiles", json={**PROFILE_PAYLOAD, "name": "Someone Else", "email": "other@example.com", "mobile_number": "9999999999"}, headers=headers)

    response = await client.get("/api/v1/profiles", params={"search": "Searchable"}, headers=headers)

    assert response.status_code == 200
    names = [p["name"] for p in response.json()]
    assert names == ["Searchable Person"]
