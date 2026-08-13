Super Admin — Role, Login and Other Core Activities
## Related Files

### Backend: Role, permissions & seeded account
- services/auth-service/app/db/seed.py
- services/auth-service/app/models/role.py
- services/auth-service/app/models/permission.py
- services/auth-service/app/models/role_permission.py
- services/auth-service/app/models/user_role.py
- services/auth-service/app/models/user.py

### Backend: Auth / login / admin creation
- services/auth-service/app/api/v1/auth.py
- services/auth-service/app/services/auth_service.py
- services/auth-service/app/core/security.py
- services/auth-service/app/schemas/user.py

### Backend: Audit logs
- services/auth-service/app/api/v1/audit_logs.py
- services/auth-service/app/models/audit_log.py
- services/auth-service/app/core/admin.py

### Backend: Users / RBAC / scope logic
- services/auth-service/app/api/v1/users.py
- services/auth-service/app/api/v1/roles.py
- services/auth-service/app/services/user_service.py
- services/auth-service/app/services/profile_service.py
- services/auth-service/app/services/rbac_service.py
- services/auth-service/app/repositories/user_repository.py

### Backend: Tests
- services/auth-service/tests/test_scoped_admin_creation.py
- services/auth-service/tests/test_profiles.py
- services/auth-service/tests/test_audit_logs.py
- services/auth-service/tests/test_admin_db.py

### Frontend: Login / auth state
- apps/web/components/auth/LoginModal.tsx
- apps/web/components/auth/admin-guard.tsx
- apps/web/lib/stores/auth-store.ts
- apps/web/lib/api/auth.ts
- apps/web/lib/validators/auth.ts

### Frontend: Admin layout / sidebar / nav
- apps/web/components/layout/AdminSidebar.tsx
- apps/web/lib/admin/nav-config.ts
- apps/web/lib/admin/role-labels.ts
- apps/web/app/admin/layout.tsx
- apps/web/app/admin/page.tsx

### Frontend: Super-Admin-only — Community Admin Management
- apps/web/app/admin/community-admins/page.tsx
- apps/web/lib/api/community-admins.ts
- apps/web/components/admin/profiles/wizard/FormField.tsx

### Frontend: Other admin pages visible to Super Admin
- apps/web/app/admin/audit-logs/page.tsx
- apps/web/app/admin/roles/page.tsx
- apps/web/app/admin/users/page.tsx
- apps/web/lib/api/rbac.ts
- apps/web/lib/api/audit-logs.ts
- apps/web/lib/api/users.ts

### Global styling / CSS
- apps/web/app/globals.css
- apps/web/app/admin/layout.tsx



1. Role Definition

Seeded in seed.py as DEFAULT_ROLES["super_admin"]
admin: rbac:manage, users:read, users:manage, profiles:read, profiles:manage, master:manage
super_admin: same as admin, plus admin:create and audit:read (the two permissions unique to Super Admin)
user: users:read:self
Default seeded credential: superadmin / superadmin
Storage: roles, permissions, role_permissions, user_roles tables

2. Login Flow

UI: LoginModal.tsx, accepts email or legacy username, password field, "keep me logged in" checkbox controlling refresh-token persistence
Also supports OTP login (email/phone to OTP code)
LoginModal.tsx calls login() in lib/api/auth.ts
Request hits POST /auth/login
AuthService.login() validates against users.hashed_password
JWT access/refresh tokens issued, refresh tokens written to refresh_tokens table
Response includes roles: ["super_admin"], stored client-side in auth-store.ts
Redirects to /admin if roles include admin or super_admin
AdminGuard re-checks role client-side on every admin page load; real enforcement is server-side via require_permission(...) on each endpoint

3. Community Admin Management (Super-Admin-Exclusive)

Nav entry gated by requiresRole: "super_admin"
Plain admin hitting the URL directly gets bounced to /admin
Create Admin form fields: Full Name, Username (min 3), Email, Mobile (optional), Religion (dynamic select), Community (dependent select), Sub Community (dependent select), District, Place, Office Code (optional), Office Name (optional), Password (min 8)
Flow: form submit → createCommunityAdmin() → POST /auth/admin (gated by admin:create) → AuthService.create_scoped_admin() writes to users table
Core columns: email, phone, hashed_password, is_active
Scope columns (super-admin-only, null for everyone else): community, district, place
Profile columns: full_name, username, religion, sub_community, office_code, office_name
Role admin assigned via user_roles table — no separate "community admin" table exists; it's a User with admin role + community/district/place set
List/toggle-status/delete via GET/PATCH/DELETE /users and /users/{id}/status

4. Other Super Admin Capabilities

Community Admin Management → admin:create
Audit Logs → audit:read
Roles & Permissions → rbac:manage
All other System/Profile/Revenue/Master Data/Engagement nav items are shared with plain admin (both hold users:manage, profiles:manage, master:manage, rbac:manage)
Audit log storage (audit_logs table): actor_user_id, action (update/delete), target_table, target_id, diff (JSONB), append-only

5. UI Indicators

Sidebar label: "Superadmin Console" vs "Admin Console" based on role
Role badge label: "Super Admin"

6. Module Inventory

Dashboard — real, stats from profiles/users tables
Bride/Groom Management — real, profiles table
Profile Approval — real, but the "reason" textarea has no backing column, accepted in UI, not persisted
Documents — mock, no table/API exists
Horoscope Generator — client-side only, no DB persistence
Subscriptions, Payments, Plans — all mock, dummy fixtures
Community, Education, Occupation, Locations (Master Data) — real
Success Stories — mock, no table
Reports — real, getProfileStats()/listProfiles()
Notifications — mock, compose form just toasts, no send API
CMS — mock, hardcoded 5 pages
Advertisement Management — mock, hardcoded array
Settings — mock, Save just toasts
Community Admin Management — real
Roles & Permissions — real
Audit Logs — real table, but see gap below
Support Tickets — mock, no table

7. Open Gap — Audit Logs Access Control

Nav config only client-gates Community Admin Management by requiresRole. Audit Logs has no equivalent gate.
A plain admin can see and click the Audit Logs link. Whether the backend actually rejects the call depends on whether require_permission("audit:read") is enforced on the audit_logs.py endpoints — not confirmed either way in the source doc.
Recommendation: don't treat nav gating as access control. Confirm require_permission is applied consistently, and add a test case for a plain admin calling GET /admin/audit-logs directly.

8. Mock vs Real Summary

Mock/UI-only: Documents, Subscriptions, Payments, Plans, Success Stories, Notifications, CMS, Advertisements, Support Tickets, Settings
Fully wired: Profiles, Reports, Master Data, Roles & Permissions, Audit Logs, Community Admin Management
Anything estimated off this panel should treat the mock modules as full build-outs (schema + API + persistence), not UI wiring.

## 9. Data Isolation Between Scoped Admins

When Super Admin creates two community admins (e.g. Admin1 = Mudhaliyar/Coimbatore, Admin2 = Nadar/Madurai) via [community-admins/page.tsx](apps/web/app/admin/community-admins/page.tsx):

### Profiles (Brides/Grooms) — ISOLATED ✔
- `User.community`/`district` set on account creation makes an admin "scoped" — [profile_service.py#L34](services/auth-service/app/services/profile_service.py#L34) `_is_scoped()`.
- `list_profiles()` auto-filters results to the admin's own `community`+`district` — [profile_service.py#L152](services/auth-service/app/services/profile_service.py#L152).
- `_assert_in_scope()` is also checked on `get_by_id`/`update`/`delete` — Admin1 gets a 403 even if they guess Admin2's profile ID directly in the URL.
- Result: Admin1 cannot see or touch profiles created under Admin2's community/district.

### Admin/User accounts — NOT ISOLATED ✘ (gap)
- `GET /users` → `UserService.list_all()` → `user_repository.get_all()` returns **every** user row, unfiltered — [user_service.py#L19](services/auth-service/app/services/user_service.py#L19).
- Only permission check is `users:read` (held by both `admin` and `super_admin`) — no community/district scoping applied — [users.py#L19](services/auth-service/app/api/v1/users.py#L19).
- Since the "Community Admin Management" page ([community-admins.ts](apps/web/lib/api/community-admins.ts#L27)) calls this same `GET /users`, **Admin1 could see Admin2's user row (email, community, district, etc.) if Admin1 were ever given access to that list** — currently only Super Admin's UI calls it, but the endpoint itself has no such restriction.

**Recommendation:** if admin-to-admin account visibility needs to be blocked too, `UserService.list_all()` needs the same scope-filter pattern as `ProfileService.list_profiles()` — filter by `current_user.community`/`district` when the caller isn't a `super_admin`.