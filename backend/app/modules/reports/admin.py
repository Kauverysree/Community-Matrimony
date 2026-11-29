"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.reports.core import settings
from app.modules.reports.db import engine
from app.modules.reports.models import DailyStats, RevenueReport, UserEngagement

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


class DailyStatsAdmin(ModelView, model=DailyStats):
    name_plural = "Daily Stats"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        DailyStats.date, DailyStats.total_profiles, DailyStats.new_registrations,
        DailyStats.successful_matches,
    ]
    column_sortable_list = [DailyStats.date]


class RevenueReportAdmin(ModelView, model=RevenueReport):
    name_plural = "Revenue Reports"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [RevenueReport.date, RevenueReport.total_revenue, RevenueReport.subscriptions_revenue]
    column_sortable_list = [RevenueReport.date]


class UserEngagementAdmin(ModelView, model=UserEngagement):
    name_plural = "User Engagement"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        UserEngagement.profile_id, UserEngagement.login_count,
        UserEngagement.profile_views, UserEngagement.last_active,
    ]
    column_sortable_list = [UserEngagement.last_active]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Reports Service DB Viewer",
    )
    admin.add_view(DailyStatsAdmin)
    admin.add_view(RevenueReportAdmin)
    admin.add_view(UserEngagementAdmin)
