import uuid

from app.modules.auth.core.exceptions import NotFoundException, UnauthorizedException
from app.modules.auth.core.security import hash_password, verify_password
from app.modules.auth.models.user import User
from app.modules.auth.repositories.user_repository import UserRepository


class UserService:
    def __init__(self, user_repository: UserRepository):
        self.user_repository = user_repository

    async def get_by_id(self, user_id: uuid.UUID) -> User:
        user = await self.user_repository.get_by_id(user_id)
        if not user:
            raise NotFoundException("User not found")
        return user

    async def list_all(self) -> list[User]:
        return await self.user_repository.get_all()

    async def set_active(self, user_id: uuid.UUID, is_active: bool) -> User:
        user = await self.get_by_id(user_id)
        user.is_active = is_active
        await self.user_repository.update(user)
        return user

    async def delete(self, user_id: uuid.UUID) -> None:
        user = await self.get_by_id(user_id)
        # Dependent rows (user_roles, refresh_tokens, otp, password_reset)
        # cascade at the DB level (ondelete="CASCADE", see 0001_initial);
        # profiles.created_by/updated_by use ondelete="SET NULL" so a
        # profile a deleted admin authored is preserved, not removed.
        await self.user_repository.delete(user)

    async def change_password(self, user_id: uuid.UUID, current_password: str, new_password: str) -> None:
        user = await self.get_by_id(user_id)
        if not verify_password(current_password, user.hashed_password):
            raise UnauthorizedException("Current password is incorrect")
        user.hashed_password = hash_password(new_password)
        await self.user_repository.update(user)

    async def set_new_password(self, user_id: uuid.UUID, new_password: str) -> None:
        user = await self.get_by_id(user_id)
        user.hashed_password = hash_password(new_password)
        await self.user_repository.update(user)

    async def mark_email_verified(self, user_id: uuid.UUID) -> None:
        user = await self.get_by_id(user_id)
        user.is_email_verified = True
        await self.user_repository.update(user)

    async def mark_phone_verified(self, user_id: uuid.UUID) -> None:
        user = await self.get_by_id(user_id)
        user.is_phone_verified = True
        await self.user_repository.update(user)
