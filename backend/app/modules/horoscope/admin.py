"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.horoscope.core import settings
from app.modules.horoscope.db import engine
from app.modules.horoscope.models import HoroscopeCompatibility, HoroscopeTemplateAudit, Nakshatra, Rasi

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


class RasiAdmin(ModelView, model=Rasi):
    name_plural = "Rasis"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Rasi.rasi_name, Rasi.description]
    column_searchable_list = [Rasi.rasi_name]


class NakshatraAdmin(ModelView, model=Nakshatra):
    name_plural = "Nakshatras"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Nakshatra.nakshatra_name, Nakshatra.rasi, Nakshatra.lucky_number, Nakshatra.lucky_color]
    column_searchable_list = [Nakshatra.nakshatra_name]


class HoroscopeCompatibilityAdmin(ModelView, model=HoroscopeCompatibility):
    name_plural = "Horoscope Compatibilities"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        HoroscopeCompatibility.bride_id, HoroscopeCompatibility.groom_id,
        HoroscopeCompatibility.compatibility_score, HoroscopeCompatibility.created_at,
    ]
    column_sortable_list = [HoroscopeCompatibility.created_at, HoroscopeCompatibility.compatibility_score]


class HoroscopeTemplateAuditAdmin(ModelView, model=HoroscopeTemplateAudit):
    """Read-only — writes only ever happen through PUT/POST
    /admin/horoscope/template*, which pair every change with an audit row
    (see app/services.py); editing here would bypass that trail."""

    name_plural = "Horoscope Template Audit"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        HoroscopeTemplateAudit.actor_user_id, HoroscopeTemplateAudit.action,
        HoroscopeTemplateAudit.target_id, HoroscopeTemplateAudit.created_at,
    ]
    column_sortable_list = [HoroscopeTemplateAudit.created_at]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Horoscope Service DB Viewer",
    )
    admin.add_view(RasiAdmin)
    admin.add_view(NakshatraAdmin)
    admin.add_view(HoroscopeCompatibilityAdmin)
    admin.add_view(HoroscopeTemplateAuditAdmin)
