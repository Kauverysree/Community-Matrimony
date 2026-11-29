import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.bride.core.security import CurrentUser, require_permission
from app.modules.bride.db.session import get_db
from app.modules.bride.repositories.hobby_repository import HobbyRepository
from app.modules.bride.repositories.preference_repository import PreferenceRepository
from app.modules.bride.repositories.profile_repository import ProfileRepository
from app.modules.bride.schemas.hobby import (
    HobbiesUpdateRequest,
    InterestsUpdateRequest,
    ProfileHobbyResponse,
    ProfileInterestResponse,
)
from app.modules.bride.schemas.preference import PartnerPreferenceRequest, PartnerPreferenceResponse
from app.modules.bride.services.profile_extras_service import ProfileExtrasService
from app.modules.bride.services.profile_service import ProfileService

router = APIRouter(prefix="/profiles", tags=["Bride Profile Hobbies & Preferences"])


def get_extras_service(session: Annotated[AsyncSession, Depends(get_db)]) -> ProfileExtrasService:
    return ProfileExtrasService(
        ProfileService(ProfileRepository(session)), HobbyRepository(session), PreferenceRepository(session)
    )


@router.get("/{profile_id}/hobbies", response_model=list[ProfileHobbyResponse])
async def get_hobbies(
    profile_id: uuid.UUID,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.list_hobbies(user, profile_id)


@router.put("/{profile_id}/hobbies", response_model=list[ProfileHobbyResponse])
async def set_hobbies(
    profile_id: uuid.UUID,
    payload: HobbiesUpdateRequest,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    rows = await service.set_hobbies(user, profile_id, payload.hobby_ids)
    await session.commit()
    return rows


@router.get("/{profile_id}/interests", response_model=list[ProfileInterestResponse])
async def get_interests(
    profile_id: uuid.UUID,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.list_interests(user, profile_id)


@router.put("/{profile_id}/interests", response_model=list[ProfileInterestResponse])
async def set_interests(
    profile_id: uuid.UUID,
    payload: InterestsUpdateRequest,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    rows = await service.set_interests(user, profile_id, payload.interest_ids)
    await session.commit()
    return rows


@router.get("/{profile_id}/preferences", response_model=PartnerPreferenceResponse | None)
async def get_preferences(
    profile_id: uuid.UUID,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.get_preferences(user, profile_id)


@router.put("/{profile_id}/preferences", response_model=PartnerPreferenceResponse)
async def set_preferences(
    profile_id: uuid.UUID,
    payload: PartnerPreferenceRequest,
    service: Annotated[ProfileExtrasService, Depends(get_extras_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    preference = await service.set_preferences(user, profile_id, payload)
    await session.commit()
    return preference
