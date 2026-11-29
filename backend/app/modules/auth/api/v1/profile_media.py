"""Member gallery photos, horoscope upload, photo/horoscope access requests
and the admin photo-review queue (Module 02).

Registered BEFORE app.api.v1.profiles in router.py: that router owns
GET /profiles/{profile_id}, so anything here with a literal first segment
(/profiles/photos/...) must be matched first or it 422s against the UUID
path param."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.dependencies import get_current_db_user, get_profile_media_service, require_permission
from app.modules.auth.db.session import get_db
from app.modules.auth.models.user import User
from app.modules.auth.schemas.profile import (
    AccessRequestCreate,
    AccessRequestRespond,
    AccessRequestResponse,
    HoroscopeUploadRequest,
    MediaStatsResponse,
    PendingPhotoReviewItem,
    PhotoReviewRequest,
    PhotoUploadRequest,
    ProfilePhotoResponse,
    ProfileResponse,
)
from app.modules.auth.services.profile_media_service import ProfileMediaService

router = APIRouter(prefix="/profiles", tags=["Profile media"])

MemberService = Annotated[ProfileMediaService, Depends(get_profile_media_service)]
DbUser = Annotated[User, Depends(get_current_db_user)]
Db = Annotated[AsyncSession, Depends(get_db)]
member_only = [Depends(require_permission("profiles:browse"))]
staff_only = [Depends(require_permission("profiles:manage"))]


# --- my photos --------------------------------------------------------------


@router.get("/me/photos", response_model=list[ProfilePhotoResponse], dependencies=member_only)
async def list_my_photos(service: MemberService, current_user: DbUser):
    return await service.list_my_photos(current_user)


@router.post(
    "/me/photos", response_model=ProfilePhotoResponse, status_code=status.HTTP_201_CREATED, dependencies=member_only
)
async def add_my_photo(payload: PhotoUploadRequest, service: MemberService, current_user: DbUser, session: Db):
    photo = await service.add_my_photo(current_user, payload.image_base64)
    await session.commit()
    return photo


@router.post("/me/photos/{photo_id}/primary", response_model=ProfilePhotoResponse, dependencies=member_only)
async def set_my_primary_photo(photo_id: uuid.UUID, service: MemberService, current_user: DbUser, session: Db):
    photo = await service.set_my_primary_photo(current_user, photo_id)
    await session.commit()
    return photo


@router.delete("/me/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=member_only)
async def delete_my_photo(photo_id: uuid.UUID, service: MemberService, current_user: DbUser, session: Db):
    await service.delete_my_photo(current_user, photo_id)
    await session.commit()


# --- my horoscope -----------------------------------------------------------


@router.post("/me/horoscope", response_model=ProfileResponse, dependencies=member_only)
async def upload_my_horoscope(payload: HoroscopeUploadRequest, service: MemberService, current_user: DbUser, session: Db):
    profile = await service.upload_my_horoscope(current_user, payload.file_base64)
    await session.commit()
    return profile


@router.delete("/me/horoscope", response_model=ProfileResponse, dependencies=member_only)
async def remove_my_horoscope(service: MemberService, current_user: DbUser, session: Db):
    profile = await service.remove_my_horoscope(current_user)
    await session.commit()
    return profile


@router.get("/me/media-stats", response_model=MediaStatsResponse, dependencies=member_only)
async def my_media_stats(service: MemberService, current_user: DbUser):
    return await service.my_media_stats(current_user)


# --- access requests --------------------------------------------------------


@router.get("/me/access-requests", response_model=list[AccessRequestResponse], dependencies=member_only)
async def list_my_access_requests(
    service: MemberService,
    current_user: DbUser,
    direction: Literal["received", "sent"] = Query(default="received"),
    kind: Literal["photo", "horoscope"] | None = Query(default=None),
    status_filter: Literal["pending", "approved", "declined"] | None = Query(default=None, alias="status"),
):
    return await service.list_my_requests(current_user, direction=direction, kind=kind, status=status_filter)


@router.post("/me/access-requests/{request_id}/respond", response_model=AccessRequestResponse, dependencies=member_only)
async def respond_to_access_request(
    request_id: uuid.UUID, payload: AccessRequestRespond, service: MemberService, current_user: DbUser, session: Db
):
    result = await service.respond_to_request(current_user, request_id, accept=payload.accept)
    await session.commit()
    return result


@router.post(
    "/{profile_id}/access-requests",
    response_model=AccessRequestResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=member_only,
)
async def request_profile_access(
    profile_id: uuid.UUID, payload: AccessRequestCreate, service: MemberService, current_user: DbUser, session: Db
):
    result = await service.request_access(current_user, profile_id, payload.kind)
    await session.commit()
    return result


# --- admin photo review -----------------------------------------------------


@router.get("/photos/review", response_model=list[PendingPhotoReviewItem], dependencies=staff_only)
async def list_photos_for_review(
    service: MemberService,
    status_filter: Literal["pending_review", "approved", "rejected"] = Query(default="pending_review", alias="status"),
):
    return await service.list_photos_for_review(status=status_filter)


@router.post("/photos/{photo_id}/approve", response_model=ProfilePhotoResponse, dependencies=staff_only)
async def approve_photo(photo_id: uuid.UUID, service: MemberService, current_user: DbUser, session: Db):
    photo = await service.review_photo(current_user, photo_id, approve=True)
    await session.commit()
    return photo


@router.post("/photos/{photo_id}/reject", response_model=ProfilePhotoResponse, dependencies=staff_only)
async def reject_photo(
    photo_id: uuid.UUID, payload: PhotoReviewRequest, service: MemberService, current_user: DbUser, session: Db
):
    photo = await service.review_photo(current_user, photo_id, approve=False, reason=payload.reason)
    await session.commit()
    return photo
