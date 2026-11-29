"""Django-admin-equivalent DB console mounted at /admin (see app/main.py).
Built on sqladmin, which plugs directly into the existing async SQLAlchemy
engine and models — unlike fastapi-admin (Tortoise ORM only), it needed no
model or migration rewrite. Every SQLAlchemy model in this service is
registered (see register_admin at the bottom of this file), including
Profile (bride/groom submissions, see app/models/profile.py) — there is
still no Subscription/Interest/Match/Notification model in this repo;
those belong to services that don't exist yet (see
docs/MICROSERVICES_ARCHITECTURE.md). Adding a future model is a 3-line
addition: subclass AuditedModelView (or ModelView directly for a read-only,
append-only table like AuditLog), then add it to the tuple passed to
admin.add_view() below.

Access is gated on the requesting user holding the "super_admin" role only
— NOT plain "admin" (tightened from admin-or-super_admin; see
ADMIN_CONSOLE_ROLES). This is a raw, unscoped database console: every
Community Admin row, every profile regardless of community, every table,
with no scope filtering — scoped admins have no business here and should
use the community-scoped application APIs (POST/GET /api/v1/profiles,
POST /api/v1/auth/admin) instead, which do enforce their community/district
scope. Checked against the same users/roles tables the rest of the service
uses — not a separate admin secret. That gate covers every route sqladmin
registers (list/details/create/edit/delete), so it is also the enforcement
point for "only Super Admin has unrestricted access" — there is no separate
per-action permission check to bypass.

Create + edit are enabled for the RBAC/identity tables (User, Role,
Permission, UserRole, RolePermission) — the records an operator legitimately
authors by hand. Three columns stay out of every form regardless, because
they are hashes application code depends on being produced by a specific
function, not free text an admin can retype: User.hashed_password,
RefreshToken.token_hash, OTP.code_hash, PasswordReset.token_hash. Retyping
one of those directly would either break the credential it belongs to or
(for hashed_password specifically) create an admin-side password-reset path
that bypasses the audited /password/reset flow. hashed_password is the one
exception: it's rendered as a blank password field (see _BlankPasswordField),
required on create and optional on edit (leave blank to keep the current
hash unchanged — see UserAdmin.on_model_change), and if filled in is
re-hashed via the same hash_password() the rest of the service uses.

Create stays OFF for RefreshToken, OTP, and PasswordReset: these rows are
system-issued security credentials (a session token, a login code, a
password-reset token) whose whole security model depends on the hash being
produced by the real issuance flow — an admin hand-crafting one from the UI
can't produce a hash that corresponds to any credential a user actually
holds, so a create form for them wouldn't be a "row an admin authors," it
would be a way to insert a plausible-looking but meaningless row. Row
identity (id) and timestamps (created_at, updated_at, the latter auto-set
via TimestampMixin's onupdate) are excluded from every form for the same
reason ordinary CRUD screens don't let you hand-edit primary keys or audit
timestamps.

Every create, edit, and delete on an audited view is recorded to audit_logs
(see app/models/audit_log.py) by AuditedModelView below, with the acting
admin's user id, the table and row affected, and a before/after diff — hash
columns are redacted in that diff even though they can't reach it as an edit
today, so a future column addition doesn't silently leak hash material into
the audit trail.

Deletes are hard deletes. Every dependent table (user_roles, role_permissions,
refresh_tokens, otp, password_reset) already declares
ForeignKey(..., ondelete="CASCADE") at the DB level (see the 0001_initial
migration), so Postgres itself removes dependents when a user/role/permission
row is deleted — no orphan rows are left for the admin to create by mistake.

Search + sort cover every list view (column_searchable_list /
column_sortable_list below); a dedicated filter-panel UI is a sqladmin
>=0.21 feature and this service is pinned to 0.20.1 because >=0.21 requires
starlette>=0.50 (see requirements.txt) — bumping it to unlock filters would
mean upgrading starlette service-wide, which is out of scope here and risks
regressions in every other starlette-dependent route.
"""

from datetime import date, datetime
from typing import Any
from uuid import UUID

from markupsafe import Markup
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request
from wtforms import Form, PasswordField
from wtforms.validators import InputRequired

from app.modules.auth.core.config import settings
from app.modules.auth.core.security import hash_password, verify_password
from app.modules.auth.db.session import AsyncSessionLocal, engine
from app.modules.auth.models.audit_log import AuditLog
from app.modules.auth.models.community_master import Community, SubCommunity
from app.modules.auth.models.master_list import MasterListItem
from app.modules.auth.models.otp import OTP
from app.modules.auth.models.password_reset import PasswordReset
from app.modules.auth.models.permission import Permission
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.refresh_token import RefreshToken
from app.modules.auth.models.role import Role
from app.modules.auth.models.role_permission import RolePermission
from app.modules.auth.models.user import User
from app.modules.auth.models.user_role import UserRole
from app.modules.auth.repositories.user_repository import UserRepository

# Columns holding hashes that must never round-trip through the admin UI as
# plain text — excluded from every form and redacted if they ever end up in
# an audit diff regardless.
SENSITIVE_COLUMNS = {"hashed_password", "token_hash", "code_hash"}
REDACTED = "***REDACTED***"

# Only super_admin clears the admin console's login gate — this is the raw,
# unscoped DB console, not the community-scoped application API. See module
# docstring for why plain "admin" was removed from this set.
ADMIN_CONSOLE_ROLES = {"super_admin"}


class AdminAuth(AuthenticationBackend):
    """`session_factory` defaults to the production AsyncSessionLocal but is
    swappable (see tests/test_admin_db.py) — sqladmin's Admin/ModelView wiring
    is bound to a single engine at mount time with no per-request override
    hook, but the auth backend's own DB lookups don't need that constraint,
    so we keep them testable against the same overridden session the rest of
    the test suite uses."""

    def __init__(self, secret_key: str) -> None:
        super().__init__(secret_key)
        self.session_factory = AsyncSessionLocal

    async def login(self, request: Request) -> bool:
        form = await request.form()
        email, password = form.get("username"), form.get("password")
        if not email or not password:
            return False

        async with self.session_factory() as session:
            user = await UserRepository(session).get_by_email(str(email))
            if not user or not user.is_active or not verify_password(str(password), user.hashed_password):
                return False
            role_names = {user_role.role.name for user_role in user.user_roles}
            if role_names.isdisjoint(ADMIN_CONSOLE_ROLES):
                return False
            request.session["admin_user_id"] = str(user.id)
            return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        # Re-verified on every request (not just cached in the session) so a
        # role revoked or an account deactivated after login is locked out
        # immediately rather than at next-login.
        user_id = request.session.get("admin_user_id")
        if not user_id:
            return False

        async with self.session_factory() as session:
            user = await session.get(User, user_id)
            if not user or not user.is_active:
                return False
            role_names = {user_role.role.name for user_role in user.user_roles}
            return not role_names.isdisjoint(ADMIN_CONSOLE_ROLES)


def _json_safe(value: Any) -> Any:
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


async def _write_audit_log(request: Request, *, action: str, target_table: str, target_id: str, diff: dict) -> None:
    actor_id = request.session.get("admin_user_id")
    async with AsyncSessionLocal() as session:
        session.add(
            AuditLog(
                actor_user_id=UUID(actor_id) if actor_id else None,
                action=action,
                target_table=target_table,
                target_id=target_id,
                diff=diff,
            )
        )
        await session.commit()


class _BlankPasswordField(PasswordField):
    """Always renders empty, never the stored bcrypt hash, and is treated as
    "leave unchanged" when submitted blank (see UserAdmin.on_model_change)."""

    def process_data(self, value: Any) -> None:
        self.data = ""


class AuditedModelView(ModelView):
    """Common base for every admin view: read + edit + hard delete, with
    every write recorded to audit_logs. can_create defaults on here — the
    RBAC/identity tables (User, Role, Permission, UserRole, RolePermission)
    are records an operator legitimately authors by hand. The three views
    where that story doesn't hold (RefreshToken, OTP, PasswordReset — system-
    issued credentials, see module docstring) override it back to False."""

    can_create = True
    can_edit = True
    can_delete = True
    can_export = False

    def _target_id(self, model: Any) -> str:
        return "|".join(f"{col.name}={getattr(model, col.name)}" for col in self.pk_columns)

    async def on_model_change(self, data: dict, model: Any, is_created: bool, request: Request) -> None:
        before = {}
        for key in data:
            if key in SENSITIVE_COLUMNS:
                continue
            if hasattr(model, key):
                before[key] = _json_safe(getattr(model, key))
        request.state.audit_before = before
        await super().on_model_change(data, model, is_created, request)

    async def after_model_change(self, data: dict, model: Any, is_created: bool, request: Request) -> None:
        await super().after_model_change(data, model, is_created, request)
        before = getattr(request.state, "audit_before", {})
        diff: dict[str, Any] = {}
        for key in data:
            if key in SENSITIVE_COLUMNS:
                if data.get(key):
                    diff[key] = {"old": REDACTED, "new": REDACTED}
                continue
            new_value = _json_safe(getattr(model, key, None))
            old_value = before.get(key)
            if old_value != new_value:
                diff[key] = {"old": old_value, "new": new_value}
        if diff:
            await _write_audit_log(
                request,
                action="create" if is_created else "update",
                target_table=self.model.__tablename__,
                target_id=self._target_id(model),
                diff=diff,
            )

    async def on_model_delete(self, model: Any, request: Request) -> None:
        snapshot = {}
        for col in self._mapper.columns:
            snapshot[col.name] = REDACTED if col.name in SENSITIVE_COLUMNS else _json_safe(getattr(model, col.name))
        request.state.audit_delete_snapshot = snapshot
        request.state.audit_delete_target_id = self._target_id(model)
        await super().on_model_delete(model, request)

    async def after_model_delete(self, model: Any, request: Request) -> None:
        await super().after_model_delete(model, request)
        await _write_audit_log(
            request,
            action="delete",
            target_table=self.model.__tablename__,
            target_id=getattr(request.state, "audit_delete_target_id", ""),
            diff={"deleted": getattr(request.state, "audit_delete_snapshot", {})},
        )


class UserAdmin(AuditedModelView, model=User):
    name_plural = "Users"
    column_list = [
        User.id, User.email, User.phone, User.is_active,
        User.is_email_verified, User.is_phone_verified,
        User.community, User.district, User.place, User.created_at,
    ]
    column_searchable_list = [User.email, User.phone]
    column_sortable_list = [User.created_at, User.email]
    # Read-only relationship display (requirement: "Relationship Display") —
    # role assignment itself is still done via UserRoleAdmin, consistent with
    # how the join table has always been managed here.
    column_details_list = [
        User.id, User.email, User.phone, User.is_active,
        User.is_email_verified, User.is_phone_verified,
        User.community, User.district, User.place,
        User.created_at, User.updated_at, User.user_roles,
    ]
    form_columns = [
        User.email, User.phone, User.is_active,
        User.is_email_verified, User.is_phone_verified, User.hashed_password,
        User.community, User.district, User.place,
    ]
    form_overrides = {"hashed_password": _BlankPasswordField}
    form_args = {"hashed_password": {"label": "Password (required on create, leave blank on edit to keep unchanged)"}}

    async def scaffold_form(self, rules: list[str] | None = None) -> type[Form]:
        # hashed_password maps to a NOT NULL column, so sqladmin's column
        # introspection always attaches InputRequired — appropriate for
        # every other field here, but wrong for this one, which is
        # deliberately optional (blank = "leave the current hash alone",
        # see on_model_change below and _BlankPasswordField above).
        form_class = await super().scaffold_form(rules)
        unbound = form_class.__dict__.get("hashed_password") or form_class.hashed_password
        unbound.kwargs["validators"] = [
            v for v in unbound.kwargs.get("validators", []) if not isinstance(v, InputRequired)
        ]
        return form_class

    async def on_model_change(self, data: dict, model: Any, is_created: bool, request: Request) -> None:
        new_password = data.get("hashed_password")
        if new_password:
            data["hashed_password"] = hash_password(new_password)
        elif is_created:
            # Unlike edit (blank = keep the current hash), there is no
            # existing hash to fall back to on create — a User row with no
            # hashed_password would violate the NOT NULL column and, worse,
            # leave an account no password could ever log into.
            raise ValueError("Password is required when creating a user")
        else:
            data.pop("hashed_password", None)
        await super().on_model_change(data, model, is_created, request)


class RoleAdmin(AuditedModelView, model=Role):
    name_plural = "Roles"
    column_list = [Role.id, Role.name, Role.description]
    column_searchable_list = [Role.name]
    column_sortable_list = [Role.name]
    column_details_list = [Role.id, Role.name, Role.description, Role.role_permissions, Role.user_roles]
    form_columns = [Role.name, Role.description]


class PermissionAdmin(AuditedModelView, model=Permission):
    name_plural = "Permissions"
    column_list = [Permission.id, Permission.code, Permission.description]
    column_searchable_list = [Permission.code]
    column_sortable_list = [Permission.code]
    column_details_list = [Permission.id, Permission.code, Permission.description, Permission.role_permissions]
    form_columns = [Permission.code, Permission.description]


class UserRoleAdmin(AuditedModelView, model=UserRole):
    name_plural = "User Roles"
    column_list = [UserRole.user_id, UserRole.role_id]
    form_columns = [UserRole.user_id, UserRole.role_id]


class RolePermissionAdmin(AuditedModelView, model=RolePermission):
    name_plural = "Role Permissions"
    column_list = [RolePermission.role_id, RolePermission.permission_id]
    form_columns = [RolePermission.role_id, RolePermission.permission_id]


class RefreshTokenAdmin(AuditedModelView, model=RefreshToken):
    # System-issued credential — see module docstring's "Create stays OFF" note.
    can_create = False
    name_plural = "Refresh Tokens"
    column_list = [
        RefreshToken.id, RefreshToken.user_id, RefreshToken.device_info,
        RefreshToken.ip_address, RefreshToken.expires_at, RefreshToken.is_revoked, RefreshToken.created_at,
    ]
    column_sortable_list = [RefreshToken.created_at, RefreshToken.expires_at]
    form_columns = [
        RefreshToken.device_info, RefreshToken.ip_address,
        RefreshToken.expires_at, RefreshToken.is_revoked, RefreshToken.revoked_at,
    ]


class OTPAdmin(AuditedModelView, model=OTP):
    # System-issued credential — see module docstring's "Create stays OFF" note.
    can_create = False
    name_plural = "OTPs"
    column_list = [
        OTP.id, OTP.user_id, OTP.purpose, OTP.channel,
        OTP.attempts, OTP.expires_at, OTP.consumed_at, OTP.created_at,
    ]
    column_sortable_list = [OTP.created_at, OTP.expires_at]
    form_columns = [OTP.purpose, OTP.channel, OTP.attempts, OTP.expires_at, OTP.consumed_at]


class PasswordResetAdmin(AuditedModelView, model=PasswordReset):
    # System-issued credential — see module docstring's "Create stays OFF" note.
    can_create = False
    name_plural = "Password Resets"
    column_list = [
        PasswordReset.id, PasswordReset.user_id,
        PasswordReset.expires_at, PasswordReset.used_at, PasswordReset.created_at,
    ]
    column_sortable_list = [PasswordReset.created_at, PasswordReset.expires_at]
    form_columns = [PasswordReset.expires_at, PasswordReset.used_at]


def _selfie_thumbnail(model: Any, attribute: Any, *, size: int = 56) -> Any:
    from app.modules.auth.media.urls import resolve_media_url  # media:// ref -> signed gateway URL

    url = resolve_media_url(getattr(model, "selfie_url", None), "sm" if size <= 120 else "lg")
    if not url:
        return "—"
    return Markup(
        f'<img src="{url}" style="width:{size}px;height:{size}px;object-fit:cover;'
        f'border-radius:6px;border:1px solid #ddd;" />'
    )


def _selfie_status_badge(model: Any, attribute: Any) -> Any:
    status = getattr(model, "selfie_status", None) or "pending_review"
    color = {"approved": "#059669", "rejected": "#dc2626"}.get(status, "#d97706")
    label = {"approved": "Approved", "rejected": "Rejected"}.get(status, "Awaiting Admin Approval")
    return Markup(f'<span style="color:{color};font-weight:600;">{label}</span>')


class ProfileAdmin(AuditedModelView, model=Profile):
    name_plural = "Profiles"
    column_list = [
        Profile.profile_code, Profile.profile_type, Profile.status, Profile.name,
        Profile.mobile_number, Profile.email, Profile.community, Profile.district,
        Profile.place, Profile.selfie_url, Profile.selfie_status, Profile.created_at,
    ]
    column_searchable_list = [Profile.profile_code, Profile.name, Profile.mobile_number, Profile.email]
    column_sortable_list = [Profile.created_at, Profile.name]
    # selfie_url is excluded from column_details_list's own listing but
    # still rendered explicitly via the formatter below — the raw URL text
    # is redundant once the thumbnail/full-size image is visible.
    column_formatters = {
        Profile.selfie_url: _selfie_thumbnail,
        Profile.selfie_status: _selfie_status_badge,
    }
    column_formatters_detail = {
        Profile.selfie_url: lambda m, a: _selfie_thumbnail(m, a, size=240),
        Profile.selfie_status: _selfie_status_badge,
    }
    form_columns = [
        Profile.profile_code, Profile.profile_type, Profile.status, Profile.created_by, Profile.updated_by,
        Profile.community, Profile.district, Profile.place,
        Profile.name, Profile.date_of_birth, Profile.height, Profile.weight, Profile.marital_status,
        Profile.mother_tongue, Profile.religion, Profile.caste, Profile.sub_caste, Profile.gothram,
        Profile.rasi, Profile.nakshatra,
        Profile.mobile_number, Profile.alternate_mobile, Profile.email, Profile.address, Profile.state, Profile.pincode,
        Profile.highest_qualification, Profile.college, Profile.university, Profile.occupation,
        Profile.company, Profile.designation, Profile.annual_income, Profile.work_location,
        Profile.father_name, Profile.mother_name, Profile.father_occupation, Profile.mother_occupation,
        Profile.brothers_count, Profile.sisters_count, Profile.family_type, Profile.family_status, Profile.native_place,
        Profile.partner_age_range, Profile.partner_height, Profile.partner_education, Profile.partner_occupation,
        Profile.partner_community, Profile.partner_religion, Profile.partner_marital_status,
        Profile.partner_country, Profile.partner_state,
        Profile.profile_picture_url, Profile.cover_photo_url, Profile.biodata_pdf_url, Profile.horoscope_pdf_url,
    ]


class CommunityAdmin(AuditedModelView, model=Community):
    name_plural = "Communities"
    column_list = [Community.religion, Community.name, Community.sub_communities, Community.created_at]
    column_searchable_list = [Community.religion, Community.name]
    column_sortable_list = [Community.religion, Community.name, Community.created_at]
    form_columns = [Community.religion, Community.name]


class SubCommunityAdmin(AuditedModelView, model=SubCommunity):
    name_plural = "Sub Communities"
    column_list = [SubCommunity.community, SubCommunity.name, SubCommunity.created_at]
    column_searchable_list = [SubCommunity.name]
    column_sortable_list = [SubCommunity.name, SubCommunity.created_at]
    form_columns = [SubCommunity.community, SubCommunity.name]


class MasterListItemAdmin(AuditedModelView, model=MasterListItem):
    """Backs the Education/Occupation/Locations dropdowns (category
    "qualification"/"occupation"/"state"+"district") as well as Rasi/
    Nakshatra — one admin view for the whole generic reference-data table,
    same as the dedicated /master/list-items API endpoints (see
    app/api/v1/community_master.py)."""

    name_plural = "Master List Items"
    column_list = [
        MasterListItem.category, MasterListItem.name, MasterListItem.parent,
        MasterListItem.is_active, MasterListItem.created_at,
    ]
    column_searchable_list = [MasterListItem.name, MasterListItem.category, MasterListItem.parent]
    column_sortable_list = [MasterListItem.category, MasterListItem.name, MasterListItem.created_at]
    form_columns = [MasterListItem.category, MasterListItem.name, MasterListItem.parent, MasterListItem.is_active]


class AuditLogAdmin(ModelView, model=AuditLog):
    """Read-only on purpose: an audit trail that could itself be edited or
    deleted from the same panel it's auditing isn't a trail."""

    name_plural = "Audit Logs"
    can_create = False
    can_edit = False
    can_delete = False
    can_export = False
    column_list = [
        AuditLog.created_at, AuditLog.actor_user_id, AuditLog.action,
        AuditLog.target_table, AuditLog.target_id,
    ]
    column_details_list = [
        AuditLog.created_at, AuditLog.actor_user_id, AuditLog.action,
        AuditLog.target_table, AuditLog.target_id, AuditLog.diff,
    ]
    column_sortable_list = [AuditLog.created_at]
    column_searchable_list = [AuditLog.target_table, AuditLog.target_id]


def register_admin(app) -> None:
    auth_backend = AdminAuth(secret_key=settings.jwt_secret_key)
    admin = Admin(
        app,
        engine,
        authentication_backend=auth_backend,
        base_url="/admin",
        title="Community Matrimony — DB Viewer",
    )
    for view in (
        UserAdmin, RoleAdmin, PermissionAdmin, UserRoleAdmin,
        RolePermissionAdmin, RefreshTokenAdmin, OTPAdmin, PasswordResetAdmin,
        ProfileAdmin, CommunityAdmin, SubCommunityAdmin, MasterListItemAdmin, AuditLogAdmin,
    ):
        admin.add_view(view)
    # Exposed so tests can point auth lookups at the same overridden session
    # the rest of the suite uses (see AdminAuth docstring above).
    app.state.admin_auth_backend = auth_backend
