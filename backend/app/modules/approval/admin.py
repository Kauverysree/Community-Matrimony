"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import uuid
from datetime import datetime, timedelta, timezone

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.approval.core.config import settings
from app.modules.approval.db.session import engine
from app.modules.approval.models import ApprovalHistory, ApprovalQueue, MemberInterest

ADMIN_CONSOLE_ROLES = {"super_admin"}

PROFILE_SERVICE_URLS = {
    "bride": settings.bride_service_url,
    "groom": settings.groom_service_url,
}


def _mint_internal_service_token() -> str:
    """Short-lived token this console mints itself (same shared JWT secret
    every service already trusts) so it can look up a profile's own record
    in bride-service/groom-service's database without forwarding the admin's
    login token around. No DB lookup happens on the receiving end — profiles:read
    is embedded in the claims and checked from the token alone, same as any
    other inter-service call in this system."""

    now = datetime.now(timezone.utc)
    payload = {
        "sub": "approval-service",
        "type": "access",
        "roles": ["service"],
        "permissions": ["profiles:read"],
        "iat": now,
        "exp": now + timedelta(seconds=30),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def _fetch_profile_display(profile_id: uuid.UUID, profile_type: str) -> str:
    """Dynamically resolves profile_id/profile_type to the actual profile's
    name + code by calling the owning service (bride-service or groom-service)
    instead of showing a bare UUID. Falls back to the raw id if the profile
    can't be reached — the owning service is the source of truth, not this queue."""

    base_url = PROFILE_SERVICE_URLS.get(profile_type)
    if not base_url:
        return str(profile_id)

    try:
        response = httpx.get(
            f"{base_url}/api/v1/profiles/{profile_id}",
            headers={"Authorization": f"Bearer {_mint_internal_service_token()}"},
            timeout=5.0,
        )
        response.raise_for_status()
        profile = response.json()
        return f"{profile['name']} ({profile['profile_code']})"
    except (httpx.HTTPError, KeyError, ValueError):
        return str(profile_id)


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


class ApprovalQueueAdmin(ModelView, model=ApprovalQueue):
    name_plural = "Approval Queue"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        ApprovalQueue.profile_id, ApprovalQueue.profile_type, ApprovalQueue.status,
        ApprovalQueue.community, ApprovalQueue.district, ApprovalQueue.assigned_admin_id,
        ApprovalQueue.reviewed_by, ApprovalQueue.reviewed_at, ApprovalQueue.created_at,
    ]
    column_sortable_list = [ApprovalQueue.created_at, ApprovalQueue.status]
    column_formatters = {
        ApprovalQueue.profile_id: lambda m, a: _fetch_profile_display(m.profile_id, m.profile_type),
    }
    column_formatters_detail = {
        ApprovalQueue.profile_id: lambda m, a: _fetch_profile_display(m.profile_id, m.profile_type),
    }


class ApprovalHistoryAdmin(ModelView, model=ApprovalHistory):
    name_plural = "Approval History"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        ApprovalHistory.approval_id, ApprovalHistory.old_status,
        ApprovalHistory.new_status, ApprovalHistory.changed_by, ApprovalHistory.changed_at,
    ]
    column_sortable_list = [ApprovalHistory.changed_at]


class MemberInterestAdmin(ModelView, model=MemberInterest):
    name_plural = "Member Interests"
    can_create = False
    can_edit = True
    can_delete = True
    column_list = [
        MemberInterest.sender_profile_id, MemberInterest.receiver_profile_id, MemberInterest.status,
        MemberInterest.sender_user_id, MemberInterest.receiver_user_id,
        MemberInterest.responded_at, MemberInterest.created_at,
    ]
    column_sortable_list = [MemberInterest.created_at, MemberInterest.status]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Approval Service DB Viewer",
    )
    admin.add_view(ApprovalQueueAdmin)
    admin.add_view(ApprovalHistoryAdmin)
    admin.add_view(MemberInterestAdmin)
