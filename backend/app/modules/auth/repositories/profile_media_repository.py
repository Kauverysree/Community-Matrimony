import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.profile import Profile
from app.modules.auth.models.profile_media import ProfileAccessRequest, ProfilePhoto


class ProfileMediaRepository:
    """Gallery photos + photo/horoscope access requests (Module 02)."""

    def __init__(self, session: AsyncSession):
        self.session = session

    # --- photos -------------------------------------------------------------

    async def list_photos(self, profile_id: uuid.UUID, *, status: str | None = None) -> list[ProfilePhoto]:
        query = select(ProfilePhoto).where(ProfilePhoto.profile_id == profile_id)
        if status:
            query = query.where(ProfilePhoto.status == status)
        query = query.order_by(ProfilePhoto.is_primary.desc(), ProfilePhoto.created_at.desc())
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def count_photos(self, profile_id: uuid.UUID) -> int:
        result = await self.session.execute(
            select(func.count()).select_from(ProfilePhoto).where(ProfilePhoto.profile_id == profile_id)
        )
        return int(result.scalar_one())

    async def get_photo(self, photo_id: uuid.UUID) -> ProfilePhoto | None:
        result = await self.session.execute(select(ProfilePhoto).where(ProfilePhoto.id == photo_id))
        return result.scalar_one_or_none()

    async def add_photo(self, photo: ProfilePhoto) -> ProfilePhoto:
        self.session.add(photo)
        await self.session.flush()
        return photo

    async def delete_photo(self, photo: ProfilePhoto) -> None:
        await self.session.delete(photo)
        await self.session.flush()

    async def list_photos_for_review(self, *, status: str, limit: int = 200) -> list[tuple[ProfilePhoto, Profile]]:
        result = await self.session.execute(
            select(ProfilePhoto, Profile)
            .join(Profile, Profile.id == ProfilePhoto.profile_id)
            .where(ProfilePhoto.status == status)
            .order_by(ProfilePhoto.created_at.asc())
            .limit(limit)
        )
        return [(row[0], row[1]) for row in result.all()]

    async def count_photos_for_review(self, *, status: str) -> int:
        result = await self.session.execute(
            select(func.count()).select_from(ProfilePhoto).where(ProfilePhoto.status == status)
        )
        return int(result.scalar_one())

    # --- access requests ----------------------------------------------------

    async def get_request(self, request_id: uuid.UUID) -> ProfileAccessRequest | None:
        result = await self.session.execute(select(ProfileAccessRequest).where(ProfileAccessRequest.id == request_id))
        return result.scalar_one_or_none()

    async def find_request(
        self, requester_profile_id: uuid.UUID, target_profile_id: uuid.UUID, kind: str
    ) -> ProfileAccessRequest | None:
        result = await self.session.execute(
            select(ProfileAccessRequest).where(
                ProfileAccessRequest.requester_profile_id == requester_profile_id,
                ProfileAccessRequest.target_profile_id == target_profile_id,
                ProfileAccessRequest.kind == kind,
            )
        )
        return result.scalar_one_or_none()

    async def add_request(self, request: ProfileAccessRequest) -> ProfileAccessRequest:
        self.session.add(request)
        await self.session.flush()
        return request

    async def list_requests(
        self, profile_id: uuid.UUID, *, direction: str, kind: str | None = None, status: str | None = None
    ) -> list[tuple[ProfileAccessRequest, Profile]]:
        """direction="received": requests targeting this profile, joined with
        the requester's profile; "sent": requests this profile made, joined
        with the target's profile."""
        if direction == "sent":
            other = Profile.id == ProfileAccessRequest.target_profile_id
            mine = ProfileAccessRequest.requester_profile_id == profile_id
        else:
            other = Profile.id == ProfileAccessRequest.requester_profile_id
            mine = ProfileAccessRequest.target_profile_id == profile_id
        query = select(ProfileAccessRequest, Profile).join(Profile, other).where(mine)
        if kind:
            query = query.where(ProfileAccessRequest.kind == kind)
        if status:
            query = query.where(ProfileAccessRequest.status == status)
        query = query.order_by(ProfileAccessRequest.created_at.desc())
        result = await self.session.execute(query)
        return [(row[0], row[1]) for row in result.all()]

    async def count_pending_received(self, profile_id: uuid.UUID, kind: str) -> int:
        result = await self.session.execute(
            select(func.count())
            .select_from(ProfileAccessRequest)
            .where(
                ProfileAccessRequest.target_profile_id == profile_id,
                ProfileAccessRequest.kind == kind,
                ProfileAccessRequest.status == "pending",
            )
        )
        return int(result.scalar_one())

    async def has_approved_access(self, requester_profile_id: uuid.UUID, target_profile_id: uuid.UUID, kind: str) -> bool:
        request = await self.find_request(requester_profile_id, target_profile_id, kind)
        return request is not None and request.status == "approved"
