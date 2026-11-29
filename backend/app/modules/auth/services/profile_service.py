import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import ConflictException, ForbiddenException, NotFoundException, ValidationException
from app.modules.auth.core.security import hash_password
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.user import User
from app.modules.auth.repositories.discovery_repository import DiscoveryRepository
from app.modules.auth.repositories.profile_repository import ProfileRepository
from app.modules.auth.repositories.user_repository import UserRepository
from app.modules.auth.schemas.interest import DEFAULT_INTEREST_MESSAGE
from app.modules.auth.media.service import MediaService
from app.modules.auth.schemas.profile import ProfileCreateRequest, ProfileUpdateRequest, decode_selfie_data_url
from app.modules.auth.services.interest_client import InterestServiceClient
from app.modules.auth.services.notification_client import notification_client
from app.modules.auth.services.profile_sync_client import ProfileSyncClient
from app.modules.auth.services.rbac_service import RBACService


def list_legacy_selfie_history(profile_id: uuid.UUID) -> list[tuple[str, datetime]]:
    """Selfies captured before the S3 migration still live on local disk
    (uploads/selfies/{profile_id}_<ts>.jpg). They stay visible in the
    history until scripts/migrate_media_to_s3.py has moved them."""
    target_dir = Path(settings.upload_dir) / "selfies"
    if not target_dir.is_dir():
        return []
    matches = sorted(
        target_dir.glob(f"{profile_id}_*.jpg"),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    return [
        (
            f"{settings.public_base_url}/uploads/selfies/{p.name}",
            datetime.fromtimestamp(p.stat().st_mtime, tz=timezone.utc),
        )
        for p in matches
    ]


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
        media_service=None,
    ):
        self.profile_repository = profile_repository
        self.user_repository = user_repository
        self.rbac_service = rbac_service
        self.profile_sync_client = profile_sync_client or ProfileSyncClient()
        # ProfileMediaService (photo/horoscope privacy checks used by browse);
        # optional so existing constructions (tests, seed) keep working.
        self.media_service = media_service

    @property
    def media(self) -> MediaService:
        return MediaService(self.profile_repository.session)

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

        # Selfie capture is mandatory (ProfileCreateRequest.selfie_base64,
        # validated non-empty/well-formed at the schema layer) so a profile
        # can never reach this point without one — this just persists it now
        # that the profile has an id to name the file after.
        # Stored through the same S3 pipeline as every other upload (HD
        # renditions, metadata stripped) — see app/media/service.py.
        asset = await self.media.store_bytes(
            raw=decode_selfie_data_url(payload.selfie_base64),
            profile=profile,
            purpose="selfie",
            uploaded_by=current_user.id,
        )
        profile.selfie_url = asset.ref

        # The Bride/Groom Service's own database is the source of truth for
        # this profile type (including while pending_approval) — this
        # service's `profiles` table is a shared login/audit view, not the
        # record of truth, so every create is mirrored there synchronously.
        # The owning service also mints the real profile_code (office-
        # prefixed, e.g. "CBECMB001"), so the local mirror row adopts it
        # rather than keeping the placeholder generated below.
        profile.profile_code = await self.profile_sync_client.push(profile, access_token)

        return profile

    async def verify_selfie(self, profile_id: uuid.UUID, current_user: User) -> Profile:
        profile = await self.get_by_id(profile_id, current_user)
        if not profile.selfie_url:
            raise ValidationException("This profile has no selfie on file to verify")
        profile.is_selfie_verified = True
        profile.selfie_status = "approved"
        profile.selfie_verified_at = datetime.now(timezone.utc)
        profile.selfie_verified_by = current_user.id
        profile.selfie_rejection_reason = None
        await self.profile_repository.update(profile)
        if profile.user_id:
            await notification_client.send_member_push(
                profile.user_id,
                title="Photo verified",
                body="Your verification photo was approved. Your profile now shows the Verified badge.",
                type="selfie_approved",
                url="/dashboard/my-profile",
            )
        return profile

    async def reject_selfie(self, profile_id: uuid.UUID, current_user: User, reason: str | None = None) -> Profile:
        """Distinct from "never reviewed" (selfie_status stays
        "pending_review" until an admin acts) — a rejection is a recorded
        decision, not just the absence of approval."""
        profile = await self.get_by_id(profile_id, current_user)
        if not profile.selfie_url:
            raise ValidationException("This profile has no selfie on file to reject")
        profile.is_selfie_verified = False
        profile.selfie_status = "rejected"
        profile.selfie_verified_at = datetime.now(timezone.utc)
        profile.selfie_verified_by = current_user.id
        profile.selfie_rejection_reason = (reason or "").strip() or None
        await self.profile_repository.update(profile)
        if profile.user_id:
            await notification_client.send_member_push(
                profile.user_id,
                title="Please retake your photo",
                body=profile.selfie_rejection_reason or "Your verification photo could not be approved. Please capture a new one.",
                type="selfie_rejected",
                url="/dashboard/my-profile",
            )
        return profile

    async def browse(self, profile_id: uuid.UUID, current_user: User, access_token: str) -> tuple[Profile, bool]:
        """Returns (profile, unlocked) — unlocked is True only once the
        viewer's own profile has a mutually-accepted interest with the
        target. The router decides which response schema to serialize based
        on that flag (see ProfileBrowseResponse vs ProfileResponse)."""
        viewer_profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not viewer_profile:
            raise ForbiddenException("Only a bride/groom member profile can browse other profiles")
        target = await self.profile_repository.get_by_id(profile_id)
        if not target:
            raise NotFoundException("Profile not found")
        if target.id == viewer_profile.id:
            return target, True
        interest_status = await InterestServiceClient(access_token).status_between(viewer_profile.id, target.id)
        return target, interest_status == "accepted"

    async def browse_search(self, current_user: User, search: str) -> list[Profile]:
        """Backs GET /profiles/browse — lets a member (profiles:browse, not
        the staff-only profiles:read) find other approved members by name to
        start a chat with, without exposing the full staff list/search
        endpoint or any profile still pending moderation."""
        viewer_profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not viewer_profile:
            raise ForbiddenException("Only a bride/groom member profile can browse other profiles")
        return await DiscoveryRepository(self.profile_repository.session).search_by_name(viewer_profile, search, limit=20)

    async def browse_by_user_ids(self, current_user: User, user_ids: list[uuid.UUID]) -> list[Profile]:
        """Reverse lookup: chat-service only knows auth-service user_ids (it
        has no name of its own — see services/chat-service), so the chat UI
        resolves a conversation counterpart's display name through here.
        Same profiles:browse gate as browse_search, no interest-unlock
        needed — being in a conversation with someone already implies
        mutual visibility of their name."""
        viewer_profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not viewer_profile:
            raise ForbiddenException("Only a bride/groom member profile can browse other profiles")
        if not user_ids:
            return []
        return await self.profile_repository.list_by_user_ids(user_ids[:50])

    async def send_interest(
        self, profile_id: uuid.UUID, current_user: User, access_token: str, *, message: str | None = None
    ) -> dict:
        """Only to an approved, opposite-type profile the sender could find in
        search (DiscoveryRepository.is_candidate) — never yourself. An empty
        message is replaced by DEFAULT_INTEREST_MESSAGE. The receiver is
        notified best-effort: a notifications outage never fails the send."""
        viewer_profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not viewer_profile:
            raise ForbiddenException("Only a bride/groom member profile can send interest")
        target = await self.profile_repository.get_by_id(profile_id)
        if not target:
            raise NotFoundException("Profile not found")
        if target.id == viewer_profile.id:
            raise ValidationException("You cannot send an interest to your own profile")
        if target.profile_type == viewer_profile.profile_type:
            opposite = "groom" if viewer_profile.profile_type == "bride" else "bride"
            raise ValidationException(f"You can only send interests to {opposite} profiles")
        if target.status != "approved" or not DiscoveryRepository.is_candidate(viewer_profile, target):
            raise NotFoundException("This profile is not available")
        if not target.user_id:
            raise ValidationException("This profile has no login account to receive interest")
        entry = await InterestServiceClient(access_token).send(
            sender_profile_id=viewer_profile.id, sender_user_id=current_user.id,
            receiver_profile_id=target.id, receiver_user_id=target.user_id,
            message=message or DEFAULT_INTEREST_MESSAGE,
        )
        await notification_client.send_member_push(
            target.user_id,
            title="New interest received",
            body=f"{viewer_profile.name} sent you an interest",
            type="interest_received",
            url="/dashboard/interests?tab=received",
            sender_id=current_user.id,
            sender_name=viewer_profile.name,
        )
        return entry

    async def respond_to_interest(self, interest_id: uuid.UUID, current_user: User, access_token: str, *, accept: bool) -> dict:
        entry = await InterestServiceClient(access_token).respond(interest_id, accept=accept)
        responder = await self.profile_repository.get_by_user_id(current_user.id)
        name = responder.name if responder else "A member"
        await notification_client.send_member_push(
            uuid.UUID(entry["sender_user_id"]),
            title="Interest accepted" if accept else "Interest declined",
            body=f"{name} accepted your interest" if accept else f"{name} declined your interest",
            type="interest_accepted" if accept else "interest_declined",
            url="/dashboard/interests?tab=accepted" if accept else "/dashboard/interests?tab=declined",
            sender_id=current_user.id,
            sender_name=name,
        )
        return entry

    async def withdraw_interest(self, interest_id: uuid.UUID, current_user: User, access_token: str) -> dict:
        return await InterestServiceClient(access_token).withdraw(interest_id)

    async def _get_own_profile(self, current_user: User) -> Profile:
        profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not profile:
            raise NotFoundException("No profile is linked to this account")
        return profile

    async def get_my_profile(self, current_user: User) -> Profile:
        profile = await self._get_own_profile(current_user)
        # Every app load (Providers.restoreSession) and sign-in hits this, so
        # it doubles as the "last seen" heartbeat behind recently-active
        # ordering. Throttled to once a minute to avoid a write per request.
        now = datetime.now(timezone.utc)
        if profile.last_active_at is None or (now - profile.last_active_at).total_seconds() > 60:
            profile.last_active_at = now
            await self.profile_repository.update(profile)
        return profile

    async def update_my_profile(self, current_user: User, payload: ProfileUpdateRequest) -> Profile:
        profile = await self._get_own_profile(current_user)
        # "status" is moderation state (pending_approval/approved/rejected),
        # only an admin decides that (see update() below) — never honored
        # from a self-service edit even though ProfileUpdateRequest allows it
        # as a field, so the same schema can be reused for both endpoints.
        for field, value in payload.model_dump(exclude_unset=True, exclude={"status"}).items():
            setattr(profile, field, value)
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        return profile

    async def update_my_photo(self, current_user: User, image_base64: str) -> Profile:
        profile = await self._get_own_profile(current_user)
        asset = await self.media.store_bytes(
            raw=decode_selfie_data_url(image_base64), profile=profile, purpose="profile_picture", uploaded_by=current_user.id
        )
        return await self.apply_profile_picture(profile, asset.ref, current_user)

    async def apply_profile_picture(self, profile: Profile, ref: str | None, current_user: User) -> Profile:
        previous = profile.profile_picture_url
        profile.profile_picture_url = ref
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        if previous and previous != ref and not await self._ref_in_gallery(profile, previous):
            await self.media.delete_ref(previous)
        return profile

    async def _ref_in_gallery(self, profile: Profile, ref: str) -> bool:
        from sqlalchemy import select

        from app.modules.auth.models.profile_media import ProfilePhoto

        result = await self.profile_repository.session.execute(
            select(ProfilePhoto.id).where(ProfilePhoto.profile_id == profile.id, ProfilePhoto.url == ref)
        )
        return result.first() is not None

    async def update_my_selfie(self, current_user: User, image_base64: str) -> Profile:
        """Recapture — resets verification, since the previously-approved
        selfie no longer matches what's on file (see verify_selfie)."""
        profile = await self._get_own_profile(current_user)
        asset = await self.media.store_bytes(
            raw=decode_selfie_data_url(image_base64), profile=profile, purpose="selfie", uploaded_by=current_user.id
        )
        return await self.apply_selfie(profile, asset.ref, current_user)

    async def apply_selfie(self, profile: Profile, ref: str | None, current_user: User) -> Profile:
        """Points the profile at a new verification photo and resets its
        review state. Past captures are kept (selfie history)."""
        profile.selfie_url = ref
        profile.is_selfie_verified = False
        profile.selfie_status = "pending_review"
        profile.selfie_verified_at = None
        profile.selfie_verified_by = None
        profile.selfie_rejection_reason = None
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        return profile

    async def remove_my_selfie(self, current_user: User) -> Profile:
        """Clears the current selfie (back to "Not Submitted") without
        deleting any stored capture — past captures stay in storage and
        still show up in get_my_selfie_history, only the profile's
        *current* pointer and its verification state are cleared."""
        profile = await self._get_own_profile(current_user)
        profile.selfie_url = None
        profile.is_selfie_verified = False
        profile.selfie_status = "pending_review"
        profile.selfie_verified_at = None
        profile.selfie_verified_by = None
        profile.selfie_rejection_reason = None
        profile.updated_by = current_user.id
        await self.profile_repository.update(profile)
        return profile

    async def get_my_selfie_history(self, current_user: User) -> list[tuple[str, datetime]]:
        profile = await self._get_own_profile(current_user)
        stored = [
            (a.ref, a.created_at if a.created_at.tzinfo else a.created_at.replace(tzinfo=timezone.utc))
            for a in await self.media.list_ready(profile.id, "selfie")
            if a.ref
        ]
        history = stored + list_legacy_selfie_history(profile.id)
        return sorted(history, key=lambda item: item[1], reverse=True)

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
        selfie_status: str | None = None,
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
            selfie_status=selfie_status,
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
