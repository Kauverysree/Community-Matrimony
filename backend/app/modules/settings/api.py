from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.settings.core import CurrentUser, require_permission
from app.modules.settings.db import get_db
from app.modules.settings.models import SystemSetting
from app.modules.settings.schemas import SettingResponse, SettingUpsertRequest

router = APIRouter(prefix="/api/v1/settings", tags=["Settings"])


@router.get("", response_model=list[SettingResponse])
async def list_settings(session: Annotated[AsyncSession, Depends(get_db)], category: str | None = None):
    query = select(SystemSetting)
    if category:
        query = query.where(SystemSetting.category == category)
    result = await session.execute(query)
    return list(result.scalars().all())


@router.put("", response_model=SettingResponse)
async def upsert_setting(
    payload: SettingUpsertRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("settings:manage"))],
):
    result = await session.execute(select(SystemSetting).where(SystemSetting.key == payload.key))
    setting = result.scalar_one_or_none()
    if setting:
        setting.value = payload.value
        setting.category = payload.category
    else:
        setting = SystemSetting(**payload.model_dump())
        session.add(setting)
    await session.commit()
    await session.refresh(setting)
    return setting
