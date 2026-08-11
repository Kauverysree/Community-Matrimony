import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Request, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import USERS_LIST_CACHE_KEY, invalidate
from app.core.config import settings
from app.core.dependencies import (
    CurrentUser,
    get_auth_service,
    get_current_user,
    get_otp_service,
    get_rate_limiter,
    get_token_service,
    get_user_repository,
    get_user_service,
)
from app.core.exceptions import NotFoundException
from app.core.logging import get_logger
from app.core.rate_limit import LOGIN_RATE_LIMIT, OTP_SEND_RATE_LIMIT, PASSWORD_FORGOT_RATE_LIMIT, RateLimiter
from app.core.redis import get_redis
from app.core.security import decode_token
from app.db.session import get_db
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    LoginResponse,
    LogoutRequest,
    MessageResponse,
    OTPSendRequest,
    OTPVerifyRequest,
    ResetPasswordRequest,
)
from app.schemas.token import RefreshTokenRequest, TokenPairResponse
from app.schemas.user import ChangePasswordRequest, UserRegisterRequest, UserResponse
from app.services.auth_service import AuthService
from app.services.notification_client import notification_client
from app.services.otp_service import OTPService
from app.services.rbac_service import RBACService
from app.services.token_service import TokenService
from app.services.user_service import UserService

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = get_logger(__name__)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: UserRegisterRequest,
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    redis_client: Annotated[Redis, Depends(get_redis)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    user = await auth_service.register(payload)
    await session.commit()
    # A new user affects the GET /users listing; invalidate its cache so the
    # 30s TTL doesn't hide a just-created user from an admin who lists users.
    await invalidate(redis_client, USERS_LIST_CACHE_KEY)
    return auth_service.to_user_response(user)


@router.post(
    "/register-admin",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Authentication"],
    summary="[TEMP/INSECURE] Self-service admin creation for UI preview — no permission check",
)
async def register_admin(
    payload: UserRegisterRequest,
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    redis_client: Annotated[Redis, Depends(get_redis)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    # SECURITY: this route is a temporary UI-preview helper that lets anyone mint an
    # admin account with no auth check. It must never be reachable in production, so
    # it is hard-disabled outside development/staging until the flow is properly
    # gated (invite-only or removed). See AuthService.register_as_admin docstring.
    if settings.is_production:
        raise NotFoundException("Not found")
    user = await auth_service.register_as_admin(payload)
    await session.commit()
    await invalidate(redis_client, USERS_LIST_CACHE_KEY)
    return auth_service.to_user_response(user)


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    rate_limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    ip_address = request.client.host if request.client else None
    # Rate limit BEFORE attempting authentication so credential-stuffing/brute
    # force attempts are capped regardless of whether the password is correct.
    # See app/core/rate_limit.py for defaults and rationale (429 on trip).
    await rate_limiter.check_and_increment(LOGIN_RATE_LIMIT, ip_address, payload.email)
    response = await auth_service.login(
        payload.email,
        payload.password,
        device_info=request.headers.get("user-agent"),
        ip_address=ip_address,
    )
    await session.commit()
    return response


@router.post("/refresh-token", response_model=TokenPairResponse)
async def refresh_token(
    payload: RefreshTokenRequest,
    token_service: Annotated[TokenService, Depends(get_token_service)],
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    # Roles/permissions embedded in a fresh token must reflect current DB state,
    # so we look the user up again rather than trusting the old token's claims.
    payload_claims = decode_token(payload.refresh_token)
    user = await user_repository.get_by_id(uuid.UUID(payload_claims["sub"]))
    if not user:
        raise NotFoundException("User not found")

    roles = RBACService.extract_role_names(user)
    permissions = RBACService.extract_permission_codes(user)

    new_pair, _ = await token_service.rotate_refresh_token(payload.refresh_token, roles, permissions)
    await session.commit()
    return new_pair


@router.post("/logout", response_model=MessageResponse)
async def logout(
    payload: LogoutRequest,
    token_service: Annotated[TokenService, Depends(get_token_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await token_service.revoke_refresh_token(payload.refresh_token)
    await session.commit()
    return MessageResponse(message="Logged out successfully")


@router.post("/logout-all", response_model=MessageResponse)
async def logout_all(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    token_service: Annotated[TokenService, Depends(get_token_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await token_service.revoke_all_user_tokens(current_user.user_id)
    await session.commit()
    return MessageResponse(message="Logged out from all devices")


@router.post("/password/forgot", response_model=MessageResponse)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
    token_service: Annotated[TokenService, Depends(get_token_service)],
    rate_limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    ip_address = request.client.host if request.client else None
    await rate_limiter.check_and_increment(PASSWORD_FORGOT_RATE_LIMIT, ip_address, payload.email)
    user = await user_repository.get_by_email(payload.email)
    if user:
        reset_token = await token_service.create_password_reset_token(user.id)
        await session.commit()
        # Dispatched after commit via BackgroundTasks so the outbound HTTP call to
        # the Notification Service no longer blocks this response; the response
        # contract (same generic MessageResponse, same "success" semantics) is
        # unchanged - it was already independent of notification delivery status
        # before this change (failures there were only ever logged, never surfaced).
        background_tasks.add_task(notification_client.send_password_reset, user.email, reset_token)
    # Always return a generic message to avoid leaking whether an email is registered.
    return MessageResponse(message="If that email exists, a reset link has been sent")


@router.post("/password/reset", response_model=MessageResponse)
async def reset_password(
    payload: ResetPasswordRequest,
    token_service: Annotated[TokenService, Depends(get_token_service)],
    user_service: Annotated[UserService, Depends(get_user_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    user_id = await token_service.consume_password_reset_token(payload.token)
    await user_service.set_new_password(user_id, payload.new_password)
    await token_service.revoke_all_user_tokens(user_id)
    await session.commit()
    return MessageResponse(message="Password has been reset successfully")


@router.post("/password/change", response_model=MessageResponse)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    user_service: Annotated[UserService, Depends(get_user_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await user_service.change_password(current_user.user_id, payload.current_password, payload.new_password)
    await session.commit()
    return MessageResponse(message="Password changed successfully")


@router.post("/otp/send", response_model=MessageResponse)
async def send_otp(
    payload: OTPSendRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    otp_service: Annotated[OTPService, Depends(get_otp_service)],
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
    rate_limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    ip_address = request.client.host if request.client else None
    await rate_limiter.check_and_increment(OTP_SEND_RATE_LIMIT, ip_address, payload.user_id)
    user_id = uuid.UUID(payload.user_id)
    user = await user_repository.get_by_id(user_id)
    if not user:
        raise NotFoundException("User not found")

    code = await otp_service.generate_and_store(user_id, payload.purpose, payload.channel)
    await session.commit()
    # Dispatched via BackgroundTasks after commit: the OTP is already persisted,
    # so the response ("OTP sent successfully") no longer waits on the outbound
    # call to the Notification Service. This matches existing behavior where a
    # failed dispatch was only ever logged, never reflected in the response.
    background_tasks.add_task(notification_client.send_otp, user.email, user.phone, payload.channel, code)
    return MessageResponse(message="OTP sent successfully")


@router.post("/otp/verify", response_model=MessageResponse)
async def verify_otp(
    payload: OTPVerifyRequest,
    otp_service: Annotated[OTPService, Depends(get_otp_service)],
    user_service: Annotated[UserService, Depends(get_user_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    user_id = uuid.UUID(payload.user_id)
    is_valid = await otp_service.verify(user_id, payload.purpose, payload.code)
    if not is_valid:
        await session.commit()
        return MessageResponse(message="Invalid OTP code")

    if payload.purpose == "email_verification":
        await user_service.mark_email_verified(user_id)
    elif payload.purpose == "phone_verification":
        await user_service.mark_phone_verified(user_id)

    await session.commit()
    return MessageResponse(message="OTP verified successfully")


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    user_repository: Annotated[UserRepository, Depends(get_user_repository)],
):
    user = await user_repository.get_by_id(current_user.user_id)
    if not user:
        raise NotFoundException("User not found")
    return auth_service.to_user_response(user)
