import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.master_list import MasterListItem


class MasterListRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_category(
        self, category: str, parent: str | None = None, *, include_inactive: bool = False
    ) -> list[MasterListItem]:
        query = select(MasterListItem).where(MasterListItem.category == category)
        if parent is not None:
            query = query.where(MasterListItem.parent == parent)
        if not include_inactive:
            query = query.where(MasterListItem.is_active.is_(True))
        query = query.order_by(MasterListItem.name)
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_by_id(self, item_id: uuid.UUID) -> MasterListItem | None:
        result = await self.session.execute(select(MasterListItem).where(MasterListItem.id == item_id))
        return result.scalar_one_or_none()

    async def create(self, item: MasterListItem) -> MasterListItem:
        self.session.add(item)
        await self.session.flush()
        return item

    async def update(self, item: MasterListItem) -> MasterListItem:
        await self.session.flush()
        return item

    async def delete(self, item: MasterListItem) -> None:
        await self.session.delete(item)
        await self.session.flush()
