import uuid

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.approval.models.member_interest import MemberInterest


class MemberInterestRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, interest_id: uuid.UUID) -> MemberInterest | None:
        return await self.session.get(MemberInterest, interest_id)

    async def get_between(self, profile_a: uuid.UUID, profile_b: uuid.UUID) -> MemberInterest | None:
        """Interests are directional rows but visibility is symmetric — once
        either side's interest is accepted, both profiles should unlock for
        each other, so this looks up the pair regardless of who sent it."""
        query = select(MemberInterest).where(
            or_(
                and_(MemberInterest.sender_profile_id == profile_a, MemberInterest.receiver_profile_id == profile_b),
                and_(MemberInterest.sender_profile_id == profile_b, MemberInterest.receiver_profile_id == profile_a),
            )
        )
        result = await self.session.execute(query)
        return result.scalars().first()

    async def create(self, entry: MemberInterest) -> MemberInterest:
        self.session.add(entry)
        await self.session.flush()
        return entry

    async def flush(self) -> None:
        await self.session.flush()

    async def list_for_profile(self, profile_id: uuid.UUID, *, direction: str | None = None) -> list[MemberInterest]:
        query = select(MemberInterest)
        if direction == "sent":
            query = query.where(MemberInterest.sender_profile_id == profile_id)
        elif direction == "received":
            query = query.where(MemberInterest.receiver_profile_id == profile_id)
        else:
            query = query.where(
                or_(MemberInterest.sender_profile_id == profile_id, MemberInterest.receiver_profile_id == profile_id)
            )
        result = await self.session.execute(query.order_by(MemberInterest.created_at.desc()))
        return list(result.scalars().all())
