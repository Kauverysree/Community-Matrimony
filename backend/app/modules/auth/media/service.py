"""MediaService — the only place that writes member media to storage.

Two ways in, one pipeline:

1. Direct upload (preferred, used by the web app):
   ``create_intent`` -> browser POSTs the compressed file straight to S3
   (presigned POST, staging key under ``tmp/``) -> ``finalize`` downloads it,
   validates + re-encodes it, writes the renditions, deletes the staging
   object.
2. Server-side bytes (legacy base64 JSON endpoints, admin profile-create
   selfie, migration script): ``store_bytes`` runs the same processing.

Either way the caller gets back a ``MediaAsset`` whose ``ref`` is written
into the owning column (Profile.selfie_url, ProfilePhoto.url, ...).
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import anyio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import NotFoundException, ValidationException
from app.modules.auth.core.logging import get_logger
from app.modules.auth.media.processing import (
    ALLOWED_IMAGE_MIME,
    PDF_MIME,
    InvalidMediaError,
    process_image,
    sha256_hex,
    sniff_kind,
    validate_pdf,
)
from app.modules.auth.media.storage import get_storage
from app.modules.auth.media.urls import all_object_keys, file_ref, image_ref, is_media_ref
from app.modules.auth.models.media_asset import MEDIA_PURPOSES, MediaAsset
from app.modules.auth.models.profile import Profile

logger = get_logger(__name__)

PURPOSE_ALLOWS_PDF = {"horoscope"}


def max_bytes_for(purpose: str, content_type: str | None = None) -> int:
    if content_type == PDF_MIME:
        return settings.max_document_mb * 1024 * 1024
    return settings.max_upload_mb * 1024 * 1024


def validate_declared(purpose: str, content_type: str, size: int) -> None:
    if purpose not in MEDIA_PURPOSES:
        raise ValidationException(f"Unknown media purpose '{purpose}'")
    allowed = set(ALLOWED_IMAGE_MIME) | ({PDF_MIME} if purpose in PURPOSE_ALLOWS_PDF else set())
    if content_type not in allowed:
        pretty = "an image (JPEG, PNG, WEBP, HEIC)" + (" or a PDF" if purpose in PURPOSE_ALLOWS_PDF else "")
        raise ValidationException(f"Unsupported file type. Please upload {pretty}.")
    limit = max_bytes_for(purpose, content_type)
    if size <= 0:
        raise ValidationException("The file is empty")
    if size > limit:
        raise ValidationException(f"File is too large — the limit is {limit // (1024 * 1024)}MB")


def _prefix_for(profile: Profile, purpose: str, asset_id: uuid.UUID) -> str:
    return f"media/{profile.profile_type}/{profile.id}/{purpose}/{asset_id}"


class MediaService:
    def __init__(self, session: AsyncSession):
        self.session = session

    @property
    def storage(self):
        return get_storage()

    # ------------------------------------------------------------ direct upload

    async def create_intent(
        self,
        *,
        profile: Profile,
        purpose: str,
        content_type: str,
        size: int,
        uploaded_by: uuid.UUID | None,
    ) -> tuple[MediaAsset, dict]:
        validate_declared(purpose, content_type, size)
        asset = MediaAsset(
            id=uuid.uuid4(),
            profile_id=profile.id,
            uploaded_by=uploaded_by,
            purpose=purpose,
            status="uploading",
            storage_backend=self.storage.name,
            declared_content_type=content_type,
            declared_size=size,
        )
        asset.staging_key = f"tmp/uploads/{asset.id}"
        self.session.add(asset)
        await self.session.flush()
        limit = max_bytes_for(purpose, content_type)
        post = await anyio.to_thread.run_sync(
            self.storage.presign_post, asset.staging_key, content_type, limit, settings.s3_presign_upload_ttl
        )
        return asset, {
            "upload_id": asset.id,
            "method": "POST",
            "url": post.url,
            "fields": post.fields,
            "max_bytes": limit,
            "expires_in": settings.s3_presign_upload_ttl,
            "storage": self.storage.name,
        }

    async def get_pending(self, upload_id: uuid.UUID) -> MediaAsset:
        asset = await self.session.get(MediaAsset, upload_id)
        if not asset or asset.status not in ("uploading", "failed"):
            raise NotFoundException("Upload not found or already completed")
        return asset

    async def finalize(self, asset: MediaAsset, profile: Profile) -> MediaAsset:
        if not asset.staging_key:
            raise ValidationException("This upload has no staged file")
        size = await anyio.to_thread.run_sync(self.storage.head_size, asset.staging_key)
        if size is None:
            raise ValidationException("The file was not uploaded yet — please retry the upload")
        limit = max_bytes_for(asset.purpose, asset.declared_content_type)
        if size > limit:
            await anyio.to_thread.run_sync(self.storage.delete_keys, [asset.staging_key])
            raise ValidationException("Uploaded file exceeds the size limit")
        raw = await anyio.to_thread.run_sync(self.storage.get_bytes, asset.staging_key)
        try:
            await self._process_into(asset, profile, raw)
        except ValidationException as exc:
            asset.status = "failed"
            asset.error = exc.message[:300]
            await self.session.flush()
            raise
        finally:
            await anyio.to_thread.run_sync(self.storage.delete_keys, [asset.staging_key])
        asset.staging_key = None
        await self.session.flush()
        return asset

    # ------------------------------------------------------------- server bytes

    async def store_bytes(
        self, *, raw: bytes, profile: Profile, purpose: str, uploaded_by: uuid.UUID | None
    ) -> MediaAsset:
        if purpose not in MEDIA_PURPOSES:
            raise ValidationException(f"Unknown media purpose '{purpose}'")
        asset = MediaAsset(
            id=uuid.uuid4(),
            profile_id=profile.id,
            uploaded_by=uploaded_by,
            purpose=purpose,
            status="uploading",
            storage_backend=self.storage.name,
            declared_size=len(raw),
        )
        self.session.add(asset)
        await self.session.flush()
        await self._process_into(asset, profile, raw)
        await self.session.flush()
        return asset

    # ---------------------------------------------------------------- internals

    async def _process_into(self, asset: MediaAsset, profile: Profile, raw: bytes) -> None:
        prefix = _prefix_for(profile, asset.purpose, asset.id)
        kind = sniff_kind(raw)
        try:
            if kind == "pdf":
                if asset.purpose not in PURPOSE_ALLOWS_PDF:
                    raise InvalidMediaError("A PDF can only be uploaded as a horoscope")
                validate_pdf(raw)
                if len(raw) > settings.max_document_mb * 1024 * 1024:
                    raise InvalidMediaError(f"PDF exceeds the {settings.max_document_mb}MB limit")
                key = f"{prefix}/original.pdf"
                await anyio.to_thread.run_sync(self.storage.put_bytes, key, raw, PDF_MIME)
                asset.ref = file_ref(key)
                asset.mime_type = PDF_MIME
                asset.bytes_total = len(raw)
                asset.sha256 = sha256_hex(raw)
                asset.variants = {"file": {"key": key, "bytes": len(raw)}}
            else:
                if len(raw) > settings.max_upload_mb * 1024 * 1024:
                    raise InvalidMediaError(f"Image exceeds the {settings.max_upload_mb}MB limit")
                processed = await anyio.to_thread.run_sync(process_image, raw)
                variants: dict[str, dict] = {}
                for name, rendition in processed.renditions.items():
                    key = f"{prefix}/{name}.webp"
                    await anyio.to_thread.run_sync(self.storage.put_bytes, key, rendition.data, rendition.content_type)
                    variants[name] = {"key": key, "w": rendition.width, "h": rendition.height, "bytes": rendition.size}
                asset.ref = image_ref(prefix)
                asset.mime_type = "image/webp"
                asset.width = processed.width
                asset.height = processed.height
                asset.sha256 = processed.sha256
                asset.variants = variants
                asset.bytes_total = sum(v["bytes"] for v in variants.values())
        except InvalidMediaError as exc:
            raise ValidationException(str(exc)) from exc
        asset.storage_prefix = prefix
        asset.status = "ready"
        asset.error = None
        asset.completed_at = datetime.now(timezone.utc)

    # ------------------------------------------------------------------ queries

    async def list_ready(self, profile_id: uuid.UUID, purpose: str) -> list[MediaAsset]:
        result = await self.session.execute(
            select(MediaAsset)
            .where(MediaAsset.profile_id == profile_id, MediaAsset.purpose == purpose, MediaAsset.status == "ready")
            .order_by(MediaAsset.created_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_ref(self, ref: str) -> MediaAsset | None:
        result = await self.session.execute(select(MediaAsset).where(MediaAsset.ref == ref))
        return result.scalars().first()

    # ------------------------------------------------------------------ delete

    async def delete_ref(self, ref: str | None) -> None:
        """Removes the objects behind a media:// ref (no-op for legacy URLs)."""
        if not is_media_ref(ref):
            return
        try:
            keys = all_object_keys(ref)  # type: ignore[arg-type]
        except ValueError:
            return
        try:
            await anyio.to_thread.run_sync(self.storage.delete_keys, keys)
        except Exception:  # noqa: BLE001 - storage hiccup must not block the DB change
            logger.exception("media delete failed for %s", ref)
        asset = await self.get_by_ref(ref)  # type: ignore[arg-type]
        if asset:
            asset.status = "deleted"
            await self.session.flush()
