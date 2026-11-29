import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.community_master import Community, SubCommunity


class CommunityRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_all(self) -> list[Community]:
        result = await self.session.execute(select(Community).order_by(Community.religion, Community.name))
        return list(result.scalars().all())

    async def get_sub_communities(self, community_id: uuid.UUID) -> list[SubCommunity]:
        result = await self.session.execute(
            select(SubCommunity).where(SubCommunity.community_id == community_id).order_by(SubCommunity.name)
        )
        return list(result.scalars().all())

    async def get_by_id(self, community_id: uuid.UUID) -> Community | None:
        result = await self.session.execute(select(Community).where(Community.id == community_id))
        return result.scalar_one_or_none()

    async def get_sub_community_by_id(self, sub_community_id: uuid.UUID) -> SubCommunity | None:
        result = await self.session.execute(select(SubCommunity).where(SubCommunity.id == sub_community_id))
        return result.scalar_one_or_none()

    async def create(self, community: Community) -> Community:
        self.session.add(community)
        await self.session.flush()
        return community

    async def delete(self, community: Community) -> None:
        await self.session.delete(community)
        await self.session.flush()

    async def create_sub_community(self, sub_community: SubCommunity) -> SubCommunity:
        self.session.add(sub_community)
        await self.session.flush()
        return sub_community

    async def delete_sub_community(self, sub_community: SubCommunity) -> None:
        await self.session.delete(sub_community)
        await self.session.flush()
