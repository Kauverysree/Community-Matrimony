import asyncio
import re
import uuid
from datetime import date

from app.modules.auth.core.logging import configure_logging, get_logger
from app.modules.auth.core.config import settings
from app.modules.auth.core.security import hash_password, verify_password
from app.modules.auth.db.session import AsyncSessionLocal
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.user import User
from app.modules.auth.repositories.profile_repository import ProfileRepository
from app.modules.auth.repositories.role_repository import RoleRepository
from app.modules.auth.repositories.user_repository import UserRepository
from sqlalchemy import or_, select
from app.modules.auth.services.rbac_service import RBACService

# Fixed (not randomly generated) id for the "groom" demo login: groom-service
# runs in its own database (see services/groom-service/app/db/seed.py) and
# has no way to look up "the user this service just created" over HTTP, so
# both seed scripts hard-code the same UUID for this one demo account to
# link GroomProfile.user_id -> User.id across the service boundary — the
# same soft-reference-by-UUID convention used everywhere else in this
# monorepo (see ARCHITECTURE notes: no cross-service foreign keys).
DEMO_GROOM_USER_ID = uuid.UUID("11111111-2222-4333-8444-555555555555")

configure_logging()
logger = get_logger(__name__)

DEFAULT_ROLES = {
    "admin": [
        "rbac:manage", "users:read", "users:manage", "profiles:read", "profiles:manage", "master:manage",
        "revenue:read", "revenue:manage", "horoscope:manage",
    ],
    # Only difference from "admin": super_admin also holds admin:create, the
    # permission gating POST /auth/admin (community/location-scoped admin
    # creation), and audit:read. See app/api/v1/auth.py::create_admin.
    "super_admin": [
        "rbac:manage", "users:read", "users:manage",
        "profiles:read", "profiles:manage", "admin:create", "audit:read", "master:manage",
        "revenue:read", "revenue:manage", "horoscope:manage",
    ],
    # "profiles:browse" gates the member-to-member endpoints (GET .../browse,
    # POST .../interest, /interests/*) — separate from "profiles:read"/
    # "profiles:manage", which are for office staff acting on any profile, not
    # a bride/groom applicant viewing another member's masked/unlocked profile.
    "user": ["users:read:self", "profiles:browse"],
}

# Real dev-login accounts for the three demo credential sets the frontend
# used to fake with a client-only preview session (see LoginModal.tsx
# history). Seeding actual rows here means "admin"/"admin" and "bride"/
# "bride" hit the real /auth/login flow and get a genuine, fully-functional
# JWT session — same as the pre-existing "superadmin"/"superadmin" account,
# which is seeded too so a fresh DB has it rather than relying on it having
# been created by hand. email is a bare username, not RFC-shaped, which
# LoginRequest.email (plain str, not EmailStr) explicitly allows for
# legacy/dev-seeded accounts like this one.
DEFAULT_USERS = [
    {"email": "superadmin", "password": "superadmin", "role": "super_admin"},
    {"email": "admin", "password": "admin", "role": "admin"},
    {"email": "bride", "password": "bride", "role": "user"},
    # Counterpart to "bride" for exercising 1-to-1 chat locally: log in as
    # bride/bride in one session and groom/groom in another. Fixed id (see
    # DEMO_GROOM_USER_ID above) so groom-service's seed can link a
    # GroomProfile to this exact account across the service boundary.
    {"email": "groom", "password": "groom", "role": "user", "id": DEMO_GROOM_USER_ID},
]

# Gives the "bride" demo login a real, linked Profile row (see 0004_profiles)
# so GET /profiles/me has something to return instead of 404ing on a fresh
# DB — without this, the account exists but represents no one. Deliberately
# partial (several fields left unset, e.g. gothram/rasi/college/selfie) so
# the My Profile page's "Not provided" placeholders and the selfie-capture
# flow both have something real to exercise, rather than looking artificially
# 100% complete. profile_type/name/community/district/place mirror what the
# ProfileWizard would have collected; status stays "pending_approval" (the
# same state a real self-submission starts in) so the admin approve/reject
# flow also has a real row to act on.
SEED_PROFILES = {
    "bride": {
        "profile_code": "CMBDEMO001",
        "profile_type": "bride",
        "name": "Bride",
        "date_of_birth": date(1998, 6, 14),
        "height": "5'4\" (163 cm)",
        "weight": "55 kg",
        "marital_status": "Never Married",
        "mother_tongue": "Tamil",
        "religion": "Hindu",
        "caste": "Iyer",
        "mobile_number": "9840012345",
        "email": "priya.lakshmi@example.com",
        "address": "12, Gandhi Street, T. Nagar",
        "state": "Tamil Nadu",
        "pincode": "600017",
        "highest_qualification": "B.E Computer Science",
        "occupation": "Software Engineer",
        "company": "TCS",
        "annual_income": "₹8 LPA",
        "work_location": "Chennai",
        "father_name": "Mr. Ramanathan",
        "mother_name": "Mrs. Kamala",
        "brothers_count": 1,
        "sisters_count": 0,
        "family_type": "Nuclear",
        "family_status": "Middle Class",
        "native_place": "Thanjavur",
        "partner_age_range": "28 - 34",
        "partner_education": "Graduate or above",
        "partner_occupation": "Any professional",
        "partner_religion": "Hindu",
        "partner_marital_status": "Never Married",
        "partner_country": "India",
    },
    "groom": {
        "profile_code": "CMGDEMO001",
        "profile_type": "groom",
        "name": "Groom",
        "date_of_birth": date(1994, 5, 10),
        "height": "5'9\" (175 cm)",
        "weight": "72 kg",
        "marital_status": "Never Married",
        "mother_tongue": "Tamil",
        "religion": "Hindu",
        "caste": "Iyer",
        "mobile_number": "9841012345",
        "email": "arun.venkataraman@example.com",
        "address": "45, Lattice Bridge Road, Adyar",
        "state": "Tamil Nadu",
        "pincode": "600020",
        "highest_qualification": "M.S Computer Science",
        "occupation": "Software Architect",
        "company": "Freshworks",
        "annual_income": "₹22 LPA",
        "work_location": "Chennai",
        "father_name": "Mr. Venkataraman",
        "mother_name": "Mrs. Rajalakshmi",
        "brothers_count": 0,
        "sisters_count": 1,
        "family_type": "Nuclear",
        "family_status": "Affluent",
        "native_place": "Kumbakonam",
        "partner_age_range": "26 - 32",
        "partner_education": "Graduate or above",
        "partner_occupation": "Any professional",
        "partner_religion": "Hindu",
        "partner_marital_status": "Never Married",
        "partner_country": "India",
    },
}


# Dev-login rule for numbered test members: any login named bride<N> or
# groom<N> (bride1, groom5, ...) signs in with its own username as the
# password, the same convention as bride/bride and groom/groom above. It is a
# rule, not a list: every matching account in the database is brought in line
# on each startup, so a test member added later needs no change here.
# Local/dev/test only. Never applied in staging or production, where a
# password equal to the username would be a real weakness.
DEMO_MEMBER_LOGIN = re.compile(r"^(bride|groom)[0-9]+$")
DEMO_LOGIN_ENVIRONMENTS = ("development", "local", "test")


async def sync_demo_member_passwords(session) -> int:
    if settings.environment.lower() not in DEMO_LOGIN_ENVIRONMENTS:
        return 0
    result = await session.execute(
        select(User).where(or_(User.email.like("bride%"), User.email.like("groom%")))
    )
    changed = 0
    for user in result.scalars().all():
        if not DEMO_MEMBER_LOGIN.match(user.email):
            continue
        if verify_password(user.email, user.hashed_password):
            continue
        user.hashed_password = hash_password(user.email)
        changed += 1
        logger.info("Set dev password for demo member login: %s", user.email)
    return changed


# Scoped community admin login (see AuthService.create_scoped_admin), scoped
# to the community of the demo bride/groom profiles below.
COMMUNITY_ADMIN_USER = {
    "email": "communityadmin",
    "role": "admin",
    "fields": {
        "username": "communityadmin", "full_name": "Community Admin", "religion": "Hindu",
        "community": "Iyer", "sub_community": "Iyer", "district": "Thanjavur", "place": "Thanjavur",
    },
}


def seeded_users() -> list[dict]:
    """Demo logins only where they are safe, plus the env-configured
    bootstrap super admin (see BOOTSTRAP_ADMIN_* in core/config.py)."""
    demo = settings.seed_demo_users or settings.environment.lower() in DEMO_LOGIN_ENVIRONMENTS
    users = list(DEFAULT_USERS) if demo else []
    if demo:
        users.append({**COMMUNITY_ADMIN_USER, "password": "communityadmin"})
    elif settings.demo_accounts_password:
        # Shared demo site: the same accounts, with one generated password.
        password = settings.demo_accounts_password
        users += [
            {**u, "password": password, "sync_password": True}
            for u in [*DEFAULT_USERS, COMMUNITY_ADMIN_USER]
            if u["email"] != "superadmin"
        ]
    if settings.bootstrap_admin_email and settings.bootstrap_admin_password:
        users.append({
            "email": settings.bootstrap_admin_email,
            "password": settings.bootstrap_admin_password,
            "role": "super_admin",
            "sync_password": True,
        })
    return users


async def seed() -> None:
    async with AsyncSessionLocal() as session:
        role_repository = RoleRepository(session)
        rbac_service = RBACService(role_repository)
        user_repository = UserRepository(session)
        profile_repository = ProfileRepository(session)

        for role_name, permission_codes in DEFAULT_ROLES.items():
            role = await role_repository.get_role_by_name(role_name)
            if not role:
                role = await rbac_service.create_role(role_name, f"Seeded {role_name} role")
                logger.info("Created role: %s", role_name)

            for code in permission_codes:
                permission = await role_repository.get_permission_by_code(code)
                if not permission:
                    permission = await rbac_service.create_permission(code, f"Seeded permission {code}")
                    logger.info("Created permission: %s", code)
                if not await role_repository.role_has_permission(role.id, permission.id):
                    await role_repository.assign_permission_to_role(role.id, permission.id)
                    logger.info("Assigned permission %s to role %s", code, role_name)

        for entry in seeded_users():
            user = await user_repository.get_by_email(entry["email"])
            if user and entry.get("sync_password") and not verify_password(entry["password"], user.hashed_password):
                user.hashed_password = hash_password(entry["password"])
                logger.info("Re-synced seeded account password: %s", entry["email"])
            if not user:
                user_kwargs = {"email": entry["email"], "hashed_password": hash_password(entry["password"])}
                if "id" in entry:
                    user_kwargs["id"] = entry["id"]
                user_kwargs.update(entry.get("fields", {}))
                user = User(**user_kwargs)
                user = await user_repository.create(user)
                logger.info("Created user: %s", entry["email"])
            await session.flush()
            if not await role_repository.user_has_role(user.id, (await role_repository.get_role_by_name(entry["role"])).id):
                await rbac_service.assign_role_to_user(user.id, entry["role"])
                logger.info("Assigned role %s to user %s", entry["role"], entry["email"])

            profile_data = SEED_PROFILES.get(entry["email"])
            if profile_data and not await profile_repository.get_by_user_id(user.id):
                # "approved" (not the real self-submission default of
                # "pending_approval"): GET /profiles/browse — the member
                # search chat's "start a new conversation" flow uses — only
                # returns approved profiles, and these seed accounts exist
                # specifically so bride/groom can find each other and test
                # chat immediately on a fresh DB, without an admin having to
                # approve them by hand first.
                await profile_repository.create(Profile(status="approved", user_id=user.id, **profile_data))
                logger.info("Created seed profile for user: %s", entry["email"])

        await sync_demo_member_passwords(session)

        await session.commit()
        logger.info("Seed complete")


if __name__ == "__main__":
    asyncio.run(seed())
