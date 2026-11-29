"""Development-only seed data: 5 fictional groom profiles, stored in this
service's own Postgres database (never hardcoded in the Next.js frontend —
see build plan Phase 1). Idempotent: re-running skips profiles whose
profile_code already exists. Requires master-data-service to be reachable
(fetches real Hobby/Interest catalog ids so ProfileHobby/ProfileInterest
rows reference genuine admin-managed records). Community/district/age
ranges are chosen to overlap with bride-service's seed profiles so the
matching engine (Phase 2) has realistic compatible pairs to score.

Run with:  python -m app.db.seed
"""
import asyncio
import uuid
from datetime import date

import httpx
from sqlalchemy import select

from app.modules.groom.core.config import settings
from app.modules.groom.db.session import AsyncSessionLocal
from app.modules.groom.models.hobby import ProfileHobby, ProfileInterest
from app.modules.groom.models.preference import PartnerPreference
from app.modules.groom.models.profile import GroomProfile

# Same fixed id as auth-service's "groom"/"groom" demo login (see
# services/auth-service/app/db/seed.py::DEMO_GROOM_USER_ID) — links
# CMGSEED001 below to that real, loggable-in account across the service
# boundary (no cross-service FK is possible; this is the same
# soft-reference-by-UUID convention every profile.user_id already uses).
DEMO_GROOM_USER_ID = uuid.UUID("11111111-2222-4333-8444-555555555555")

SEED_PROFILES = [
    {
        "profile_code": "CMGSEED001",
        "name": "Arun Venkataraman",
        "date_of_birth": date(1994, 5, 10),
        "height": "5'9\"", "weight": "72kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Iyer", "sub_caste": "Vadama",
        "rasi": "Thulam", "nakshatra": "Swati",
        "mobile_number": "9841000001", "email": "arun.venkataraman@example.dev",
        "community": "Brahmin", "district": "Chennai", "place": "Adyar", "state": "Tamil Nadu", "pincode": "600020",
        "highest_qualification": "M.S Computer Science", "college": "IIT Madras",
        "occupation": "Software Architect", "company": "Freshworks", "designation": "Principal Engineer",
        "annual_income": "22,00,000", "work_location": "Chennai",
        "father_name": "Venkataraman Iyer", "mother_name": "Rajalakshmi Venkataraman",
        "father_occupation": "Retired Government Officer", "mother_occupation": "Homemaker",
        "brothers_count": 0, "sisters_count": 1, "family_type": "nuclear", "family_status": "affluent",
        "native_place": "Kumbakonam",
        "partner_age_range": "24-30", "partner_height": "5'2\"-5'6\"", "partner_community": "Brahmin",
        "hobbies": ["Technology", "Reading", "Travel"], "interests": ["Music", "Fitness", "Cooking"],
        "pref": {"age_min": 24, "age_max": 30, "height_min": "5'0\"", "height_max": "5'6\"",
                  "communities": ["Brahmin"], "educations": ["Postgraduate", "Engineering"],
                  "professions": ["Software Engineer", "IT Professional"], "locations": ["Chennai", "Coimbatore"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMGSEED002",
        "name": "Karthik Ramasamy",
        "date_of_birth": date(1995, 7, 14),
        "height": "5'8\"", "weight": "70kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Nadar", "sub_caste": "",
        "rasi": "Vrichigam", "nakshatra": "Anusham",
        "mobile_number": "9841000002", "email": "karthik.ramasamy@example.dev",
        "community": "Nadar", "district": "Madurai", "place": "KK Nagar", "state": "Tamil Nadu", "pincode": "625020",
        "highest_qualification": "MBA Marketing", "college": "Madurai Kamaraj University",
        "occupation": "Bank Officer", "company": "Indian Bank", "designation": "Branch Manager",
        "annual_income": "10,50,000", "work_location": "Madurai",
        "father_name": "Ramasamy", "mother_name": "Chitra Ramasamy",
        "father_occupation": "Textile Business", "mother_occupation": "Teacher",
        "brothers_count": 1, "sisters_count": 0, "family_type": "joint", "family_status": "middle_class",
        "native_place": "Madurai",
        "partner_age_range": "24-31", "partner_height": "5'1\"-5'6\"", "partner_community": "Nadar",
        "hobbies": ["Movies", "Cooking", "Sports"], "interests": ["Travel", "Reading", "Dance"],
        "pref": {"age_min": 24, "age_max": 31, "height_min": "5'0\"", "height_max": "5'6\"",
                  "communities": ["Nadar"], "educations": ["MBA", "Postgraduate"],
                  "professions": ["Banking", "Finance"], "locations": ["Madurai", "Trichy"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMGSEED003",
        "name": "Vignesh Chandrasekaran",
        "date_of_birth": date(1996, 3, 22),
        "height": "5'10\"", "weight": "75kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Mudaliar", "sub_caste": "",
        "rasi": "Dhanusu", "nakshatra": "Moolam",
        "mobile_number": "9841000003", "email": "vignesh.chandrasekaran@example.dev",
        "community": "Mudaliar", "district": "Coimbatore", "place": "Peelamedu", "state": "Tamil Nadu", "pincode": "641004",
        "highest_qualification": "B.E Mechanical", "college": "PSG College of Technology",
        "occupation": "Production Manager", "company": "TVS Motors", "designation": "Manager",
        "annual_income": "11,00,000", "work_location": "Coimbatore",
        "father_name": "Chandrasekaran Mudaliar", "mother_name": "Kamala Chandrasekaran",
        "father_occupation": "Farmer", "mother_occupation": "Homemaker",
        "brothers_count": 0, "sisters_count": 2, "family_type": "joint", "family_status": "middle_class",
        "native_place": "Erode",
        "partner_age_range": "23-29", "partner_height": "5'0\"-5'6\"", "partner_community": "Mudaliar",
        "hobbies": ["Photography", "Sports", "Nature"], "interests": ["Art", "Gardening", "Writing"],
        "pref": {"age_min": 23, "age_max": 29, "height_min": "5'0\"", "height_max": "5'6\"",
                  "communities": ["Mudaliar"], "educations": ["Engineering"],
                  "professions": ["Engineer", "Manufacturing"], "locations": ["Coimbatore", "Erode"],
                  "marital_statuses": ["never_married"], "lifestyle": "active", "food_preference": "non_vegetarian"},
    },
    {
        "profile_code": "CMGSEED004",
        "name": "Senthil Kumaran",
        "date_of_birth": date(1992, 12, 2),
        "height": "5'11\"", "weight": "78kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Chettiar", "sub_caste": "Nattukottai",
        "rasi": "Makaram", "nakshatra": "Uttiradam",
        "mobile_number": "9841000004", "email": "senthil.kumaran@example.dev",
        "community": "Chettiar", "district": "Trichy", "place": "Thillai Nagar", "state": "Tamil Nadu", "pincode": "620018",
        "highest_qualification": "MBA Finance", "college": "Bharathidasan University",
        "occupation": "Business Owner", "company": "Kumaran Textiles", "designation": "Proprietor",
        "annual_income": "18,00,000", "work_location": "Trichy",
        "father_name": "Kumaran Chettiar", "mother_name": "Alamelu Kumaran",
        "father_occupation": "Business", "mother_occupation": "Homemaker",
        "brothers_count": 1, "sisters_count": 1, "family_type": "joint", "family_status": "affluent",
        "native_place": "Karaikudi",
        "partner_age_range": "25-32", "partner_height": "5'1\"-5'7\"", "partner_community": "Chettiar",
        "hobbies": ["Cooking", "Volunteering", "Yoga"], "interests": ["Fitness", "Music", "Badminton"],
        "pref": {"age_min": 25, "age_max": 32, "height_min": "5'1\"", "height_max": "5'7\"",
                  "communities": ["Chettiar"], "educations": ["Postgraduate"],
                  "professions": ["Healthcare", "Business"], "locations": ["Trichy", "Chennai"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMGSEED005",
        "name": "Ganesh Krishnamurthy",
        "date_of_birth": date(1991, 8, 30),
        "height": "5'9\"", "weight": "74kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Iyengar", "sub_caste": "Vadagalai",
        "rasi": "Simmam", "nakshatra": "Uttiram",
        "mobile_number": "9841000005", "email": "ganesh.krishnamurthy@example.dev",
        "community": "Brahmin", "district": "Chennai", "place": "T Nagar", "state": "Tamil Nadu", "pincode": "600017",
        "highest_qualification": "CA", "college": "ICAI",
        "occupation": "Chartered Accountant", "company": "EY", "designation": "Manager",
        "annual_income": "20,00,000", "work_location": "Chennai",
        "father_name": "Krishnamurthy Iyengar", "mother_name": "Andal Krishnamurthy",
        "father_occupation": "Retired Professor", "mother_occupation": "Homemaker",
        "brothers_count": 1, "sisters_count": 0, "family_type": "nuclear", "family_status": "affluent",
        "native_place": "Srirangam",
        "partner_age_range": "28-36", "partner_height": "5'2\"-5'7\"", "partner_community": "Brahmin",
        "hobbies": ["Writing", "Travel", "Technology"], "interests": ["Movies", "Badminton", "Art"],
        "pref": {"age_min": 28, "age_max": 36, "height_min": "5'2\"", "height_max": "5'7\"",
                  "communities": ["Brahmin"], "educations": ["CA", "Postgraduate"],
                  "professions": ["Finance", "Consulting"], "locations": ["Chennai"],
                  "marital_statuses": ["never_married", "divorced"], "lifestyle": "moderate",
                  "food_preference": "vegetarian"},
    },
]


async def _fetch_catalog(client: httpx.AsyncClient, path: str) -> dict[str, dict]:
    response = await client.get(path)
    response.raise_for_status()
    return {item["name"]: item for item in response.json()}


async def seed() -> None:
    async with httpx.AsyncClient(base_url=settings.master_data_service_url, timeout=10.0) as http_client:
        hobby_catalog = await _fetch_catalog(http_client, "/api/v1/hobbies")
        interest_catalog = await _fetch_catalog(http_client, "/api/v1/interests")

    async with AsyncSessionLocal() as session:
        for entry in SEED_PROFILES:
            existing = await session.execute(
                select(GroomProfile).where(GroomProfile.profile_code == entry["profile_code"])
            )
            if existing.scalar_one_or_none() is not None:
                print(f"skip {entry['profile_code']} (already seeded)")
                continue

            profile_fields = {
                key: value
                for key, value in entry.items()
                if key not in ("hobbies", "interests", "pref")
            }
            # CMGSEED001 is linked to the real "groom"/"groom" auth-service
            # login (see DEMO_GROOM_USER_ID above) so it's usable end-to-end
            # for testing chat; the rest stay unlinked demo/browse data.
            owner_user_id = DEMO_GROOM_USER_ID if entry["profile_code"] == "CMGSEED001" else uuid.uuid4()
            profile = GroomProfile(**profile_fields, status="approved", user_id=owner_user_id)
            session.add(profile)
            await session.flush()

            for hobby_name in entry["hobbies"]:
                catalog_entry = hobby_catalog.get(hobby_name)
                if catalog_entry:
                    session.add(ProfileHobby(
                        profile_id=profile.id, hobby_id=uuid.UUID(catalog_entry["id"]), hobby_name=hobby_name,
                    ))
            for interest_name in entry["interests"]:
                catalog_entry = interest_catalog.get(interest_name)
                if catalog_entry:
                    session.add(ProfileInterest(
                        profile_id=profile.id, interest_id=uuid.UUID(catalog_entry["id"]), interest_name=interest_name,
                    ))
            session.add(PartnerPreference(profile_id=profile.id, **entry["pref"]))
            print(f"seeded {entry['profile_code']} — {entry['name']}")

        await session.commit()


if __name__ == "__main__":
    asyncio.run(seed())
