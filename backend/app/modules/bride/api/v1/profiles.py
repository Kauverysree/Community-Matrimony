import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.bride.core.security import CurrentUser, require_permission
from app.modules.bride.db.session import get_db
from app.modules.bride.repositories.profile_repository import ProfileRepository
from app.modules.bride.schemas.profile import (
    ProfileCreateRequest,
    ProfileListItem,
    ProfileResponse,
    ProfileStatsResponse,
    ProfileUpdateRequest,
)
from app.modules.bride.services.profile_service import ProfileService

router = APIRouter(prefix="/profiles", tags=["Bride Profiles"])


def get_profile_service(session: Annotated[AsyncSession, Depends(get_db)]) -> ProfileService:
    return ProfileService(ProfileRepository(session))


@router.post("", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
async def create_profile(
    payload: ProfileCreateRequest,
    service: Annotated[ProfileService, Depends(get_profile_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    profile = await service.create(user, payload)
    await session.commit()
    return profile


@router.get("", response_model=list[ProfileListItem])
async def list_profiles(
    service: Annotated[ProfileService, Depends(get_profile_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
    community: str | None = None,
    district: str | None = None,
    place: str | None = None,
    status_filter: str | None = None,
    search: str | None = None,
):
    return await service.list_profiles(
        user, community=community, district=district, place=place, status_filter=status_filter, search=search,
    )


@router.get("/stats", response_model=ProfileStatsResponse)
async def get_stats(
    service: Annotated[ProfileService, Depends(get_profile_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.get_stats(user)


@router.get("/{profile_id}", response_model=ProfileResponse)
async def get_profile(
    profile_id: uuid.UUID,
    service: Annotated[ProfileService, Depends(get_profile_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.get_by_id(user, profile_id)


@router.patch("/{profile_id}", response_model=ProfileResponse)
async def update_profile(
    profile_id: uuid.UUID,
    payload: ProfileUpdateRequest,
    service: Annotated[ProfileService, Depends(get_profile_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    profile = await service.update(user, profile_id, payload)
    await session.commit()
    return profile


@router.delete("/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_profile(
    profile_id: uuid.UUID,
    service: Annotated[ProfileService, Depends(get_profile_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    await service.delete(user, profile_id)
    await session.commit()
