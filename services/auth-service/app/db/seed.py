import asyncio

from app.core.logging import configure_logging, get_logger
from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.user import User
from app.repositories.role_repository import RoleRepository
from app.repositories.user_repository import UserRepository
from app.services.rbac_service import RBACService

configure_logging()
logger = get_logger(__name__)

DEFAULT_ROLES = {
    "admin": ["rbac:manage", "users:read", "users:manage", "profiles:read", "profiles:manage", "master:manage"],
    # Only difference from "admin": super_admin also holds admin:create, the
    # permission gating POST /auth/admin (community/location-scoped admin
    # creation). See app/api/v1/auth.py::create_admin.
    "super_admin": [
        "rbac:manage", "users:read", "users:manage",
        "profiles:read", "profiles:manage", "admin:create", "audit:read", "master:manage",
        "revenue:read",
    ],
    "user": ["users:read:self"],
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
]


async def seed() -> None:
    async with AsyncSessionLocal() as session:
        role_repository = RoleRepository(session)
        rbac_service = RBACService(role_repository)
        user_repository = UserRepository(session)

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

        for entry in DEFAULT_USERS:
            user = await user_repository.get_by_email(entry["email"])
            if not user:
                user = User(email=entry["email"], hashed_password=hash_password(entry["password"]))
                user = await user_repository.create(user)
                logger.info("Created user: %s", entry["email"])
            await session.flush()
            if not await role_repository.user_has_role(user.id, (await role_repository.get_role_by_name(entry["role"])).id):
                await rbac_service.assign_role_to_user(user.id, entry["role"])
                logger.info("Assigned role %s to user %s", entry["role"], entry["email"])

        await session.commit()
        logger.info("Seed complete")


if __name__ == "__main__":
    asyncio.run(seed())
