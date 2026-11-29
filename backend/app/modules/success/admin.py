"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.success.core import settings
from app.modules.success.db import engine
from app.modules.success.models import Match, SuccessStory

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


class MatchAdmin(ModelView, model=Match):
    name_plural = "Matches"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        Match.bride_id, Match.groom_id, Match.status,
        Match.matched_date, Match.married_date,
    ]
    column_sortable_list = [Match.matched_date]


class SuccessStoryAdmin(ModelView, model=SuccessStory):
    name_plural = "Success Stories"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        SuccessStory.title, SuccessStory.match_id, SuccessStory.published,
        SuccessStory.views, SuccessStory.created_at,
    ]
    column_searchable_list = [SuccessStory.title]
    column_sortable_list = [SuccessStory.created_at, SuccessStory.views]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Success Stories Service DB Viewer",
    )
    admin.add_view(MatchAdmin)
    admin.add_view(SuccessStoryAdmin)
