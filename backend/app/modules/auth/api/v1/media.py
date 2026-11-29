"""Direct-to-S3 media uploads + the signed media gateway.

Upload flow (used by the web app for every photo/horoscope):

    1. POST /media/uploads                 -> presigned POST (S3) for a staging key
    2. browser POSTs the compressed file   -> straight to S3 (never through this service)
    3. POST /media/uploads/{id}/complete   -> validate, re-encode sm/md/lg WebP,
                                              store, attach to the profile

Read flow:

    GET /media/v/{token}/{variant}         -> 302 to a short-lived presigned S3 GET

In local mode (no AWS keys) steps 2 and the read redirect target this
service instead (/media/local-upload, /media/local-file/...), so the
frontend code path is identical.
"""

import mimetypes
import uuid
from typing import Annotated

import anyio
from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import FileResponse, RedirectResponse, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.config import settings
from app.modules.auth.core.dependencies import (
    CurrentUser,
    get_current_db_user,
    get_current_user,
    get_profile_media_service,
    get_profile_service,
    require_permission,
)
from app.modules.auth.core.exceptions import ForbiddenException, NotFoundException, ValidationException
from app.modules.auth.db.session import get_db
from app.modules.auth.media.service import MediaService
from app.modules.auth.media.storage import LocalStorage, get_storage
from app.modules.auth.media.urls import FILE_VARIANT, IMAGE_VARIANTS, object_key, parse_ref, read_token
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.user import User
from app.modules.auth.schemas.profile import (
    MediaAssetInfo,
    MediaConfigResponse,
    MediaUploadCompleteResponse,
    MediaUploadIntentRequest,
    MediaUploadIntentResponse,
    ProfilePhotoResponse,
    ProfileResponse,
)
from app.modules.auth.services.profile_media_service import ProfileMediaService
from app.modules.auth.services.profile_service import ProfileService

router = APIRouter(prefix="/media", tags=["Media"])

Db = Annotated[AsyncSession, Depends(get_db)]
DbUser = Annotated[User, Depends(get_current_db_user)]
Claims = Annotated[CurrentUser, Depends(get_current_user)]
Profiles = Annotated[ProfileService, Depends(get_profile_service)]
Gallery = Annotated[ProfileMediaService, Depends(get_profile_media_service)]

STAFF_PERMISSION = "profiles:manage"
MEMBER_PERMISSION = "profiles:browse"


def _is_staff(claims: CurrentUser) -> bool:
    return STAFF_PERMISSION in claims.permissions


async def _target_profile(
    profiles: ProfileService, claims: CurrentUser, user: User, profile_id: uuid.UUID | None
) -> Profile:
    if profile_id is not None and _is_staff(claims):
        # get_by_id enforces the community-admin scope.
        return await profiles.get_by_id(profile_id, user)
    if MEMBER_PERMISSION not in claims.permissions and not _is_staff(claims):
        raise ForbiddenException("You are not allowed to upload media")
    profile = await profiles.profile_repository.get_by_user_id(user.id)
    if not profile:
        raise NotFoundException("No profile is linked to this account")
    return profile


@router.get("/config", response_model=MediaConfigResponse)
async def media_config(_claims: Claims):
    return MediaConfigResponse(
        storage=get_storage().name,
        max_upload_mb=settings.max_upload_mb,
        max_document_mb=settings.max_document_mb,
        image_variants=list(IMAGE_VARIANTS),
    )


@router.post("/uploads", response_model=MediaUploadIntentResponse, status_code=status.HTTP_201_CREATED)
async def create_upload(
    payload: MediaUploadIntentRequest,
    claims: Claims,
    user: DbUser,
    profiles: Profiles,
    gallery: Gallery,
    session: Db,
):
    profile = await _target_profile(profiles, claims, user, payload.profile_id)
    if payload.purpose == "gallery_photo":
        await gallery.ensure_gallery_capacity(profile)
    _asset, intent = await MediaService(session).create_intent(
        profile=profile,
        purpose=payload.purpose,
        content_type=payload.content_type,
        size=payload.size,
        uploaded_by=user.id,
    )
    await session.commit()
    return intent


@router.post("/uploads/{upload_id}/complete", response_model=MediaUploadCompleteResponse)
async def complete_upload(
    upload_id: uuid.UUID,
    claims: Claims,
    user: DbUser,
    profiles: Profiles,
    gallery: Gallery,
    session: Db,
):
    media = MediaService(session)
    asset = await media.get_pending(upload_id)
    if asset.uploaded_by != user.id:
        raise NotFoundException("Upload not found or already completed")
    profile = await profiles.profile_repository.get_by_id(asset.profile_id) if asset.profile_id else None
    if not profile:
        raise NotFoundException("The profile for this upload no longer exists")
    acting_for_other = profile.user_id != user.id
    if acting_for_other:
        if not _is_staff(claims):
            raise ForbiddenException("You can only upload media for your own profile")
        profiles._assert_in_scope(user, profile)  # noqa: SLF001 - same object-level scope rule as every profile route

    if asset.purpose == "gallery_photo":
        await gallery.ensure_gallery_capacity(profile)

    await media.finalize(asset, profile)

    result = MediaUploadCompleteResponse(asset=MediaAssetInfo.model_validate(asset))
    if asset.purpose == "selfie":
        updated = await profiles.apply_selfie(profile, asset.ref, user)
        result.profile = ProfileResponse.model_validate(updated)
    elif asset.purpose == "profile_picture":
        updated = await profiles.apply_profile_picture(profile, asset.ref, user)
        result.profile = ProfileResponse.model_validate(updated)
    elif asset.purpose == "horoscope":
        updated = await gallery.apply_horoscope(profile, asset.ref, user)
        result.profile = ProfileResponse.model_validate(updated)
    elif asset.purpose == "gallery_photo":
        photo = await gallery.add_photo_from_asset(profile, asset, user, approved_by_staff=acting_for_other)
        await session.flush()
        result.photo = ProfilePhotoResponse.model_validate(photo)
    else:  # pragma: no cover - purpose is validated at intent time
        raise ValidationException("Unknown media purpose")

    await session.commit()
    return result


@router.post("/local-upload", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
async def local_upload(request: Request):
    """Stand-in for the S3 presigned POST in local mode. Authorised by the
    signed form fields (exactly like S3), not by a bearer token."""
    storage = get_storage()
    if not isinstance(storage, LocalStorage):
        raise NotFoundException("Local uploads are disabled (S3 storage is active)")
    form = await request.form()
    fields = {k: v for k, v in form.items() if isinstance(v, str)}
    try:
        key, content_type, max_bytes = LocalStorage.verify_post_fields(fields)
    except PermissionError as exc:
        raise ForbiddenException(str(exc)) from exc
    upload = form.get("file")
    if upload is None or isinstance(upload, str):
        raise ValidationException("Missing file")
    data = await upload.read(max_bytes + 1)
    if not data or len(data) > max_bytes:
        raise ValidationException("File is empty or exceeds the size limit")
    await anyio.to_thread.run_sync(storage.put_bytes, key, data, content_type)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/v/{token}/{variant}", include_in_schema=False)
async def media_gateway(token: str, variant: str):
    ref = read_token(token)
    if not ref:
        # Expired/forged link: the page re-fetches its data for a fresh URL.
        raise NotFoundException("This media link has expired")
    kind, _ = parse_ref(ref)
    if kind == "file":
        variant = FILE_VARIANT
    elif variant not in IMAGE_VARIANTS:
        raise NotFoundException("Unknown image size")
    key = object_key(ref, variant)
    storage = get_storage()
    download_name = key.rsplit("/", 1)[-1] if kind == "file" else None
    target = await anyio.to_thread.run_sync(storage.presign_get, key, settings.s3_presign_get_ttl, download_name)
    return RedirectResponse(
        target,
        status_code=status.HTTP_302_FOUND,
        headers={"Cache-Control": "private, max-age=300", "Referrer-Policy": "no-referrer"},
    )


@router.get("/local-file/{key:path}", include_in_schema=False)
async def local_file(key: str, expires: Annotated[int, Query()], signature: Annotated[str, Query()]):
    storage = get_storage()
    if not isinstance(storage, LocalStorage):
        raise NotFoundException("Not found")
    if not LocalStorage.verify_get(key, expires, signature):
        raise ForbiddenException("This media link has expired")
    try:
        path = storage.path_for(key)
    except ValueError as exc:
        raise NotFoundException("Not found") from exc
    if not path.is_file():
        raise NotFoundException("Not found")
    media_type = "image/webp" if path.suffix == ".webp" else (mimetypes.guess_type(path.name)[0] or "application/octet-stream")
    return FileResponse(path, media_type=media_type, headers={"Cache-Control": "private, max-age=3600"})


# Staff helper: which storage is active (shown on the admin photo queue).
@router.get("/health", dependencies=[Depends(require_permission(STAFF_PERMISSION))], include_in_schema=False)
async def media_health():
    return {"storage": get_storage().name, "bucket": settings.aws_s3_bucket or None, "region": settings.aws_region}
