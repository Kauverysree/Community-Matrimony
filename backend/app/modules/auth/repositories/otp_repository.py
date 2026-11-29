import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.otp import OTP


class OTPRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, otp: OTP) -> OTP:
        self.session.add(otp)
        await self.session.flush()
        return otp

    async def get_latest_active(self, user_id: uuid.UUID, purpose: str) -> OTP | None:
        result = await self.session.execute(
            select(OTP)
            .where(
                OTP.user_id == user_id,
                OTP.purpose == purpose,
                OTP.consumed_at.is_(None),
                OTP.expires_at > datetime.now(timezone.utc),
            )
            .order_by(OTP.created_at.desc())
        )
        return result.scalars().first()

    async def increment_attempts(self, otp: OTP) -> None:
        otp.attempts += 1
        await self.session.flush()

    async def mark_consumed(self, otp: OTP) -> None:
        otp.consumed_at = datetime.now(timezone.utc)
        await self.session.flush()
