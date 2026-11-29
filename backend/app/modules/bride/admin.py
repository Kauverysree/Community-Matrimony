"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Unlike auth-service
(which owns the users/roles tables and can check a session-stored user id
against them), this service has no local users table — login instead
delegates to the User Service's /api/v1/auth/login and the admin session
stores the resulting access token, re-verified on every request the same
way app/core.py's get_current_user() verifies API requests. This also
avoids the multi-Admin-per-process bug documented in auth-service's
app/core/admin_services.py (sqladmin hardcodes its Starlette mount route
name to "admin", so multiple Admin instances sharing one process collide on
internal links) — one console per service, each in its own process, sidesteps
that entirely.
"""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.bride.core.config import settings
from app.modules.bride.db.session import engine
from app.modules.bride.models.hobby import ProfileHobby, ProfileInterest
from app.modules.bride.models.preference import PartnerPreference
from app.modules.bride.models.profile import BrideProfile

ADMIN_CONSOLE_ROLES = {"super_admin"}


class AdminAuth(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()
        email, password = form.get("username"), form.get("password")
        if not email or not password:
            return False

        async with httpx.AsyncClient(base_url=settings.user_service_url, timeout=10.0) as client:
            response = await client.post(
                "/api/v1/auth/login", json={"email": str(email), "password": str(password)}
            )
        if response.status_code != 200:
            return False

        body = response.json()
        access_token = body["tokens"]["access_token"]
        roles = set(body.get("user", {}).get("roles", []))
        if roles.isdisjoint(ADMIN_CONSOLE_ROLES):
            return False
        request.session["access_token"] = access_token
        return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        # Re-decoded on every request (not just cached) so an expired or
        # revoked token is locked out immediately, mirroring
        # app/core.py's get_current_user() for regular API requests.
        token = request.session.get("access_token")
        if not token:
            return False
        try:
            payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        except JWTError:
            return False
        return not set(payload.get("roles", [])).isdisjoint(ADMIN_CONSOLE_ROLES)


class BrideProfileAdmin(ModelView, model=BrideProfile):
    name_plural = "Bride Profiles"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        BrideProfile.profile_code, BrideProfile.status, BrideProfile.name,
        BrideProfile.mobile_number, BrideProfile.email, BrideProfile.community,
        BrideProfile.district, BrideProfile.created_at,
    ]
    column_searchable_list = [BrideProfile.profile_code, BrideProfile.name, BrideProfile.mobile_number]
    column_sortable_list = [BrideProfile.created_at, BrideProfile.name]


class ProfileHobbyAdmin(ModelView, model=ProfileHobby):
    name_plural = "Profile Hobbies"
    can_create = False
    can_edit = False
    can_delete = True
    column_list = [ProfileHobby.profile_id, ProfileHobby.hobby_name]
    column_searchable_list = [ProfileHobby.hobby_name]


class ProfileInterestAdmin(ModelView, model=ProfileInterest):
    name_plural = "Profile Interests"
    can_create = False
    can_edit = False
    can_delete = True
    column_list = [ProfileInterest.profile_id, ProfileInterest.interest_name]
    column_searchable_list = [ProfileInterest.interest_name]


class PartnerPreferenceAdmin(ModelView, model=PartnerPreference):
    name_plural = "Partner Preferences"
    can_create = False
    can_edit = True
    can_delete = True
    column_list = [
        PartnerPreference.profile_id, PartnerPreference.age_min, PartnerPreference.age_max,
        PartnerPreference.communities, PartnerPreference.lifestyle,
    ]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Bride Service DB Viewer",
    )
    admin.add_view(BrideProfileAdmin)
    admin.add_view(ProfileHobbyAdmin)
    admin.add_view(ProfileInterestAdmin)
    admin.add_view(PartnerPreferenceAdmin)
