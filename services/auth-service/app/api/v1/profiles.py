import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_access_token, get_current_db_user, get_profile_service, require_permission
from app.db.session import get_db
from app.models.user import User
from app.schemas.profile import (
    ProfileCreateRequest,
    ProfileListItem,
    ProfileResponse,
    ProfileStatsResponse,
    ProfileUpdateRequest,
)
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.post(
    "",
    response_model=ProfileResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("profiles:manage"))],
)
async def create_profile(
    payload: ProfileCreateRequest,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    profile = await profile_service.create(payload, current_user, access_token)
    await session.commit()
    return profile


@router.get(
    "",
    response_model=list[ProfileListItem],
    dependencies=[Depends(require_permission("profiles:read"))],
)
async def list_profiles(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    profile_type: Annotated[str | None, Query(pattern="^(bride|groom)$")] = None,
    community: str | None = None,
    district: str | None = None,
    place: str | None = None,
    status_filter: Annotated[str | None, Query(alias="status", pattern="^(pending_approval|approved|rejected)$")] = None,
    search: str | None = None,
):
    return await profile_service.list_profiles(
        current_user,
        profile_type=profile_type,
        community=community,
        district=district,
        place=place,
        status=status_filter,
        search=search,
    )


@router.get(
    "/stats",
    response_model=ProfileStatsResponse,
    dependencies=[Depends(require_permission("profiles:read"))],
)
async def profile_stats(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
):
    return await profile_service.stats(current_user)


@router.get(
    "/{profile_id}",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:read"))],
)
async def get_profile(
    profile_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
):
    return await profile_service.get_by_id(profile_id, current_user)


@router.patch(
    "/{profile_id}",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:manage"))],
)
async def update_profile(
    profile_id: uuid.UUID,
    payload: ProfileUpdateRequest,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    profile = await profile_service.update(profile_id, payload, current_user)
    await session.commit()
    return profile


@router.delete(
    "/{profile_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("profiles:manage"))],
)
async def delete_profile(
    profile_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await profile_service.delete(profile_id, current_user)
    await session.commit()
