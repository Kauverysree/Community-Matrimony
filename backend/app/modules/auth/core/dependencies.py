import uuid
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.exceptions import ForbiddenException, UnauthorizedException
from app.modules.auth.core.logging import get_logger
from app.modules.auth.core.rate_limit import RateLimiter
from app.modules.auth.core.redis import get_redis
from app.modules.auth.core.security import decode_token
from app.modules.auth.db.session import get_db
from app.modules.auth.repositories.audit_log_repository import AuditLogRepository
from app.modules.auth.repositories.community_repository import CommunityRepository
from app.modules.auth.repositories.discovery_repository import DiscoveryRepository
from app.modules.auth.repositories.master_list_repository import MasterListRepository
from app.modules.auth.repositories.otp_repository import OTPRepository
from app.modules.auth.repositories.profile_media_repository import ProfileMediaRepository
from app.modules.auth.repositories.profile_repository import ProfileRepository
from app.modules.auth.repositories.role_repository import RoleRepository
from app.modules.auth.repositories.token_repository import TokenRepository
from app.modules.auth.repositories.user_repository import UserRepository
from app.modules.auth.services.auth_service import AuthService
from app.modules.auth.services.discovery_service import DiscoveryService
from app.modules.auth.services.otp_service import OTPService
from app.modules.auth.services.profile_media_service import ProfileMediaService
from app.modules.auth.services.profile_service import ProfileService
from app.modules.auth.services.rbac_service import RBACService
from app.modules.auth.services.token_service import TokenService
from app.modules.auth.services.user_service import UserService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

logger = get_logger(__name__)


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


def get_profile_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> ProfileRepository:
    return ProfileRepository(session)


def get_audit_log_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> AuditLogRepository:
    return AuditLogRepository(session)


def get_community_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> CommunityRepository:
    return CommunityRepository(session)


def get_master_list_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> MasterListRepository:
    return MasterListRepository(session)


def get_profile_media_repository(session: Annotated[AsyncSession, Depends(get_db)]) -> ProfileMediaRepository:
    return ProfileMediaRepository(session)


def get_profile_media_service(
    media_repository: Annotated[ProfileMediaRepository, Depends(get_profile_media_repository)],
    profile_repository: Annotated[ProfileRepository, Depends(get_profile_repository)],
) -> ProfileMediaService:
    return ProfileMediaService(media_repository, profile_repository)


def get_discovery_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    profile_repository: Annotated[ProfileRepository, Depends(get_profile_repository)],
    media_repository: Annotated[ProfileMediaRepository, Depends(get_profile_media_repository)],
) -> DiscoveryService:
    return DiscoveryService(DiscoveryRepository(session), profile_repository, media_repository)


def get_profile_service(
    profile_repository: Annotated[ProfileRepository, Depends(get_profile_repository)],
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    media_service: Annotated[ProfileMediaService, Depends(get_profile_media_service)],
) -> ProfileService:
    return ProfileService(profile_repository, user_repository, rbac_service, media_service=media_service)


async def get_access_token(token: Annotated[str | None, Depends(oauth2_scheme)]) -> str:
    if not token:
        raise UnauthorizedException("Not authenticated")
    return token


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


async def get_current_user(
    request: Request, token: Annotated[str | None, Depends(oauth2_scheme)]
) -> CurrentUser:
    if not token:
        logger.info("auth_rejected path=%s reason=missing_bearer_token", request.url.path)
        raise UnauthorizedException("Not authenticated")
    try:
        payload = decode_token(token)
    except ValueError as exc:
        logger.info("auth_rejected path=%s reason=invalid_or_expired_token", request.url.path)
        raise UnauthorizedException("Invalid or expired access token") from exc

    if payload.get("type") != "access":
        logger.info("auth_rejected path=%s reason=wrong_token_type user_id=%s", request.url.path, payload.get("sub"))
        raise UnauthorizedException("Token is not an access token")

    logger.debug("auth_accepted path=%s user_id=%s", request.url.path, payload.get("sub"))
    return CurrentUser(
        user_id=uuid.UUID(payload["sub"]),
        roles=payload.get("roles", []),
        permissions=payload.get("permissions", []),
    )


async def get_current_db_user(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
):
    """Profile scope enforcement (ProfileService) needs User.community/
    district/place, which aren't in the JWT — CurrentUser only carries
    roles/permissions. This re-fetches the full row for routes that need it."""
    user = await user_repository.get_by_id(current_user.user_id)
    if not user:
        raise UnauthorizedException("User not found")
    return user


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
