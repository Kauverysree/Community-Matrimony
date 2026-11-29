import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ads.core import CurrentUser, require_permission
from app.modules.ads.db import get_db
from app.modules.ads.models import Advertisement
from app.modules.ads.schemas import AdvertisementCreateRequest, AdvertisementResponse

router = APIRouter(prefix="/api/v1/ads", tags=["Advertisements"])


@router.get("", response_model=list[AdvertisementResponse])
async def list_ads(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(Advertisement).where(Advertisement.status == "active"))
    return list(result.scalars().all())


@router.post("", response_model=AdvertisementResponse, status_code=status.HTTP_201_CREATED)
async def create_ad(
    payload: AdvertisementCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("ads:manage"))],
):
    ad = Advertisement(**payload.model_dump())
    session.add(ad)
    await session.commit()
    await session.refresh(ad)
    return ad


@router.patch("/{ad_id}/status", response_model=AdvertisementResponse)
async def update_status(
    ad_id: uuid.UUID,
    status_value: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("ads:manage"))],
):
    ad = await session.get(Advertisement, ad_id)
    if not ad:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Advertisement not found")
    ad.status = status_value
    await session.commit()
    await session.refresh(ad)
    return ad
