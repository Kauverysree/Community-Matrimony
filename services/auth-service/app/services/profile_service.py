import uuid
from datetime import datetime, timezone

from app.core.exceptions import ConflictException, ForbiddenException, NotFoundException, ValidationException
from app.core.security import hash_password
from app.models.profile import Profile
from app.models.user import User
from app.repositories.profile_repository import ProfileRepository
from app.repositories.user_repository import UserRepository
from app.schemas.profile import ProfileCreateRequest, ProfileUpdateRequest
from app.services.profile_sync_client import ProfileSyncClient
from app.services.rbac_service import RBACService


def _generate_profile_code(profile_type: str) -> str:
    prefix = "CMB" if profile_type == "bride" else "CMG"
    # Time-based suffix: unique enough for this service's write volume without
    # a dedicated sequence table, and human-scannable (mirrors the CMB/CMG +
    # 5-digit format the frontend wizard already displays before submission).
    suffix = str(int(datetime.now(timezone.utc).timestamp() * 1000))[-8:]
    return f"{prefix}{suffix}"


class ProfileService:
    def __init__(
        self,
        profile_repository: ProfileRepository,
        user_repository: UserRepository,
        rbac_service: RBACService,
        profile_sync_client: ProfileSyncClient | None = None,
    ):
        self.profile_repository = profile_repository
        self.user_repository = user_repository
        self.rbac_service = rbac_service
        self.profile_sync_client = profile_sync_client or ProfileSyncClient()

    def _is_scoped(self, current_user: User) -> bool:
        return current_user.community is not None

    def _assert_in_scope(self, current_user: User, profile: Profile) -> None:
        """Object-level scope check — used on every read/write of a specific
        profile, not just the list endpoint's filter, so a scoped admin can't
        reach another community's profile by guessing/changing an id in the
        URL (see requirement: object-level access control)."""
        if not self._is_scoped(current_user):
            return
        if profile.community != current_user.community or profile.district != current_user.district:
            raise ForbiddenException("This profile is outside your assigned community/location scope")

    async def create(self, payload: ProfileCreateRequest, current_user: User, access_token: str) -> Profile:
        # A scoped admin's own (community, district, place) always wins over
        # whatever the request body claims — this is what stops a community
        # admin from authoring an out-of-scope profile by simply filling in a
        # different community/district in the form.
        if self._is_scoped(current_user):
            community, district, place = current_user.community, current_user.district, current_user.place
        else:
            community, district, place = payload.community, payload.district, payload.place

        # Every profile gets its own login account (role "user") so the
        # bride/groom it represents can sign in and manage it themselves —
        # distinct from current_user, the admin authoring the profile.
        # Requires an email since User.email is NOT NULL; the wizard already
        # marks Email required on its Contact step (see ProfileWizard.tsx),
        # so this only rejects a caller bypassing that (e.g. a raw API call).
        if not payload.email:
            raise ValidationException("Email is required to create the profile's login account")
        if await self.user_repository.get_by_email(payload.email):
            raise ConflictException("An account with this email already exists")
        if payload.mobile_number and await self.user_repository.get_by_phone(payload.mobile_number):
            raise ConflictException("An account with this phone number already exists")

        owner_user = User(
            email=payload.email,
            phone=payload.mobile_number,
            hashed_password=hash_password(payload.password),
        )
        owner_user = await self.user_repository.create(owner_user)
        default_role = await self.rbac_service.ensure_default_role()
        await self.rbac_service.assign_role_to_user(owner_user.id, default_role.name)

        profile = Profile(
            profile_code=_generate_profile_code(payload.profile_type),
            profile_type=payload.profile_type,
            created_by=current_user.id,
            user_id=owner_user.id,
            community=community,
            district=district,
            place=place,
            name=payload.name,
            date_of_birth=payload.date_of_birth,
            height=payload.height,
            weight=payload.weight,
            marital_status=payload.marital_status,
            mother_tongue=payload.mother_tongue,
            religion=payload.religion,
            caste=payload.caste,
            sub_caste=payload.sub_caste,
            gothram=payload.gothram,
            rasi=payload.rasi,
            nakshatra=payload.nakshatra,
            mobile_number=payload.mobile_number,
            alternate_mobile=payload.alternate_mobile,
            email=payload.email,
            address=payload.address,
            state=payload.state,
            pincode=payload.pincode,
            highest_qualification=payload.highest_qualification,
            college=payload.college,
            university=payload.university,
            occupation=payload.occupation,
            company=payload.company,
            designation=payload.designation,
            annual_income=payload.annual_income,
            work_location=payload.work_location,
            father_name=payload.father_name,
            mother_name=payload.mother_name,
            father_occupation=payload.father_occupation,
            mother_occupation=payload.mother_occupation,
            brothers_count=payload.brothers_count,
            sisters_count=payload.sisters_count,
            family_type=payload.family_type,
            family_status=payload.family_status,
            native_place=payload.native_place,
            partner_age_range=payload.partner_age_range,
            partner_height=payload.partner_height,
            partner_education=payload.partner_education,
            partner_occupation=payload.partner_occupation,
            partner_community=payload.partner_community,
            partner_religion=payload.partner_religion,
            partner_marital_status=payload.partner_marital_status,
            partner_country=payload.partner_country,
            partner_state=payload.partner_state,
        )
        profile = await self.profile_repository.create(profile)

        # The Bride/Groom Service's own database is the source of truth for
        # this profile type (including while pending_approval) — this
        # service's `profiles` table is a shared login/audit view, not the
        # record of truth, so every create is mirrored there synchronously.
        # The owning service also mints the real profile_code (office-
        # prefixed, e.g. "CBECMB001"), so the local mirror row adopts it
        # rather than keeping the placeholder generated below.
        profile.profile_code = await self.profile_sync_client.push(profile, access_token)

        return profile

    async def get_by_id(self, profile_id: uuid.UUID, current_user: User) -> Profile:
        profile = await self.profile_repository.get_by_id(profile_id)
        if not profile:
            raise NotFoundException("Profile not found")
        self._assert_in_scope(current_user, profile)
        return profile

    async def list_profiles(
        self,
        current_user: User,
        *,
        profile_type: str | None = None,
        community: str | None = None,
        district: str | None = None,
        place: str | None = None,
        status: str | None = None,
        search: str | None = None,
    ) -> list[Profile]:
        scope_community = current_user.community if self._is_scoped(current_user) else None
        scope_district = current_user.district if self._is_scoped(current_user) else None
        return await self.profile_repository.list_filtered(
            profile_type=profile_type,
            community=community,
            district=district,
            place=place,
            status=status,
            search=search,
            scope_community=scope_community,
            scope_district=scope_district,
        )

    async def update(self, profile_id: uuid.UUID, payload: ProfileUpdateRequest, current_user: User) -> Profile:
        profile = await self.get_by_id(profile_id, current_user)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(profile, field, value)
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        return profile

    async def delete(self, profile_id: uuid.UUID, current_user: User) -> None:
        profile = await self.get_by_id(profile_id, current_user)
        await self.profile_repository.delete(profile)

    async def stats(self, current_user: User) -> dict[str, int]:
        profiles = await self.list_profiles(current_user)
        return {
            "total": len(profiles),
            "bride": sum(1 for p in profiles if p.profile_type == "bride"),
            "groom": sum(1 for p in profiles if p.profile_type == "groom"),
        }
