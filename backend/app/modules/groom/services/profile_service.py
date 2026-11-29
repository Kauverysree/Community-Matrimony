import time
import uuid

from fastapi import HTTPException, status

from app.modules.groom.core.security import CurrentUser
from app.modules.groom.models.profile import GroomProfile
from app.modules.groom.repositories.profile_repository import ProfileRepository
from app.modules.groom.schemas.profile import ProfileCreateRequest, ProfileUpdateRequest
from app.modules.groom.services.approval_client import ApprovalServiceClient
from app.modules.groom.services.user_service_client import UserServiceClient

PROFILE_CODE_PREFIX = "CMG"  # Community Matrimony Groom


async def _generate_profile_code(repository: ProfileRepository, office_code: str | None) -> str:
    # Office-scoped admins get a readable, sequential code per office (e.g.
    # "CBECMG001", "CBECMG002", ...) instead of a random time-based suffix,
    # so codes sort/read naturally by city. Admins without an office_code
    # (e.g. the unscoped superadmin) keep the old random-suffix format —
    # there's no office to prefix with, and existing codes of that shape are
    # left untouched either way, this only changes what's generated next.
    if office_code:
        prefix = f"{office_code}{PROFILE_CODE_PREFIX}"
        next_seq = await repository.get_max_sequence_for_prefix(prefix) + 1
        return f"{prefix}{next_seq:03d}"
    return f"{PROFILE_CODE_PREFIX}{str(int(time.time() * 1000))[-10:]}"


class ProfileService:
    def __init__(self, repository: ProfileRepository):
        self.repository = repository

    def _assert_in_scope(self, user: CurrentUser, profile: GroomProfile) -> None:
        if user.is_scoped and (profile.community != user.community or profile.district != user.district):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Profile is outside your assigned scope")

    async def list_profiles(
        self, user: CurrentUser, *, community: str | None, district: str | None, place: str | None,
        status_filter: str | None, search: str | None,
    ) -> list[GroomProfile]:
        if user.is_scoped:
            community, district = user.community, user.district
        return await self.repository.list_profiles(
            community=community, district=district, place=place, status=status_filter,
            search=search, unscoped=not user.is_scoped,
        )

    async def get_stats(self, user: CurrentUser) -> dict[str, int]:
        return await self.repository.get_stats(
            community=user.community, district=user.district, unscoped=not user.is_scoped,
        )

    async def get_by_id(self, user: CurrentUser, profile_id: uuid.UUID) -> GroomProfile:
        profile = await self.repository.get_by_id(profile_id)
        if not profile:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
        self._assert_in_scope(user, profile)
        return profile

    async def create(self, user: CurrentUser, payload: ProfileCreateRequest) -> GroomProfile:
        if payload.email and await self.repository.get_by_email(payload.email):
            raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
        if payload.mobile_number and await self.repository.get_by_mobile(payload.mobile_number):
            raise HTTPException(status.HTTP_409_CONFLICT, "Mobile number already registered")

        if payload.user_id:
            # Owner account already exists (e.g. created by the User Service
            # before forwarding this profile here) — don't create a second one.
            owner_user_id = str(payload.user_id)
        else:
            if not payload.password:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "password is required when user_id is not provided")
            user_client = UserServiceClient()
            owner_user_id = await user_client.create_profile_owner(
                email=payload.email or "", phone=payload.mobile_number, password=payload.password,
            )

        community = user.community if user.is_scoped else payload.community
        district = user.district if user.is_scoped else payload.district
        place = user.place if user.is_scoped else payload.place

        data = payload.model_dump(exclude={"password", "user_id", "community", "district", "place"})
        profile = GroomProfile(
            **data,
            profile_code=await _generate_profile_code(self.repository, user.office_code),
            status="pending_approval",
            created_by=uuid.UUID(user.id),
            user_id=uuid.UUID(owner_user_id),
            community=community,
            district=district,
            place=place,
        )
        profile = await self.repository.create(profile)
        await ApprovalServiceClient().submit_for_approval(
            profile_id=profile.id, profile_type="groom", community=community, district=district,
        )
        return profile

    async def update(self, user: CurrentUser, profile_id: uuid.UUID, payload: ProfileUpdateRequest) -> GroomProfile:
        profile = await self.get_by_id(user, profile_id)
        if payload.email and payload.email != profile.email and await self.repository.get_by_email(payload.email):
            raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
        if (
            payload.mobile_number
            and payload.mobile_number != profile.mobile_number
            and await self.repository.get_by_mobile(payload.mobile_number)
        ):
            raise HTTPException(status.HTTP_409_CONFLICT, "Mobile number already registered")
        return await self.repository.update(profile, payload, updated_by=uuid.UUID(user.id))

    async def delete(self, user: CurrentUser, profile_id: uuid.UUID) -> None:
        profile = await self.get_by_id(user, profile_id)
        await self.repository.delete(profile)
