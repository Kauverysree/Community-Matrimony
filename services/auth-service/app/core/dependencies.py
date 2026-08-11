import uuid
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.rate_limit import RateLimiter
from app.core.redis import get_redis
from app.core.security import decode_token
from app.db.session import get_db
from app.repositories.otp_repository import OTPRepository
from app.repositories.role_repository import RoleRepository
from app.repositories.token_repository import TokenRepository
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService
from app.services.otp_service import OTPService
from app.services.rbac_service import RBACService
from app.services.token_service import TokenService
from app.services.user_service import UserService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def get_client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def get_user_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> UserRepository:
    return UserRepository(session)


def get_role_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> RoleRepository:
    return RoleRepository(session)


def get_token_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> TokenRepository:
    return TokenRepository(session)


def get_otp_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> OTPRepository:
    return OTPRepository(session)


def get_rbac_service(role_repository: Annotated[RoleRepository, Depends(get_role_repository)]) -> RBACService:
    return RBACService(role_repository)


def get_token_service(token_repository: Annotated[TokenRepository, Depends(get_token_repository)]) -> TokenService:
    return TokenService(token_repository)


def get_otp_service(otp_repository: Annotated[OTPRepository, Depends(get_otp_repository)]) -> OTPService:
    return OTPService(otp_repository)


def get_user_service(user_repository: Annotated[UserRepository, Depends(get_user_repository)]) -> UserService:
    return UserService(user_repository)


def get_rate_limiter(redis_client: Annotated[Redis, Depends(get_redis)]) -> RateLimiter:
    return RateLimiter(redis_client)


def get_auth_service(
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    token_service: Annotated[TokenService, Depends(get_token_service)],
) -> AuthService:
    return AuthService(user_repository, rbac_service, token_service)


class CurrentUser:
    def __init__(self, user_id: uuid.UUID, roles: list[str], permissions: list[str]):
        self.user_id = user_id
        self.roles = roles
        self.permissions = permissions


async def get_current_user(token: Annotated[str | None, Depends(oauth2_scheme)]) -> CurrentUser:
    if not token:
        raise UnauthorizedException("Not authenticated")
    try:
        payload = decode_token(token)
    except ValueError as exc:
        raise UnauthorizedException("Invalid or expired access token") from exc

    if payload.get("type") != "access":
        raise UnauthorizedException("Token is not an access token")

    return CurrentUser(
        user_id=uuid.UUID(payload["sub"]),
        roles=payload.get("roles", []),
        permissions=payload.get("permissions", []),
    )


def require_permission(permission_code: str):
    async def _dependency(current_user: Annotated[CurrentUser, Depends(get_current_user)]) -> CurrentUser:
        if permission_code not in current_user.permissions:
            raise ForbiddenException(f"Missing required permission: {permission_code}")
        return current_user

    return _dependency


def require_role(role_name: str):
    async def _dependency(current_user: Annotated[CurrentUser, Depends(get_current_user)]) -> CurrentUser:
        if role_name not in current_user.roles:
            raise ForbiddenException(f"Missing required role: {role_name}")
        return current_user

    return _dependency
