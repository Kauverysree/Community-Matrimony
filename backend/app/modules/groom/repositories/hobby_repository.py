import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.groom.models.hobby import ProfileHobby, ProfileInterest


class HobbyRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_hobbies(self, profile_id: uuid.UUID) -> list[ProfileHobby]:
        result = await self.session.execute(select(ProfileHobby).where(ProfileHobby.profile_id == profile_id))
        return list(result.scalars().all())

    async def replace_hobbies(self, profile_id: uuid.UUID, resolved: dict[uuid.UUID, str]) -> list[ProfileHobby]:
        await self.session.execute(delete(ProfileHobby).where(ProfileHobby.profile_id == profile_id))
        rows = [ProfileHobby(profile_id=profile_id, hobby_id=hid, hobby_name=name) for hid, name in resolved.items()]
        self.session.add_all(rows)
        await self.session.flush()
        return rows

    async def list_interests(self, profile_id: uuid.UUID) -> list[ProfileInterest]:
        result = await self.session.execute(select(ProfileInterest).where(ProfileInterest.profile_id == profile_id))
        return list(result.scalars().all())

    async def replace_interests(self, profile_id: uuid.UUID, resolved: dict[uuid.UUID, str]) -> list[ProfileInterest]:
        await self.session.execute(delete(ProfileInterest).where(ProfileInterest.profile_id == profile_id))
        rows = [
            ProfileInterest(profile_id=profile_id, interest_id=iid, interest_name=name)
            for iid, name in resolved.items()
        ]
        self.session.add_all(rows)
        await self.session.flush()
        return rows
