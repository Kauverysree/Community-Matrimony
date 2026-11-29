import uuid
from datetime import datetime, timedelta, timezone

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import UnauthorizedException
from app.modules.auth.core.logging import get_logger
from app.modules.auth.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_secure_token,
    hash_token,
)
from app.modules.auth.models.password_reset import PasswordReset
from app.modules.auth.models.refresh_token import RefreshToken
from app.modules.auth.repositories.token_repository import TokenRepository
from app.modules.auth.schemas.token import TokenPairResponse

logger = get_logger(__name__)


class TokenService:
    def __init__(self, token_repository: TokenRepository):
        self.token_repository = token_repository

    async def issue_token_pair(
        self, user_id: uuid.UUID, roles: list[str], permissions: list[str],
        device_info: str | None = None, ip_address: str | None = None,
        community: str | None = None, district: str | None = None, place: str | None = None,
        office_code: str | None = None,
    ) -> TokenPairResponse:
        access_token = create_access_token(
            str(user_id), roles, permissions, community, district, place, office_code,
        )
        raw_refresh_token, _ = create_refresh_token(str(user_id))

        refresh_token_record = RefreshToken(
            user_id=user_id,
            token_hash=hash_token(raw_refresh_token),
            device_info=device_info,
            ip_address=ip_address,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days),
        )
        await self.token_repository.create_refresh_token(refresh_token_record)

        return TokenPairResponse(
            access_token=access_token,
            refresh_token=raw_refresh_token,
            expires_in=settings.access_token_expire_minutes * 60,
        )

    async def rotate_refresh_token(
        self, raw_refresh_token: str, roles: list[str], permissions: list[str],
        community: str | None = None, district: str | None = None, place: str | None = None,
        office_code: str | None = None,
    ) -> tuple[TokenPairResponse, uuid.UUID]:
        try:
            payload = decode_token(raw_refresh_token)
        except ValueError as exc:
            raise UnauthorizedException("Invalid or expired refresh token") from exc

        if payload.get("type") != "refresh":
            raise UnauthorizedException("Token is not a refresh token")

        token_hash = hash_token(raw_refresh_token)
        stored_token = await self.token_repository.get_refresh_token_by_hash(token_hash)
        if not stored_token or stored_token.is_revoked:
            logger.info("refresh_rejected reason=revoked_or_unknown_token")
            raise UnauthorizedException("Refresh token has been revoked")
        if stored_token.expires_at < datetime.now(timezone.utc):
            logger.info("refresh_rejected reason=stored_token_expired user_id=%s", stored_token.user_id)
            raise UnauthorizedException("Refresh token has expired")

        user_id = uuid.UUID(payload["sub"])
        await self.token_repository.revoke_refresh_token(stored_token)
        new_pair = await self.issue_token_pair(
            user_id, roles, permissions,
            community=community, district=district, place=place, office_code=office_code,
        )
        return new_pair, user_id

    async def revoke_refresh_token(self, raw_refresh_token: str) -> None:
        token_hash = hash_token(raw_refresh_token)
        stored_token = await self.token_repository.get_refresh_token_by_hash(token_hash)
        if stored_token and not stored_token.is_revoked:
            await self.token_repository.revoke_refresh_token(stored_token)

    async def revoke_all_user_tokens(self, user_id: uuid.UUID) -> None:
        await self.token_repository.revoke_all_for_user(user_id)

    async def create_password_reset_token(self, user_id: uuid.UUID) -> str:
        raw_token = generate_secure_token()
        reset_record = PasswordReset(
            user_id=user_id,
            token_hash=hash_token(raw_token),
            expires_at=datetime.now(timezone.utc)
            + timedelta(minutes=settings.password_reset_token_expire_minutes),
        )
        await self.token_repository.create_password_reset(reset_record)
        return raw_token

    async def consume_password_reset_token(self, raw_token: str) -> uuid.UUID:
        token_hash = hash_token(raw_token)
        record = await self.token_repository.get_password_reset_by_hash(token_hash)
        if not record or record.used_at is not None:
            raise UnauthorizedException("Invalid or already-used reset token")
        if record.expires_at < datetime.now(timezone.utc):
            raise UnauthorizedException("Reset token has expired")
        await self.token_repository.mark_password_reset_used(record)
        return record.user_id
