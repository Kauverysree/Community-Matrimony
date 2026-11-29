import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.approval.models.approval import ApprovalHistory, ApprovalQueue


class ApprovalRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, approval_id: uuid.UUID) -> ApprovalQueue | None:
        return await self.session.get(ApprovalQueue, approval_id)

    async def list_pending(
        self, *, profile_type: str | None = None, community: str | None = None, district: str | None = None,
    ) -> list[ApprovalQueue]:
        query = select(ApprovalQueue).where(ApprovalQueue.status == "pending")
        if profile_type:
            query = query.where(ApprovalQueue.profile_type == profile_type)
        if community:
            query = query.where(ApprovalQueue.community == community)
        if district:
            query = query.where(ApprovalQueue.district == district)
        result = await self.session.execute(query.order_by(ApprovalQueue.created_at))
        return list(result.scalars().all())

    async def create(self, entry: ApprovalQueue) -> ApprovalQueue:
        self.session.add(entry)
        await self.session.flush()
        return entry

    async def get_history(self, approval_id: uuid.UUID) -> list[ApprovalHistory]:
        result = await self.session.execute(
            select(ApprovalHistory).where(ApprovalHistory.approval_id == approval_id).order_by(ApprovalHistory.changed_at)
        )
        return list(result.scalars().all())

    async def add_history(self, entry: ApprovalHistory) -> None:
        self.session.add(entry)
        await self.session.flush()
