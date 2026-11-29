"""Gallery photos, horoscope upload and photo/horoscope access requests for
the signed-in member (Module 02), plus the admin photo-review queue.

Kept separate from ProfileService (already ~400 lines) — it shares the
same ProfileRepository for ownership lookups. Every file is stored through
MediaService (app/media/service.py) -> private S3 bucket (or local media
dir in dev), and the owning column holds a media:// ref."""

import uuid
from datetime import datetime, timezone

from app.modules.auth.core.exceptions import ConflictException, ForbiddenException, NotFoundException, ValidationException
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.profile_media import ProfileAccessRequest, ProfilePhoto
from app.modules.auth.models.user import User
from app.modules.auth.repositories.profile_media_repository import ProfileMediaRepository
from app.modules.auth.repositories.profile_repository import ProfileRepository
from app.modules.auth.media.service import MediaService
from app.modules.auth.models.media_asset import MediaAsset
from app.modules.auth.schemas.profile import MAX_GALLERY_PHOTOS, decode_upload_data_url
from app.modules.auth.services.notification_client import notification_client


def _display_photo(profile: Profile) -> str | None:
    return profile.profile_picture_url or profile.selfie_url


class ProfileMediaService:
    def __init__(self, media_repository: ProfileMediaRepository, profile_repository: ProfileRepository):
        self.media_repository = media_repository
        self.profile_repository = profile_repository

    @property
    def media(self) -> MediaService:
        return MediaService(self.media_repository.session)

    async def _own_profile(self, current_user: User) -> Profile:
        profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not profile:
            raise NotFoundException("No profile is linked to this account")
        return profile

    # --- gallery photos -----------------------------------------------------

    async def list_my_photos(self, current_user: User) -> list[ProfilePhoto]:
        profile = await self._own_profile(current_user)
        return await self.media_repository.list_photos(profile.id)

    async def add_my_photo(self, current_user: User, image_base64: str) -> ProfilePhoto:
        profile = await self._own_profile(current_user)
        await self.ensure_gallery_capacity(profile)
        raw, _ext = decode_upload_data_url(image_base64, kind="photo")
        asset = await self.media.store_bytes(raw=raw, profile=profile, purpose="gallery_photo", uploaded_by=current_user.id)
        return await self.add_photo_from_asset(profile, asset, current_user, approved_by_staff=False)

    async def ensure_gallery_capacity(self, profile: Profile) -> None:
        if await self.media_repository.count_photos(profile.id) >= MAX_GALLERY_PHOTOS:
            raise ValidationException(f"You can upload up to {MAX_GALLERY_PHOTOS} photos. Remove one to add another.")

    async def add_photo_from_asset(
        self, profile: Profile, asset: MediaAsset, current_user: User, *, approved_by_staff: bool
    ) -> ProfilePhoto:
        """A member's own upload waits for admin review. A photo an admin
        uploads on the member's behalf (profile wizard) is approved straight
        away — the uploader *is* the reviewer."""
        first_photo = await self.media_repository.count_photos(profile.id) == 0
        photo = ProfilePhoto(profile_id=profile.id, url=asset.ref, status="pending_review", is_primary=first_photo)
        if approved_by_staff:
            photo.status = "approved"
            photo.reviewed_by = current_user.id
            photo.reviewed_at = datetime.now(timezone.utc)
        await self.media_repository.add_photo(photo)
        # A member's brand-new primary photo is not shown to other members
        # until an admin approves it (see review_photo), so
        # profile_picture_url is only updated once approved.
        if photo.is_primary and photo.status == "approved":
            profile.profile_picture_url = photo.url
            await self.media_repository.session.flush()
        return photo

    async def set_my_primary_photo(self, current_user: User, photo_id: uuid.UUID) -> ProfilePhoto:
        profile = await self._own_profile(current_user)
        photo = await self.media_repository.get_photo(photo_id)
        if not photo or photo.profile_id != profile.id:
            raise NotFoundException("Photo not found")
        for other in await self.media_repository.list_photos(profile.id):
            other.is_primary = other.id == photo.id
        if photo.status == "approved":
            profile.profile_picture_url = photo.url
        await self.media_repository.session.flush()
        return photo

    async def delete_my_photo(self, current_user: User, photo_id: uuid.UUID) -> None:
        profile = await self._own_profile(current_user)
        photo = await self.media_repository.get_photo(photo_id)
        if not photo or photo.profile_id != profile.id:
            raise NotFoundException("Photo not found")
        was_primary = photo.is_primary
        photo_ref = photo.url
        if profile.profile_picture_url == photo.url:
            profile.profile_picture_url = None
        await self.media_repository.delete_photo(photo)
        await self.media.delete_ref(photo_ref)
        if was_primary:
            remaining = await self.media_repository.list_photos(profile.id)
            if remaining:
                remaining[0].is_primary = True
                if remaining[0].status == "approved":
                    profile.profile_picture_url = remaining[0].url
        await self.media_repository.session.flush()

    # --- horoscope ----------------------------------------------------------

    async def upload_my_horoscope(self, current_user: User, file_base64: str) -> Profile:
        profile = await self._own_profile(current_user)
        raw, _ext = decode_upload_data_url(file_base64, kind="horoscope")
        asset = await self.media.store_bytes(raw=raw, profile=profile, purpose="horoscope", uploaded_by=current_user.id)
        return await self.apply_horoscope(profile, asset.ref, current_user)

    async def apply_horoscope(self, profile: Profile, ref: str | None, current_user: User) -> Profile:
        previous = profile.horoscope_pdf_url
        profile.horoscope_pdf_url = ref
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        if previous and previous != ref:
            await self.media.delete_ref(previous)
        return profile

    async def remove_my_horoscope(self, current_user: User) -> Profile:
        profile = await self._own_profile(current_user)
        return await self.apply_horoscope(profile, None, current_user)

    # --- media stats --------------------------------------------------------

    async def my_media_stats(self, current_user: User) -> dict:
        profile = await self._own_profile(current_user)
        return {
            "photo_requests_pending": await self.media_repository.count_pending_received(profile.id, "photo"),
            "horoscope_requests_pending": await self.media_repository.count_pending_received(profile.id, "horoscope"),
            "photos_uploaded": await self.media_repository.count_photos(profile.id),
            "photos_limit": MAX_GALLERY_PHOTOS,
            "horoscope_uploaded": bool(profile.horoscope_pdf_url),
        }

    # --- access requests ----------------------------------------------------

    @staticmethod
    def _party(profile: Profile) -> dict:
        return {
            "id": profile.id,
            "profile_code": profile.profile_code,
            "profile_type": profile.profile_type,
            "name": profile.name,
            "photo_url": _display_photo(profile),
        }

    def _serialize_request(self, request: ProfileAccessRequest, requester: Profile, target: Profile) -> dict:
        return {
            "id": request.id,
            "kind": request.kind,
            "status": request.status,
            "created_at": request.created_at,
            "responded_at": request.responded_at,
            "requester": self._party(requester),
            "target": self._party(target),
        }

    async def request_access(self, current_user: User, target_profile_id: uuid.UUID, kind: str) -> dict:
        requester = await self._own_profile(current_user)
        target = await self.profile_repository.get_by_id(target_profile_id)
        if not target or target.status != "approved":
            raise NotFoundException("Profile not found")
        if target.id == requester.id:
            raise ValidationException("You cannot request access to your own profile")
        if target.profile_type == requester.profile_type:
            raise ForbiddenException("Access requests can only be sent to profiles of the opposite type")
        existing = await self.media_repository.find_request(requester.id, target.id, kind)
        if existing:
            if existing.status == "declined":
                # Allow one re-ask after a decline by reopening the same row.
                existing.status = "pending"
                existing.responded_at = None
                await self.media_repository.session.flush()
                return self._serialize_request(existing, requester, target)
            raise ConflictException(f"You have already requested {kind} access to this profile")
        request = ProfileAccessRequest(requester_profile_id=requester.id, target_profile_id=target.id, kind=kind)
        await self.media_repository.add_request(request)
        return self._serialize_request(request, requester, target)

    async def list_my_requests(
        self, current_user: User, *, direction: str, kind: str | None = None, status: str | None = None
    ) -> list[dict]:
        profile = await self._own_profile(current_user)
        rows = await self.media_repository.list_requests(profile.id, direction=direction, kind=kind, status=status)
        if direction == "sent":
            return [self._serialize_request(req, profile, other) for req, other in rows]
        return [self._serialize_request(req, other, profile) for req, other in rows]

    async def respond_to_request(self, current_user: User, request_id: uuid.UUID, *, accept: bool) -> dict:
        profile = await self._own_profile(current_user)
        request = await self.media_repository.get_request(request_id)
        if not request or request.target_profile_id != profile.id:
            raise NotFoundException("Request not found")
        if request.status != "pending":
            raise ConflictException("This request has already been answered")
        request.status = "approved" if accept else "declined"
        request.responded_at = datetime.now(timezone.utc)
        await self.media_repository.session.flush()
        requester = await self.profile_repository.get_by_id(request.requester_profile_id)
        return self._serialize_request(request, requester, profile)

    # --- visibility helpers used by ProfileService.browse (Module 05) -------

    async def viewer_can_see_photos(self, viewer: Profile, target: Profile, *, interest_accepted: bool) -> bool:
        if target.show_photos_to == "everyone" or viewer.id == target.id or interest_accepted:
            return True
        return await self.media_repository.has_approved_access(viewer.id, target.id, "photo")

    async def viewer_can_see_horoscope(self, viewer: Profile, target: Profile, *, interest_accepted: bool) -> bool:
        if not target.horoscope_requires_approval or viewer.id == target.id or interest_accepted:
            return True
        return await self.media_repository.has_approved_access(viewer.id, target.id, "horoscope")

    # --- admin review queue -------------------------------------------------

    async def list_photos_for_review(self, *, status: str) -> list[dict]:
        rows = await self.media_repository.list_photos_for_review(status=status)
        return [
            {
                "id": photo.id,
                "profile_id": photo.profile_id,
                "url": photo.url,
                "status": photo.status,
                "is_primary": photo.is_primary,
                "rejection_reason": photo.rejection_reason,
                "reviewed_at": photo.reviewed_at,
                "created_at": photo.created_at,
                "profile_code": profile.profile_code,
                "profile_name": profile.name,
                "profile_type": profile.profile_type,
            }
            for photo, profile in rows
        ]

    async def review_photo(
        self, current_user: User, photo_id: uuid.UUID, *, approve: bool, reason: str | None = None
    ) -> ProfilePhoto:
        photo = await self.media_repository.get_photo(photo_id)
        if not photo:
            raise NotFoundException("Photo not found")
        photo.status = "approved" if approve else "rejected"
        photo.reviewed_by = current_user.id
        photo.reviewed_at = datetime.now(timezone.utc)
        photo.rejection_reason = None if approve else reason
        profile = await self.profile_repository.get_by_id(photo.profile_id)
        if profile:
            if approve and photo.is_primary:
                profile.profile_picture_url = photo.url
            elif not approve and profile.profile_picture_url == photo.url:
                profile.profile_picture_url = None
        await self.media_repository.session.flush()
        if profile and profile.user_id:
            await notification_client.send_member_push(
                profile.user_id,
                title="Photo approved" if approve else "Photo not approved",
                body=(
                    "Your gallery photo is now visible to other members."
                    if approve
                    else (reason or "One of your gallery photos was not approved. Please upload a clearer photo.")
                ),
                type="photo_approved" if approve else "photo_rejected",
                url="/dashboard/photos-horoscope",
            )
        return photo
