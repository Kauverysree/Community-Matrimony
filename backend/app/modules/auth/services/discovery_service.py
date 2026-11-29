"""Member dashboard discovery (Module 03): opposite-type recommendations,
new matches, recently joined, mutual matches, visitors and the stat-card
numbers. Bride sees grooms, groom sees brides — decided by the viewer's
Profile.profile_type and partner_* preferences in SQL
(DiscoveryRepository), never by the frontend.

Compatibility is a transparent heuristic over the viewer's stated
preferences (documented in `compatibility_score`), not a prediction."""

import uuid
from datetime import date, datetime, timedelta, timezone

from app.modules.auth.core.exceptions import ForbiddenException, NotFoundException
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.user import User
from app.modules.auth.repositories.discovery_repository import DiscoveryRepository, SearchFilters, parse_age_range
from app.modules.auth.repositories.profile_media_repository import ProfileMediaRepository
from app.modules.auth.repositories.profile_repository import ProfileRepository
from app.modules.auth.schemas.profile import compute_completion_percent
from app.modules.auth.services.interest_client import InterestServiceClient

ONLINE_WINDOW = timedelta(minutes=5)
NEW_MATCH_WINDOW = timedelta(days=7)
RECENTLY_JOINED_WINDOW = timedelta(days=14)
VISITOR_STAT_WINDOW = timedelta(days=7)
# "Relevance" search ranks by compatibility_score (Python), so it scores at
# most this many filtered matches; the other sorts paginate in SQL.
SEARCH_RELEVANCE_CAP = 1000


def age_on(today: date, born: date | None) -> int | None:
    if born is None:
        return None
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def _contains(haystack: str | None, needle: str | None) -> bool:
    return bool(haystack and needle and needle.strip().lower() in haystack.lower())


def _same(a: str | None, b: str | None) -> bool:
    return bool(a and b and a.strip().lower() == b.strip().lower())


def match_checks(viewer: Profile, candidate: Profile, *, today: date) -> list[tuple[int, str | None]]:
    """The checks the candidate passes against the viewer's stated partner
    preferences (and a few symmetric signals), as (points, highlight) pairs.

    One list feeds both the score (`compatibility_score`) and the "what you
    have in common" strip on the member profile page (`match_highlights`), so
    the two can never disagree. A highlight of None scores points but is not
    something to show as shared ground. Only fields that are already public on
    a match card are quoted in highlights. Weights:
      age within partner_age_range ......... +12
      religion matches partner_religion ..... +10
      community/caste matches ............... +10
      marital status matches ................ +8
      state matches partner_state ........... +6
      education contains partner_education .. +6
      occupation contains partner_occupation  +6
      same mother tongue .................... +5
      same rasi / nakshatra ................. +3 each
      candidate has an approved photo ....... +2
      candidate selfie-verified ............. +2
    """
    passed: list[tuple[int, str | None]] = []
    low, high = parse_age_range(viewer.partner_age_range)
    candidate_age = age_on(today, candidate.date_of_birth)
    if candidate_age is not None and (low is not None or high is not None):
        if (low is None or candidate_age >= low) and (high is None or candidate_age <= high):
            passed.append((12, f"Age {candidate_age} is in your preferred range"))
    if _same(candidate.religion, viewer.partner_religion) or (not viewer.partner_religion and _same(candidate.religion, viewer.religion)):
        passed.append((10, f"Religion: {candidate.religion}"))
    if _contains(candidate.community, viewer.partner_community) or _contains(candidate.caste, viewer.partner_community) or (
        not viewer.partner_community and (_same(candidate.community, viewer.community) or _same(candidate.caste, viewer.caste))
    ):
        passed.append((10, f"Community: {candidate.community or candidate.caste}"))
    if _same(candidate.marital_status, viewer.partner_marital_status):
        passed.append((8, f"Marital status: {candidate.marital_status}"))
    if _same(candidate.state, viewer.partner_state) or (not viewer.partner_state and _same(candidate.state, viewer.state)):
        passed.append((6, f"Lives in {candidate.state}"))
    if _contains(candidate.highest_qualification, viewer.partner_education):
        passed.append((6, f"Education: {candidate.highest_qualification}"))
    if _contains(candidate.occupation, viewer.partner_occupation):
        passed.append((6, f"Occupation: {candidate.occupation}"))
    if _same(candidate.mother_tongue, viewer.mother_tongue):
        passed.append((5, f"Mother tongue: {candidate.mother_tongue}"))
    if _same(candidate.rasi, viewer.rasi):
        passed.append((3, f"Same rasi: {candidate.rasi}"))
    if _same(candidate.nakshatra, viewer.nakshatra):
        passed.append((3, f"Same nakshatra: {candidate.nakshatra}"))
    if candidate.profile_picture_url:
        passed.append((2, None))
    if candidate.is_selfie_verified:
        passed.append((2, None))
    return passed


def compatibility_score(viewer: Profile, candidate: Profile, *, today: date) -> int:
    """0-99. Starts at 40 for any approved opposite-type profile, then adds
    the points of every check in `match_checks` the candidate passes."""
    return min(40 + sum(points for points, _ in match_checks(viewer, candidate, today=today)), 99)


def match_highlights(viewer: Profile, candidate: Profile, *, today: date) -> list[str]:
    """What the viewer and the candidate have in common, strongest first."""
    passed = [(points, text) for points, text in match_checks(viewer, candidate, today=today) if text]
    return [text for _, text in sorted(passed, key=lambda pair: -pair[0])]


def added_on_label(created_at: datetime, *, now: datetime) -> str:
    delta = now - created_at
    if delta < timedelta(days=1):
        return "Today"
    if delta < timedelta(days=2):
        return "Yesterday"
    if delta < timedelta(days=7):
        return "This Week"
    return "Earlier"


class DiscoveryService:
    def __init__(
        self,
        discovery_repository: DiscoveryRepository,
        profile_repository: ProfileRepository,
        media_repository: ProfileMediaRepository,
    ):
        self.discovery_repository = discovery_repository
        self.profile_repository = profile_repository
        self.media_repository = media_repository

    async def _viewer(self, current_user: User) -> Profile:
        profile = await self.profile_repository.get_by_user_id(current_user.id)
        if not profile:
            raise ForbiddenException("Only a bride/groom member profile can browse matches")
        return profile

    # --- serialization -------------------------------------------------------------

    def _location(self, p: Profile) -> str | None:
        parts = [part for part in (p.place, p.district, p.state) if part]
        return ", ".join(parts[:2]) if parts else None

    def to_match_item(
        self, viewer: Profile, candidate: Profile, *, now: datetime, unlocked: bool = False, extra: dict | None = None
    ) -> dict:
        today = now.date()
        photo_visible = candidate.show_photos_to == "everyone" or unlocked
        return {
            "id": candidate.id,
            "profile_code": candidate.profile_code,
            "profile_type": candidate.profile_type,
            "name": candidate.name,
            "age": age_on(today, candidate.date_of_birth),
            "height": candidate.height,
            "highest_qualification": candidate.highest_qualification,
            "occupation": candidate.occupation,
            "annual_income": candidate.annual_income,
            "location": self._location(candidate),
            "district": candidate.district,
            "state": candidate.state,
            "religion": candidate.religion,
            "community": candidate.community,
            "caste": candidate.caste,
            "mother_tongue": candidate.mother_tongue,
            "marital_status": candidate.marital_status,
            "rasi": candidate.rasi,
            "nakshatra": candidate.nakshatra,
            "compatibility": compatibility_score(viewer, candidate, today=today),
            "is_selfie_verified": candidate.is_selfie_verified,
            "photo_url": candidate.profile_picture_url if photo_visible else None,
            "photo_locked": bool(candidate.profile_picture_url) and not photo_visible,
            "is_online": bool(candidate.last_active_at) and (now - candidate.last_active_at) <= ONLINE_WINDOW,
            "last_active_at": candidate.last_active_at,
            "created_at": candidate.created_at,
            "added_on": added_on_label(candidate.created_at, now=now),
            **(extra or {}),
        }

    # --- sections --------------------------------------------------------------------

    async def recommendations(self, current_user: User, *, limit: int) -> dict:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        candidates = await self.discovery_repository.list_recommendations(viewer, limit=limit * 3)
        preference_filtered = True
        if not candidates:
            # Nothing satisfies the stated preferences (or none are set yet):
            # fall back to every approved opposite-type profile so the
            # dashboard still has people to show, and say so.
            preference_filtered = False
            candidates = await self.discovery_repository.list_recently_joined(
                viewer, since=datetime(1970, 1, 1, tzinfo=timezone.utc), limit=limit * 3
            )
        items = [self.to_match_item(viewer, c, now=now) for c in candidates]
        items.sort(key=lambda item: (-item["compatibility"], -(item["last_active_at"] or now.replace(year=1970)).timestamp()))
        return {"preference_filtered": preference_filtered, "items": items[:limit]}

    async def new_matches(self, current_user: User, *, window: str, limit: int) -> list[dict]:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        if window == "today":
            since, until = start_of_today, None
        elif window == "yesterday":
            since, until = start_of_today - timedelta(days=1), start_of_today
        else:  # week
            since, until = now - NEW_MATCH_WINDOW, None
        candidates = await self.discovery_repository.list_new_since(viewer, since=since, until=until, limit=limit)
        return [self.to_match_item(viewer, c, now=now) for c in candidates]

    async def recently_joined(self, current_user: User, *, limit: int) -> list[dict]:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        candidates = await self.discovery_repository.list_recently_joined(viewer, since=now - RECENTLY_JOINED_WINDOW, limit=limit)
        return [self.to_match_item(viewer, c, now=now) for c in candidates]

    async def mutual_matches(self, current_user: User, access_token: str, *, limit: int) -> list[dict]:
        """Profiles with an accepted interest in either direction."""
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        interests = await InterestServiceClient(access_token).list_for_profile(viewer.id)
        accepted = [i for i in interests if i.get("status") == "accepted"]
        other_ids: dict[uuid.UUID, dict] = {}
        for entry in accepted:
            sender, receiver = uuid.UUID(entry["sender_profile_id"]), uuid.UUID(entry["receiver_profile_id"])
            other_ids[receiver if sender == viewer.id else sender] = entry
        profiles = await self.discovery_repository.list_by_ids(list(other_ids)[:limit])
        return [
            self.to_match_item(
                viewer, p, now=now, unlocked=True,
                extra={"interest_id": other_ids[p.id]["id"], "matched_at": other_ids[p.id].get("responded_at")},
            )
            for p in profiles
            if p.status == "approved"
        ]

    async def visitors(self, current_user: User, *, limit: int) -> list[dict]:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        rows = await self.discovery_repository.list_visitors(viewer.id, limit=limit)
        return [
            self.to_match_item(viewer, p, now=now, extra={"viewed_at": view.viewed_at, "view_count": view.view_count})
            for view, p in rows
        ]

    async def viewed_by_me(self, current_user: User, *, limit: int) -> list[dict]:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        rows = await self.discovery_repository.list_viewed_by_me(viewer.id, limit=limit)
        return [
            self.to_match_item(viewer, p, now=now, extra={"viewed_at": view.viewed_at, "view_count": view.view_count})
            for view, p in rows
        ]

    async def record_view(self, viewer: Profile, target: Profile) -> None:
        if viewer.id == target.id:
            return
        await self.discovery_repository.record_view(viewer.id, target.id)

    async def dashboard_stats(self, current_user: User, access_token: str) -> dict:
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        interests = await InterestServiceClient(access_token).list_for_profile(viewer.id)
        received_pending = sum(
            1 for i in interests if i.get("status") == "pending" and uuid.UUID(i["receiver_profile_id"]) == viewer.id
        )
        sent_pending = sum(
            1 for i in interests if i.get("status") == "pending" and uuid.UUID(i["sender_profile_id"]) == viewer.id
        )
        mutual = sum(1 for i in interests if i.get("status") == "accepted")
        return {
            "new_matches": await self.discovery_repository.count_new_since(viewer, since=now - NEW_MATCH_WINDOW),
            "interests_received": received_pending,
            "interests_sent": sent_pending,
            "mutual_matches": mutual,
            "profile_visitors_week": await self.discovery_repository.count_visitors_since(viewer.id, since=now - VISITOR_STAT_WINDOW),
            "photo_requests_pending": await self.media_repository.count_pending_received(viewer.id, "photo"),
            "profile_completion": compute_completion_percent(viewer),
        }

    # --- member search (Module 04) ---------------------------------------------------

    @staticmethod
    def _interest_fields(viewer: Profile, entry: dict | None) -> dict:
        if not entry:
            return {"interest_status": "none", "interest_id": None, "interest_direction": None}
        return {
            "interest_status": entry["status"],
            "interest_id": entry["id"],
            "interest_direction": "sent" if uuid.UUID(entry["sender_profile_id"]) == viewer.id else "received",
        }

    async def _interests_by_other_profile(self, viewer: Profile, access_token: str) -> dict[uuid.UUID, dict]:
        """Every interest the viewer is part of, keyed by the other profile —
        one approval-service call however many cards are on the page."""
        index: dict[uuid.UUID, dict] = {}
        for entry in await InterestServiceClient(access_token).list_for_profile(viewer.id):
            sender, receiver = uuid.UUID(entry["sender_profile_id"]), uuid.UUID(entry["receiver_profile_id"])
            index[receiver if sender == viewer.id else sender] = entry
        return index

    async def search(
        self, current_user: User, access_token: str, filters: SearchFilters, *, sort: str, page: int, page_size: int
    ) -> dict:
        """Opposite type, approved, not the viewer — always, from the viewer's
        own profile (base_candidates); the client only narrows it further."""
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        profiles, total = await self.discovery_repository.search(
            viewer, filters, sort=sort, page=page, page_size=page_size, relevance_cap=SEARCH_RELEVANCE_CAP
        )
        if sort == "relevance":
            scored = sorted(
                profiles,
                key=lambda p: (-compatibility_score(viewer, p, today=now.date()), -(p.last_active_at or p.created_at).timestamp()),
            )
            profiles = scored[(page - 1) * page_size : page * page_size]
        interests = await self._interests_by_other_profile(viewer, access_token) if profiles else {}
        items = []
        for p in profiles:
            entry = interests.get(p.id)
            accepted = bool(entry) and entry["status"] == "accepted"
            extra = self._interest_fields(viewer, entry)
            if accepted:
                extra["user_id"] = p.user_id
            items.append(self.to_match_item(viewer, p, now=now, unlocked=accepted, extra=extra))
        return {"items": items, "total": total, "page": page, "page_size": page_size}

    async def search_options(self, current_user: User) -> dict:
        viewer = await self._viewer(current_user)
        today = date.today()
        raw = await self.discovery_repository.search_options(viewer)
        return {
            **{key: raw[key] for key in raw if key not in ("dob_min", "dob_max", "height_min", "height_max", "total")},
            # The oldest profile has the smallest date of birth.
            "age": {"min": age_on(today, raw["dob_max"]), "max": age_on(today, raw["dob_min"])},
            "height_cm": {"min": raw["height_min"], "max": raw["height_max"]},
            "total_profiles": raw["total"],
        }

    async def list_my_interests(self, current_user: User, access_token: str, *, direction: str | None = None) -> list[dict]:
        """GET /interests/mine — each interest with the other member's card,
        resolved in one profiles query."""
        viewer = await self._viewer(current_user)
        now = datetime.now(timezone.utc)
        entries = await InterestServiceClient(access_token).list_for_profile(viewer.id, direction=direction)
        other_ids = {
            uuid.UUID(e["receiver_profile_id"] if uuid.UUID(e["sender_profile_id"]) == viewer.id else e["sender_profile_id"])
            for e in entries
        }
        profiles = {p.id: p for p in await self.discovery_repository.list_by_ids(list(other_ids))}
        items = []
        for entry in entries:
            sent = uuid.UUID(entry["sender_profile_id"]) == viewer.id
            other = profiles.get(uuid.UUID(entry["receiver_profile_id"] if sent else entry["sender_profile_id"]))
            accepted = entry["status"] == "accepted"
            card = None
            if other and other.status == "approved":
                card = self.to_match_item(
                    viewer, other, now=now, unlocked=accepted,
                    extra={**self._interest_fields(viewer, entry), "user_id": other.user_id if accepted else None},
                )
            items.append({**entry, "direction": "sent" if sent else "received", "other": card})
        return items

    # --- profile detail (Module 05) --------------------------------------------------

    async def browse_detail(self, current_user: User, target_id: uuid.UUID, access_token: str) -> dict:
        """Member-to-member profile page. Public card fields are always
        returned; contact + family details unlock only once an interest is
        accepted in either direction; photos and horoscope follow the target's
        own privacy switches (plus approved access requests). Records the
        visit for the target's "Visitors" timeline."""
        viewer = await self._viewer(current_user)
        target = await self.profile_repository.get_by_id(target_id)
        if not target or (target.status != "approved" and target.id != viewer.id):
            raise NotFoundException("Profile not found")
        now = datetime.now(timezone.utc)
        is_self = target.id == viewer.id

        interest = {"status": "none", "id": None, "direction": None, "message": None}
        if not is_self:
            entry = (await self._interests_by_other_profile(viewer, access_token)).get(target.id)
            if entry:
                interest = {
                    "status": entry.get("status", "none"),
                    "id": entry.get("id"),
                    "direction": "sent" if uuid.UUID(entry["sender_profile_id"]) == viewer.id else "received",
                    "message": entry.get("message"),
                }
        accepted = is_self or interest["status"] == "accepted"

        photo_ok = is_self or target.show_photos_to == "everyone" or accepted or (
            await self.media_repository.has_approved_access(viewer.id, target.id, "photo")
        )
        horoscope_ok = is_self or not target.horoscope_requires_approval or accepted or (
            await self.media_repository.has_approved_access(viewer.id, target.id, "horoscope")
        )
        photo_request = None if is_self else await self.media_repository.find_request(viewer.id, target.id, "photo")
        horoscope_request = None if is_self else await self.media_repository.find_request(viewer.id, target.id, "horoscope")

        item = self.to_match_item(viewer, target, now=now, unlocked=photo_ok)
        photos = [p.url for p in await self.media_repository.list_photos(target.id, status="approved")] if photo_ok else []
        if not is_self:
            await self.record_view(viewer, target)

        def private(value):
            return value if accepted else None

        def horoscope(value):
            return value if horoscope_ok else None

        return {
            **item,
            "is_self": is_self,
            # Shared ground between the two members; empty on your own profile.
            "match_highlights": [] if is_self else match_highlights(viewer, target, today=now.date()),
            "locked": not accepted,
            "photo_visible": photo_ok,
            "horoscope_visible": horoscope_ok,
            "photos": photos,
            "user_id": target.user_id if accepted else None,
            "about_me": target.about_me,
            "hobbies": target.hobbies,
            "weight": target.weight,
            "sub_caste": target.sub_caste,
            "gothram": target.gothram,
            "college": target.college,
            "university": target.university,
            "company": target.company,
            "designation": target.designation,
            "work_location": target.work_location,
            "family_type": target.family_type,
            "family_status": target.family_status,
            "native_place": target.native_place,
            "brothers_count": target.brothers_count,
            "sisters_count": target.sisters_count,
            "partner_age_range": target.partner_age_range,
            "partner_height": target.partner_height,
            "partner_education": target.partner_education,
            "partner_occupation": target.partner_occupation,
            "partner_community": target.partner_community,
            "partner_religion": target.partner_religion,
            "partner_marital_status": target.partner_marital_status,
            "partner_country": target.partner_country,
            "partner_state": target.partner_state,
            "completion_percent": compute_completion_percent(target),
            # horoscope-gated
            "lagnam": horoscope(target.lagnam),
            "birth_time": horoscope(target.birth_time),
            "birth_place": horoscope(target.birth_place),
            "horoscope_pdf_url": horoscope(target.horoscope_pdf_url),
            "date_of_birth": horoscope(target.date_of_birth),
            # contact + family, only after an accepted interest
            "mobile_number": private(target.mobile_number),
            "alternate_mobile": private(target.alternate_mobile),
            "email": private(target.email),
            "address": private(target.address),
            "pincode": private(target.pincode),
            "father_name": private(target.father_name),
            "mother_name": private(target.mother_name),
            "father_occupation": private(target.father_occupation),
            "mother_occupation": private(target.mother_occupation),
            "interest": interest,
            "photo_access_status": photo_request.status if photo_request else None,
            "horoscope_access_status": horoscope_request.status if horoscope_request else None,
        }
