import uuid

from app.modules.auth.core.exceptions import ConflictException, NotFoundException
from app.modules.auth.models.permission import Permission
from app.modules.auth.models.role import Role
from app.modules.auth.repositories.role_repository import RoleRepository
from app.modules.auth.schemas.user import UserResponse

DEFAULT_ROLE_NAME = "user"


class RBACService:
    def __init__(self, role_repository: RoleRepository):
        self.role_repository = role_repository

    async def create_role(self, name: str, description: str | None) -> Role:
        existing = await self.role_repository.get_role_by_name(name)
        if existing:
            raise ConflictException(f"Role '{name}' already exists")
        return await self.role_repository.create_role(Role(name=name, description=description))

    async def create_permission(self, code: str, description: str | None) -> Permission:
        existing = await self.role_repository.get_permission_by_code(code)
        if existing:
            raise ConflictException(f"Permission '{code}' already exists")
        return await self.role_repository.create_permission(Permission(code=code, description=description))

    async def assign_permission_to_role(self, role_name: str, permission_code: str) -> None:
        role = await self.role_repository.get_role_by_name(role_name)
        if not role:
            raise NotFoundException(f"Role '{role_name}' not found")
        permission = await self.role_repository.get_permission_by_code(permission_code)
        if not permission:
            raise NotFoundException(f"Permission '{permission_code}' not found")
        await self.role_repository.assign_permission_to_role(role.id, permission.id)

    async def assign_role_to_user(self, user_id: uuid.UUID, role_name: str) -> Role:
        role = await self.role_repository.get_role_by_name(role_name)
        if not role:
            raise NotFoundException(f"Role '{role_name}' not found")
        if await self.role_repository.user_has_role(user_id, role.id):
            raise ConflictException(f"User already has role '{role_name}'")
        await self.role_repository.assign_role_to_user(user_id, role.id)
        return role

    async def list_roles(self) -> list[Role]:
        return await self.role_repository.get_all_roles()

    async def ensure_default_role(self) -> Role:
        role = await self.role_repository.get_role_by_name(DEFAULT_ROLE_NAME)
        if not role:
            role = await self.role_repository.create_role(
                Role(name=DEFAULT_ROLE_NAME, description="Default role for newly registered users")
            )
        return role

    @staticmethod
    def extract_role_names(user) -> list[str]:
        return [user_role.role.name for user_role in user.user_roles]

    @staticmethod
    def extract_permission_codes(user) -> list[str]:
        codes: set[str] = set()
        for user_role in user.user_roles:
            for role_permission in user_role.role.role_permissions:
                codes.add(role_permission.permission.code)
        return sorted(codes)

    @staticmethod
    def to_user_response(user) -> UserResponse:
        response = UserResponse.model_validate(user)
        response.roles = RBACService.extract_role_names(user)
        return response
