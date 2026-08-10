import asyncio

from app.core.logging import configure_logging, get_logger
from app.db.session import AsyncSessionLocal
from app.repositories.role_repository import RoleRepository
from app.services.rbac_service import RBACService

configure_logging()
logger = get_logger(__name__)

DEFAULT_ROLES = {
    "admin": ["rbac:manage", "users:read", "users:manage"],
    "user": ["users:read:self"],
}


async def seed() -> None:
    async with AsyncSessionLocal() as session:
        role_repository = RoleRepository(session)
        rbac_service = RBACService(role_repository)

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

        await session.commit()
        logger.info("Seed complete")


if __name__ == "__main__":
    asyncio.run(seed())
