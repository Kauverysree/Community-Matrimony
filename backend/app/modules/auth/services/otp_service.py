import uuid
from datetime import datetime, timedelta, timezone

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import TooManyRequestsException, UnauthorizedException
from app.modules.auth.core.security import generate_otp, hash_otp
from app.modules.auth.models.otp import OTP
from app.modules.auth.repositories.otp_repository import OTPRepository


class OTPService:
    def __init__(self, otp_repository: OTPRepository):
        self.otp_repository = otp_repository

    async def generate_and_store(self, user_id: uuid.UUID, purpose: str, channel: str) -> str:
        code = generate_otp()
        otp_record = OTP(
            user_id=user_id,
            code_hash=hash_otp(code),
            purpose=purpose,
            channel=channel,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.otp_expire_minutes),
        )
        await self.otp_repository.create(otp_record)
        return code

    async def verify(self, user_id: uuid.UUID, purpose: str, code: str) -> bool:
        otp_record = await self.otp_repository.get_latest_active(user_id, purpose)
        if not otp_record:
            raise UnauthorizedException("No active OTP found; request a new one")

        if otp_record.attempts >= settings.otp_max_attempts:
            raise TooManyRequestsException("Maximum OTP verification attempts exceeded")

        if hash_otp(code) != otp_record.code_hash:
            await self.otp_repository.increment_attempts(otp_record)
            return False

        await self.otp_repository.mark_consumed(otp_record)
        return True
