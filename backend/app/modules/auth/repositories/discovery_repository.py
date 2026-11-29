import uuid
from dataclasses import dataclass
from datetime import date, datetime, timezone

from sqlalchemy import Integer, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.profile import Profile
from app.modules.auth.models.profile_media import ProfileView

# Heights are free text ("5'4\" (163 cm)", "5'9\"", "170 cm"): prefer an
# explicit cm figure, else convert feet'inches. NULL when neither parses, so
# such profiles simply drop out of a height-filtered search.
HEIGHT_CM = func.coalesce(
    cast(func.substring(Profile.height, r"(\d{2,3})\s*cm"), Integer),
    cast(
        func.round(
            cast(func.substring(Profile.height, r"^\s*(\d)\s*'"), Integer) * 30.48
            + func.coalesce(cast(func.substring(Profile.height, r"'\s*(\d{1,2})"), Integer), 0) * 2.54
        ),
        Integer,
    ),
)

# Columns behind each search dropdown (GET /profiles/search/options); two
# columns merge into one list (caste+community, district+place).
OPTION_COLUMNS = {
    "religion": ("religion",),
    "caste": ("caste", "community"),
    "mother_tongue": ("mother_tongue",),
    "marital_status": ("marital_status",),
    "education": ("highest_qualification",),
    "occupation": ("occupation",),
    "state": ("state",),
    "district": ("district", "place"),
    "rasi": ("rasi",),
    "nakshatra": ("nakshatra",),
}


@dataclass
class SearchFilters:
    """Member search criteria (GET /profiles/search). Every field is
    optional; text fields match case-insensitively and exactly, since the UI
    offers the values from search/options (i.e. what's really in the data)."""

    age_min: int | None = None
    age_max: int | None = None
    height_min: int | None = None  # cm
    height_max: int | None = None  # cm
    religion: str | None = None
    caste: str | None = None  # caste or community
    mother_tongue: str | None = None
    marital_status: str | None = None
    education: str | None = None
    occupation: str | None = None
    state: str | None = None
    district: str | None = None  # district or city/place
    rasi: str | None = None
    nakshatra: str | None = None
    profile_code: str | None = None
    keyword: str | None = None  # name / occupation only — never contact details


def _eq(column, value: str):
    return func.lower(func.trim(column)) == value.strip().lower()


class DiscoveryRepository:
    """Opposite-type, preference-filtered profile queries behind the member
    dashboard and search (Modules 03/04). Every query starts from
    `base_candidates`, which encodes the rules that never change: approved
    profiles of the opposite type, never the viewer, and never a profile
    that asked to be hidden from the viewer's own community."""

    def __init__(self, session: AsyncSession):
        self.session = session

    @staticmethod
    def base_candidates(viewer: Profile):
        opposite = "groom" if viewer.profile_type == "bride" else "bride"
        query = select(Profile).where(
            Profile.profile_type == opposite,
            Profile.status == "approved",
            Profile.id != viewer.id,
        )
        if viewer.community:
            query = query.where(
                or_(Profile.hide_from_community.is_(False), Profile.community.is_(None), Profile.community != viewer.community)
            )
        return query

    @staticmethod
    def is_candidate(viewer: Profile, target: Profile) -> bool:
        """base_candidates' rules for one already-loaded profile."""
        opposite = "groom" if viewer.profile_type == "bride" else "bride"
        if target.id == viewer.id or target.profile_type != opposite or target.status != "approved":
            return False
        return not (viewer.community and target.hide_from_community and target.community == viewer.community)

    @staticmethod
    def apply_search_filters(query, filters: SearchFilters, *, today: date):
        if filters.age_min is not None:
            query = query.where(Profile.date_of_birth <= _dob_for_age(today, filters.age_min))
        if filters.age_max is not None:
            query = query.where(Profile.date_of_birth >= _dob_for_age(today, filters.age_max + 1))
        if filters.height_min is not None:
            query = query.where(HEIGHT_CM >= filters.height_min)
        if filters.height_max is not None:
            query = query.where(HEIGHT_CM <= filters.height_max)
        for column, value in (
            (Profile.religion, filters.religion),
            (Profile.mother_tongue, filters.mother_tongue),
            (Profile.marital_status, filters.marital_status),
            (Profile.highest_qualification, filters.education),
            (Profile.occupation, filters.occupation),
            (Profile.state, filters.state),
            (Profile.rasi, filters.rasi),
            (Profile.nakshatra, filters.nakshatra),
            (Profile.profile_code, filters.profile_code),
        ):
            if value and value.strip():
                query = query.where(_eq(column, value))
        if filters.caste and filters.caste.strip():
            query = query.where(or_(_eq(Profile.caste, filters.caste), _eq(Profile.community, filters.caste)))
        if filters.district and filters.district.strip():
            query = query.where(or_(_eq(Profile.district, filters.district), _eq(Profile.place, filters.district)))
        if filters.keyword and filters.keyword.strip():
            pattern = f"%{filters.keyword.strip()}%"
            query = query.where(or_(Profile.name.ilike(pattern), Profile.occupation.ilike(pattern)))
        return query

    async def search(
        self, viewer: Profile, filters: SearchFilters, *, sort: str, page: int, page_size: int, relevance_cap: int
    ) -> tuple[list[Profile], int]:
        """Returns (profiles, total). "newest"/"recently_active" paginate in
        SQL; "relevance" ranks by the Python-side compatibility score, so it
        loads up to `relevance_cap` matches and the service sorts + slices."""
        query = self.apply_search_filters(self.base_candidates(viewer), filters, today=date.today())
        total = int((await self.session.execute(select(func.count()).select_from(query.subquery()))).scalar_one())
        if sort == "relevance":
            query = query.order_by(Profile.created_at.desc(), Profile.id).limit(relevance_cap)
        else:
            if sort == "recently_active":
                query = query.order_by(Profile.last_active_at.desc().nullslast(), Profile.created_at.desc(), Profile.id)
            else:
                query = query.order_by(Profile.created_at.desc(), Profile.id)
            query = query.offset((page - 1) * page_size).limit(page_size)
        return list((await self.session.execute(query)).scalars().all()), total

    async def search_options(self, viewer: Profile) -> dict:
        """Distinct values (case-insensitively de-duplicated) per filter among
        everything the viewer can see, plus the age/height ranges present."""
        candidates = self.base_candidates(viewer).subquery()
        names = [name for cols in OPTION_COLUMNS.values() for name in cols]
        rows = (await self.session.execute(select(*(candidates.c[name] for name in names)))).mappings().all()
        options: dict = {}
        for key, cols in OPTION_COLUMNS.items():
            seen: dict[str, str] = {}
            for row in rows:
                for name in cols:
                    value = (row[name] or "").strip()
                    if value:
                        seen.setdefault(value.lower(), value)
            options[key] = sorted(seen.values(), key=str.lower)
        dob_min, dob_max = (
            await self.session.execute(select(func.min(candidates.c.date_of_birth), func.max(candidates.c.date_of_birth)))
        ).one()
        heights = select(HEIGHT_CM.label("cm")).where(Profile.id.in_(select(candidates.c.id))).subquery()
        height_min, height_max = (await self.session.execute(select(func.min(heights.c.cm), func.max(heights.c.cm)))).one()
        options.update(dob_min=dob_min, dob_max=dob_max, height_min=height_min, height_max=height_max, total=len(rows))
        return options

    async def search_by_name(self, viewer: Profile, term: str, *, limit: int) -> list[Profile]:
        """Chat's "find someone to message": name or profile code among the
        viewer's visible candidates — never email or phone."""
        pattern = f"%{term.strip()}%"
        query = self.base_candidates(viewer).where(or_(Profile.name.ilike(pattern), Profile.profile_code.ilike(pattern)))
        return list((await self.session.execute(query.order_by(Profile.name).limit(limit))).scalars().all())

    @staticmethod
    def apply_preferences(query, viewer: Profile, *, today: date):
        """Hard filters taken from the viewer's own partner_* columns. Each is
        only applied when the viewer actually set it and it isn't "Any"."""
        age_min, age_max = parse_age_range(viewer.partner_age_range)
        if age_min is not None:
            query = query.where(Profile.date_of_birth <= _dob_for_age(today, age_min))
        if age_max is not None:
            query = query.where(Profile.date_of_birth >= _dob_for_age(today, age_max + 1))
        if _is_set(viewer.partner_religion):
            query = query.where(Profile.religion.ilike(viewer.partner_religion.strip()))
        if _is_set(viewer.partner_marital_status):
            query = query.where(Profile.marital_status.ilike(viewer.partner_marital_status.strip()))
        if _is_set(viewer.partner_state):
            query = query.where(Profile.state.ilike(viewer.partner_state.strip()))
        if _is_set(viewer.partner_community):
            pattern = f"%{viewer.partner_community.strip()}%"
            query = query.where(or_(Profile.community.ilike(pattern), Profile.caste.ilike(pattern)))
        return query

    async def list_recommendations(self, viewer: Profile, *, limit: int) -> list[Profile]:
        query = self.apply_preferences(self.base_candidates(viewer), viewer, today=date.today())
        query = query.order_by(Profile.last_active_at.desc().nullslast(), Profile.created_at.desc()).limit(limit)
        return list((await self.session.execute(query)).scalars().all())

    async def list_new_since(self, viewer: Profile, *, since: datetime, until: datetime | None, limit: int) -> list[Profile]:
        query = self.apply_preferences(self.base_candidates(viewer), viewer, today=date.today())
        query = query.where(Profile.created_at >= since)
        if until is not None:
            query = query.where(Profile.created_at < until)
        query = query.order_by(Profile.created_at.desc()).limit(limit)
        return list((await self.session.execute(query)).scalars().all())

    async def count_new_since(self, viewer: Profile, *, since: datetime) -> int:
        query = self.apply_preferences(self.base_candidates(viewer), viewer, today=date.today())
        query = query.where(Profile.created_at >= since)
        count_query = select(func.count()).select_from(query.subquery())
        return int((await self.session.execute(count_query)).scalar_one())

    async def list_recently_joined(self, viewer: Profile, *, since: datetime, limit: int) -> list[Profile]:
        query = self.base_candidates(viewer).where(Profile.created_at >= since)
        query = query.order_by(Profile.created_at.desc()).limit(limit)
        return list((await self.session.execute(query)).scalars().all())

    async def list_by_ids(self, ids: list[uuid.UUID]) -> list[Profile]:
        if not ids:
            return []
        result = await self.session.execute(select(Profile).where(Profile.id.in_(ids)))
        return list(result.scalars().all())

    # --- profile views ---------------------------------------------------------

    async def record_view(self, viewer_profile_id: uuid.UUID, viewed_profile_id: uuid.UUID) -> None:
        now = datetime.now(timezone.utc)
        result = await self.session.execute(
            select(ProfileView).where(
                ProfileView.viewer_profile_id == viewer_profile_id, ProfileView.viewed_profile_id == viewed_profile_id
            )
        )
        view = result.scalar_one_or_none()
        if view:
            view.viewed_at = now
            view.view_count += 1
        else:
            self.session.add(ProfileView(viewer_profile_id=viewer_profile_id, viewed_profile_id=viewed_profile_id, viewed_at=now))
        await self.session.flush()

    async def list_visitors(self, viewed_profile_id: uuid.UUID, *, limit: int) -> list[tuple[ProfileView, Profile]]:
        result = await self.session.execute(
            select(ProfileView, Profile)
            .join(Profile, Profile.id == ProfileView.viewer_profile_id)
            .where(ProfileView.viewed_profile_id == viewed_profile_id, Profile.status == "approved")
            .order_by(ProfileView.viewed_at.desc())
            .limit(limit)
        )
        return [(row[0], row[1]) for row in result.all()]

    async def list_viewed_by_me(self, viewer_profile_id: uuid.UUID, *, limit: int) -> list[tuple[ProfileView, Profile]]:
        result = await self.session.execute(
            select(ProfileView, Profile)
            .join(Profile, Profile.id == ProfileView.viewed_profile_id)
            .where(ProfileView.viewer_profile_id == viewer_profile_id, Profile.status == "approved")
            .order_by(ProfileView.viewed_at.desc())
            .limit(limit)
        )
        return [(row[0], row[1]) for row in result.all()]

    async def count_visitors_since(self, viewed_profile_id: uuid.UUID, *, since: datetime) -> int:
        result = await self.session.execute(
            select(func.count())
            .select_from(ProfileView)
            .where(ProfileView.viewed_profile_id == viewed_profile_id, ProfileView.viewed_at >= since)
        )
        return int(result.scalar_one())


def _is_set(value: str | None) -> bool:
    return bool(value) and value.strip().lower() not in ("", "any", "-", "—", "no preference", "doesn't matter")


def _dob_for_age(today: date, age: int) -> date:
    """The latest date of birth for someone who is at least `age` today."""
    try:
        return today.replace(year=today.year - age)
    except ValueError:  # 29 Feb
        return today.replace(year=today.year - age, day=28)


def parse_age_range(value: str | None) -> tuple[int | None, int | None]:
    """"26 - 32", "26-32", "26 to 32", "25+" → (26, 32) / (25, None)."""
    if not value:
        return None, None
    digits = [int(part) for part in "".join(ch if ch.isdigit() else " " for ch in value).split()]
    if not digits:
        return None, None
    if len(digits) == 1:
        return (digits[0], None) if "+" in value else (digits[0], digits[0])
    low, high = sorted(digits[:2])
    return low, high
