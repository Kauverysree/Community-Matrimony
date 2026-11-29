"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Mirrors
bride-service/app/admin.py exactly (login delegates to the User Service's
/api/v1/auth/login) — see that file for why each service runs its own
console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.groom.core.config import settings
from app.modules.groom.db.session import engine
from app.modules.groom.models.hobby import ProfileHobby, ProfileInterest
from app.modules.groom.models.preference import PartnerPreference
from app.modules.groom.models.profile import GroomProfile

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
        token = request.session.get("access_token")
        if not token:
            return False
        try:
            payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        except JWTError:
            return False
        return not set(payload.get("roles", [])).isdisjoint(ADMIN_CONSOLE_ROLES)


class GroomProfileAdmin(ModelView, model=GroomProfile):
    name_plural = "Groom Profiles"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        GroomProfile.profile_code, GroomProfile.status, GroomProfile.name,
        GroomProfile.mobile_number, GroomProfile.email, GroomProfile.community,
        GroomProfile.district, GroomProfile.created_at,
    ]
    column_searchable_list = [GroomProfile.profile_code, GroomProfile.name, GroomProfile.mobile_number]
    column_sortable_list = [GroomProfile.created_at, GroomProfile.name]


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
        title="Community Matrimony — Groom Service DB Viewer",
    )
    admin.add_view(GroomProfileAdmin)
    admin.add_view(ProfileHobbyAdmin)
    admin.add_view(ProfileInterestAdmin)
    admin.add_view(PartnerPreferenceAdmin)
