import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.bride.models.profile import BrideProfile
from app.modules.bride.schemas.profile import ProfileUpdateRequest


class ProfileRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, profile_id: uuid.UUID) -> BrideProfile | None:
        return await self.session.get(BrideProfile, profile_id)

    async def get_by_email(self, email: str) -> BrideProfile | None:
        result = await self.session.execute(select(BrideProfile).where(BrideProfile.email == email))
        return result.scalar_one_or_none()

    async def get_by_mobile(self, mobile_number: str) -> BrideProfile | None:
        result = await self.session.execute(
            select(BrideProfile).where(BrideProfile.mobile_number == mobile_number)
        )
        return result.scalar_one_or_none()

    async def list_profiles(
        self,
        *,
        community: str | None = None,
        district: str | None = None,
        place: str | None = None,
        status: str | None = None,
        search: str | None = None,
        unscoped: bool = False,
        limit: int = 100,
    ) -> list[BrideProfile]:
        query = select(BrideProfile)
        if not unscoped:
            query = query.where(BrideProfile.community == community, BrideProfile.district == district)
        if place:
            query = query.where(BrideProfile.place == place)
        if status:
            query = query.where(BrideProfile.status == status)
        if search:
            like = f"%{search}%"
            query = query.where(
                or_(BrideProfile.name.ilike(like), BrideProfile.profile_code.ilike(like), BrideProfile.place.ilike(like))
            )
        query = query.order_by(BrideProfile.created_at.desc()).limit(limit)
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_stats(self, *, community: str | None, district: str | None, unscoped: bool) -> dict[str, int]:
        query = select(BrideProfile.status, func.count()).group_by(BrideProfile.status)
        if not unscoped:
            query = query.where(BrideProfile.community == community, BrideProfile.district == district)
        result = await self.session.execute(query)
        counts = dict(result.all())
        return {
            "total": sum(counts.values()),
            "pending_approval": counts.get("pending_approval", 0),
            "approved": counts.get("approved", 0),
            "rejected": counts.get("rejected", 0),
        }

    async def get_max_sequence_for_prefix(self, prefix: str) -> int:
        """Highest existing numeric suffix among profile_codes starting with
        `prefix` (e.g. "CBECMB") — used to mint the next sequential code.
        Reads the max rather than counting rows so a deleted profile can't
        cause a duplicate code to be re-issued."""
        result = await self.session.execute(
            select(BrideProfile.profile_code).where(BrideProfile.profile_code.like(f"{prefix}%"))
        )
        codes = result.scalars().all()
        max_seq = 0
        for code in codes:
            suffix = code[len(prefix):]
            if suffix.isdigit():
                max_seq = max(max_seq, int(suffix))
        return max_seq

    async def create(self, profile: BrideProfile) -> BrideProfile:
        self.session.add(profile)
        await self.session.flush()
        return profile

    async def update(self, profile: BrideProfile, payload: ProfileUpdateRequest, updated_by: uuid.UUID) -> BrideProfile:
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(profile, field, value)
        profile.updated_by = updated_by
        await self.session.flush()
        return profile

    async def delete(self, profile: BrideProfile) -> None:
        await self.session.delete(profile)
        await self.session.flush()
