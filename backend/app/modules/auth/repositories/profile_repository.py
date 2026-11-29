import uuid

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.profile import Profile


class ProfileRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, profile: Profile) -> Profile:
        self.session.add(profile)
        await self.session.flush()
        return profile

    async def get_by_id(self, profile_id: uuid.UUID) -> Profile | None:
        result = await self.session.execute(select(Profile).where(Profile.id == profile_id))
        return result.scalar_one_or_none()

    async def get_by_code(self, profile_code: str) -> Profile | None:
        result = await self.session.execute(select(Profile).where(Profile.profile_code == profile_code))
        return result.scalar_one_or_none()

    async def get_by_user_id(self, user_id: uuid.UUID) -> Profile | None:
        result = await self.session.execute(select(Profile).where(Profile.user_id == user_id))
        return result.scalar_one_or_none()

    async def list_by_user_ids(self, user_ids: list[uuid.UUID]) -> list[Profile]:
        result = await self.session.execute(select(Profile).where(Profile.user_id.in_(user_ids)))
        return list(result.scalars().all())

    async def count_by_type(self, profile_type: str) -> int:
        result = await self.session.execute(select(Profile).where(Profile.profile_type == profile_type))
        return len(result.scalars().all())

    async def list_filtered(
        self,
        *,
        profile_type: str | None = None,
        community: str | None = None,
        district: str | None = None,
        place: str | None = None,
        status: str | None = None,
        search: str | None = None,
        selfie_status: str | None = None,
        scope_community: str | None = None,
        scope_district: str | None = None,
    ) -> list[Profile]:
        """scope_community/scope_district (from the caller's own User.community/
        district) restrict results to that admin's scope when set — an
        unscoped admin (both None) sees everything, matching how community-
        admin scoping works for User creation (see AuthService.create_scoped_admin)."""
        query = select(Profile).order_by(Profile.created_at.desc())

        if scope_community is not None:
            query = query.where(Profile.community == scope_community)
        if scope_district is not None:
            query = query.where(Profile.district == scope_district)

        if profile_type:
            query = query.where(Profile.profile_type == profile_type)
        if community:
            query = query.where(Profile.community == community)
        if district:
            query = query.where(Profile.district == district)
        if place:
            query = query.where(Profile.place == place)
        if status:
            query = query.where(Profile.status == status)
        if selfie_status:
            # selfie_url check excludes profiles with no photo at all from
            # every tab (Awaiting/Approved/Rejected) — nothing to review or
            # to have a history of.
            query = query.where(Profile.selfie_url.isnot(None), Profile.selfie_status == selfie_status)
        if search:
            pattern = f"%{search}%"
            query = query.where(
                or_(
                    Profile.name.ilike(pattern),
                    Profile.email.ilike(pattern),
                    Profile.mobile_number.ilike(pattern),
                    Profile.profile_code.ilike(pattern),
                )
            )

        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def update(self, profile: Profile) -> Profile:
        await self.session.flush()
        return profile

    async def delete(self, profile: Profile) -> None:
        await self.session.delete(profile)
        await self.session.flush()
