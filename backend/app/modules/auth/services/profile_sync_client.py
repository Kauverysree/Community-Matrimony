import httpx

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import ConflictException
from app.modules.auth.core.logging import get_logger
from app.modules.auth.models.profile import Profile

logger = get_logger(__name__)


class ProfileSyncClient:
    """Forwards a newly created bride/groom profile to its owning
    microservice (Bride Service / Groom Service), whose own database is the
    real source of truth for that profile type — this service's local
    `profiles` table is only a shared login/audit view, not the record of
    truth. Dispatches dynamically on Profile.profile_type."""

    def _base_url(self, profile_type: str) -> str:
        return settings.bride_service_url if profile_type == "bride" else settings.groom_service_url

    async def push(self, profile: Profile, access_token: str) -> str:
        """Forwards the profile and returns the profile_code the owning
        service (bride-service/groom-service) actually assigned — that
        service mints the real, office-prefixed code, so the local mirror
        row is updated to match rather than keeping its own independently
        generated one."""
        base_url = self._base_url(profile.profile_type)
        payload = {
            "user_id": str(profile.user_id),
            "community": profile.community,
            "district": profile.district,
            "place": profile.place,
            "name": profile.name,
            "date_of_birth": profile.date_of_birth.isoformat() if profile.date_of_birth else None,
            "height": profile.height,
            "weight": profile.weight,
            "marital_status": profile.marital_status,
            "mother_tongue": profile.mother_tongue,
            "religion": profile.religion,
            "caste": profile.caste,
            "sub_caste": profile.sub_caste,
            "gothram": profile.gothram,
            "rasi": profile.rasi,
            "nakshatra": profile.nakshatra,
            "mobile_number": profile.mobile_number,
            "alternate_mobile": profile.alternate_mobile,
            "email": profile.email,
            "address": profile.address,
            "state": profile.state,
            "pincode": profile.pincode,
            "highest_qualification": profile.highest_qualification,
            "college": profile.college,
            "university": profile.university,
            "occupation": profile.occupation,
            "company": profile.company,
            "designation": profile.designation,
            "annual_income": profile.annual_income,
            "work_location": profile.work_location,
            "father_name": profile.father_name,
            "mother_name": profile.mother_name,
            "father_occupation": profile.father_occupation,
            "mother_occupation": profile.mother_occupation,
            "brothers_count": profile.brothers_count,
            "sisters_count": profile.sisters_count,
            "family_type": profile.family_type,
            "family_status": profile.family_status,
            "native_place": profile.native_place,
            "partner_age_range": profile.partner_age_range,
            "partner_height": profile.partner_height,
            "partner_education": profile.partner_education,
            "partner_occupation": profile.partner_occupation,
            "partner_community": profile.partner_community,
            "partner_religion": profile.partner_religion,
            "partner_marital_status": profile.partner_marital_status,
            "partner_country": profile.partner_country,
            "partner_state": profile.partner_state,
        }
        async with httpx.AsyncClient(base_url=base_url, timeout=10.0) as client:
            try:
                response = await client.post(
                    "/api/v1/profiles",
                    json=payload,
                    headers={"Authorization": f"Bearer {access_token}"},
                )
            except httpx.RequestError as exc:
                logger.error(
                    "profile_sync_failed profile_id=%s profile_type=%s reason=%s",
                    profile.id, profile.profile_type, exc,
                )
                raise ConflictException(
                    f"Could not reach the {profile.profile_type.title()} Service to store this profile"
                ) from exc

        if response.status_code == 409:
            raise ConflictException(response.json().get("detail", "Profile already exists in the downstream service"))
        if response.status_code >= 400:
            logger.error(
                "profile_sync_rejected profile_id=%s profile_type=%s status=%s body=%s",
                profile.id, profile.profile_type, response.status_code, response.text,
            )
            raise ConflictException(
                f"The {profile.profile_type.title()} Service rejected this profile ({response.status_code})"
            )

        return response.json()["profile_code"]
