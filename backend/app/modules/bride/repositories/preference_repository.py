import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.bride.models.preference import PartnerPreference
from app.modules.bride.schemas.preference import PartnerPreferenceRequest


class PreferenceRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get(self, profile_id: uuid.UUID) -> PartnerPreference | None:
        result = await self.session.execute(
            select(PartnerPreference).where(PartnerPreference.profile_id == profile_id)
        )
        return result.scalar_one_or_none()

    async def upsert(self, profile_id: uuid.UUID, payload: PartnerPreferenceRequest) -> PartnerPreference:
        preference = await self.get(profile_id)
        data = payload.model_dump()
        if preference is None:
            preference = PartnerPreference(profile_id=profile_id, **data)
            self.session.add(preference)
        else:
            for field, value in data.items():
                setattr(preference, field, value)
        await self.session.flush()
        return preference
