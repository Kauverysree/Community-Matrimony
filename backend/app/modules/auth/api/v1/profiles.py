import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.dependencies import (
    get_access_token,
    get_current_db_user,
    get_discovery_service,
    get_profile_service,
    require_permission,
)
from app.modules.auth.core.exceptions import ValidationException
from app.modules.auth.db.session import get_db
from app.modules.auth.models.user import User
from app.modules.auth.schemas.discovery import MemberProfileView
from app.modules.auth.schemas.interest import InterestResponse, InterestSendRequest
from app.modules.auth.schemas.profile import (
    Base64ImageUploadRequest,
    ProfileBrowseListItem,
    ProfileCreateRequest,
    ProfileListItem,
    ProfileResponse,
    ProfileStatsResponse,
    ProfileUpdateRequest,
    SelfieHistoryItem,
    SelfieReviewRequest,
)
from app.modules.auth.services.discovery_service import DiscoveryService
from app.modules.auth.services.profile_service import ProfileService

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
    selfie_status: Annotated[str | None, Query(pattern="^(pending_review|approved|rejected)$")] = None,
):
    return await profile_service.list_profiles(
        current_user,
        profile_type=profile_type,
        community=community,
        district=district,
        place=place,
        status=status_filter,
        search=search,
        selfie_status=selfie_status,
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
    "/me",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def get_my_profile(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    """The logged-in bride/groom's own profile — full detail, always (no
    masking; browse()'s interest-gating only applies to *other* profiles).
    Commits because the service stamps last_active_at (throttled)."""
    profile = await profile_service.get_my_profile(current_user)
    await session.commit()
    return profile


@router.patch(
    "/me",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def update_my_profile(
    payload: ProfileUpdateRequest,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    profile = await profile_service.update_my_profile(current_user, payload)
    await session.commit()
    return profile


@router.post(
    "/me/photo",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def update_my_photo(
    payload: Base64ImageUploadRequest,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    profile = await profile_service.update_my_photo(current_user, payload.image_base64)
    await session.commit()
    return profile


@router.post(
    "/me/selfie",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def update_my_selfie(
    payload: Base64ImageUploadRequest,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    """Recapture — resets is_selfie_verified, an admin must re-review."""
    profile = await profile_service.update_my_selfie(current_user, payload.image_base64)
    await session.commit()
    return profile


@router.delete(
    "/me/selfie",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def remove_my_selfie(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    """Clears the current selfie ("Not Submitted") — past captures stay on
    disk and remain visible via GET /me/selfie-history."""
    profile = await profile_service.remove_my_selfie(current_user)
    await session.commit()
    return profile


@router.get(
    "/me/selfie-history",
    response_model=list[SelfieHistoryItem],
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def get_my_selfie_history(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
):
    history = await profile_service.get_my_selfie_history(current_user)
    return [SelfieHistoryItem(url=url, captured_at=captured_at) for url, captured_at in history]


@router.get(
    "/browse",
    response_model=list[ProfileBrowseListItem],
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def browse_search(
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    search: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
    user_ids: Annotated[str | None, Query(description="Comma-separated auth-service user ids to resolve to names")] = None,
):
    """Member-facing "find someone to message" search (by `search`) — or the
    reverse lookup a chat UI needs to turn a conversation's bare user_id
    into a display name (by `user_ids`, comma-separated). Registered before
    /{profile_id} so "browse" is never parsed as a profile id."""
    if user_ids:
        try:
            ids = [uuid.UUID(part) for part in user_ids.split(",") if part]
        except ValueError as exc:
            raise ValidationException("user_ids must be a comma-separated list of UUIDs") from exc
        return await profile_service.browse_by_user_ids(current_user, ids)
    if not search:
        raise ValidationException("Either 'search' or 'user_ids' is required")
    return await profile_service.browse_search(current_user, search)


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


@router.post(
    "/{profile_id}/verify-selfie",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:manage"))],
)
async def verify_selfie(
    profile_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    profile = await profile_service.verify_selfie(profile_id, current_user)
    await session.commit()
    return profile


@router.post(
    "/{profile_id}/reject-selfie",
    response_model=ProfileResponse,
    dependencies=[Depends(require_permission("profiles:manage"))],
)
async def reject_selfie(
    profile_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
    payload: SelfieReviewRequest | None = None,
):
    profile = await profile_service.reject_selfie(profile_id, current_user, reason=payload.reason if payload else None)
    await session.commit()
    return profile


@router.get(
    "/{profile_id}/browse",
    response_model=MemberProfileView,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def browse_profile(
    profile_id: uuid.UUID,
    discovery_service: Annotated[DiscoveryService, Depends(get_discovery_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    """Member-to-member view of another bride/groom's profile. Public card
    fields always; contact + family only once an interest is accepted;
    photos/horoscope per the target's privacy switches (see
    DiscoveryService.browse_detail). Every visit is recorded for the
    target's "Visitors" timeline."""
    view = await discovery_service.browse_detail(current_user, profile_id, access_token)
    await session.commit()
    return view


@router.post(
    "/{profile_id}/interest",
    response_model=InterestResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def send_interest(
    profile_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
    payload: InterestSendRequest | None = None,
):
    """Body is optional ({"message": ...}); an empty or missing message is
    stored as the server's default text (GET /interests/default-message)."""
    message = payload.message if payload else None
    return await profile_service.send_interest(profile_id, current_user, access_token, message=message)
