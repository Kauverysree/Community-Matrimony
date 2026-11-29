"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.documents.core import settings
from app.modules.documents.db import engine
from app.modules.documents.models import Document, StorageQuota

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


class DocumentAdmin(ModelView, model=Document):
    name_plural = "Documents"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        Document.profile_id, Document.profile_type, Document.document_type,
        Document.status, Document.created_at,
    ]
    column_searchable_list = [Document.document_type]
    column_sortable_list = [Document.created_at, Document.status]


class StorageQuotaAdmin(ModelView, model=StorageQuota):
    name_plural = "Storage Quotas"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [StorageQuota.profile_id, StorageQuota.max_storage_mb, StorageQuota.used_storage_mb]
    column_sortable_list = [StorageQuota.used_storage_mb]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Documents Service DB Viewer",
    )
    admin.add_view(DocumentAdmin)
    admin.add_view(StorageQuotaAdmin)
