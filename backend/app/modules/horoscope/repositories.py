import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.horoscope.models import HoroscopeTemplate, HoroscopeTemplateAudit


class HoroscopeTemplateRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_active(self) -> HoroscopeTemplate | None:
        result = await self.session.execute(select(HoroscopeTemplate).where(HoroscopeTemplate.is_active.is_(True)))
        return result.scalars().first()

    async def get_default(self) -> HoroscopeTemplate | None:
        result = await self.session.execute(select(HoroscopeTemplate).where(HoroscopeTemplate.is_default.is_(True)))
        return result.scalars().first()

    async def update_config(
        self, template: HoroscopeTemplate, config: dict[str, Any], actor_id: uuid.UUID | None
    ) -> HoroscopeTemplate:
        template.config = config
        template.updated_by = actor_id
        self.session.add(template)
        await self.session.flush()
        return template

    async def write_audit(
        self,
        *,
        actor_user_id: uuid.UUID | None,
        action: str,
        target_id: uuid.UUID,
        diff: dict[str, Any] | None,
    ) -> None:
        self.session.add(
            HoroscopeTemplateAudit(actor_user_id=actor_user_id, action=action, target_id=target_id, diff=diff)
        )
        await self.session.flush()
