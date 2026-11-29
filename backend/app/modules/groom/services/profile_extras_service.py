import uuid

from app.modules.groom.core.security import CurrentUser
from app.modules.groom.models.hobby import ProfileHobby, ProfileInterest
from app.modules.groom.models.preference import PartnerPreference
from app.modules.groom.repositories.hobby_repository import HobbyRepository
from app.modules.groom.repositories.preference_repository import PreferenceRepository
from app.modules.groom.schemas.preference import PartnerPreferenceRequest
from app.modules.groom.services.master_data_client import MasterDataServiceClient
from app.modules.groom.services.profile_service import ProfileService


class ProfileExtrasService:
    """Hobbies/interests/partner-preferences for a groom profile — kept
    separate from ProfileService (rather than extending its constructor) so
    existing call sites are untouched; reuses ProfileService.get_by_id for
    the same existence/scope check every other profile action already uses."""

    def __init__(
        self,
        profile_service: ProfileService,
        hobby_repository: HobbyRepository,
        preference_repository: PreferenceRepository,
    ):
        self.profile_service = profile_service
        self.hobbies = hobby_repository
        self.preferences = preference_repository

    async def list_hobbies(self, user: CurrentUser, profile_id: uuid.UUID) -> list[ProfileHobby]:
        await self.profile_service.get_by_id(user, profile_id)
        return await self.hobbies.list_hobbies(profile_id)

    async def set_hobbies(self, user: CurrentUser, profile_id: uuid.UUID, hobby_ids: list[uuid.UUID]) -> list[ProfileHobby]:
        await self.profile_service.get_by_id(user, profile_id)
        resolved = await MasterDataServiceClient().resolve_hobbies(hobby_ids)
        return await self.hobbies.replace_hobbies(profile_id, resolved)

    async def list_interests(self, user: CurrentUser, profile_id: uuid.UUID) -> list[ProfileInterest]:
        await self.profile_service.get_by_id(user, profile_id)
        return await self.hobbies.list_interests(profile_id)

    async def set_interests(
        self, user: CurrentUser, profile_id: uuid.UUID, interest_ids: list[uuid.UUID]
    ) -> list[ProfileInterest]:
        await self.profile_service.get_by_id(user, profile_id)
        resolved = await MasterDataServiceClient().resolve_interests(interest_ids)
        return await self.hobbies.replace_interests(profile_id, resolved)

    async def get_preferences(self, user: CurrentUser, profile_id: uuid.UUID) -> PartnerPreference | None:
        await self.profile_service.get_by_id(user, profile_id)
        return await self.preferences.get(profile_id)

    async def set_preferences(
        self, user: CurrentUser, profile_id: uuid.UUID, payload: PartnerPreferenceRequest
    ) -> PartnerPreference:
        await self.profile_service.get_by_id(user, profile_id)
        return await self.preferences.upsert(profile_id, payload)
