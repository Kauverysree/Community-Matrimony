import uuid

from fastapi import HTTPException, status

from app.modules.horoscope.repositories import HoroscopeTemplateRepository
from app.modules.horoscope.schemas import HoroscopeTemplateConfig


class HoroscopeTemplateService:
    def __init__(self, repository: HoroscopeTemplateRepository):
        self.repository = repository

    async def get_active(self):
        template = await self.repository.get_active()
        if not template:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No active horoscope template configured")
        return template

    async def update_active(self, config: HoroscopeTemplateConfig, actor_id: uuid.UUID | None):
        template = await self.get_active()
        previous_config = dict(template.config)
        new_config = config.model_dump()
        template = await self.repository.update_config(template, new_config, actor_id)
        await self.repository.write_audit(
            actor_user_id=actor_id,
            action="update",
            target_id=template.id,
            diff={"before": previous_config, "after": new_config},
        )
        return template

    async def reset_to_default(self, actor_id: uuid.UUID | None):
        default_template = await self.repository.get_default()
        if not default_template:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No default horoscope template configured")
        active_template = await self.get_active()
        previous_config = dict(active_template.config)
        active_template = await self.repository.update_config(active_template, dict(default_template.config), actor_id)
        await self.repository.write_audit(
            actor_user_id=actor_id,
            action="reset",
            target_id=active_template.id,
            diff={"before": previous_config, "after": active_template.config},
        )
        return active_template
