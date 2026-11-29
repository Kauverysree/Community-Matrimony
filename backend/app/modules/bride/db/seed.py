"""Development-only seed data: 5 fictional bride profiles, stored in this
service's own Postgres database (never hardcoded in the Next.js frontend —
see build plan Phase 1). Idempotent: re-running skips profiles whose
profile_code already exists. Requires master-data-service to be reachable
(fetches real Hobby/Interest catalog ids so ProfileHobby/ProfileInterest
rows reference genuine admin-managed records).

Run with:  python -m app.db.seed
"""
import asyncio
import uuid
from datetime import date

import httpx
from sqlalchemy import select

from app.modules.bride.core.config import settings
from app.modules.bride.db.session import AsyncSessionLocal
from app.modules.bride.models.hobby import ProfileHobby, ProfileInterest
from app.modules.bride.models.preference import PartnerPreference
from app.modules.bride.models.profile import BrideProfile

SEED_PROFILES = [
    {
        "profile_code": "CMBSEED001",
        "name": "Priya Lakshmanan",
        "date_of_birth": date(1998, 4, 12),
        "height": "5'4\"", "weight": "55kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Iyer", "sub_caste": "Vadama",
        "rasi": "Mesham", "nakshatra": "Ashwini",
        "mobile_number": "9840000001", "email": "priya.lakshmanan@example.dev",
        "community": "Brahmin", "district": "Chennai", "place": "Mylapore", "state": "Tamil Nadu", "pincode": "600004",
        "highest_qualification": "M.Tech Computer Science", "college": "Anna University",
        "occupation": "Software Engineer", "company": "Zoho Corporation", "designation": "Senior Developer",
        "annual_income": "12,00,000", "work_location": "Chennai",
        "father_name": "Lakshmanan Iyer", "mother_name": "Meenakshi Lakshmanan",
        "father_occupation": "Retired Bank Manager", "mother_occupation": "Homemaker",
        "brothers_count": 1, "sisters_count": 0, "family_type": "nuclear", "family_status": "middle_class",
        "native_place": "Kumbakonam",
        "partner_age_range": "28-34", "partner_height": "5'6\"-6'0\"", "partner_community": "Brahmin",
        "hobbies": ["Reading", "Music", "Travel"], "interests": ["Technology", "Cooking", "Yoga"],
        "pref": {"age_min": 28, "age_max": 34, "height_min": "5'6\"", "height_max": "6'2\"",
                  "communities": ["Brahmin"], "educations": ["Engineering", "Postgraduate"],
                  "professions": ["Software Engineer", "IT Professional"], "locations": ["Chennai", "Coimbatore"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMBSEED002",
        "name": "Kavya Ramanathan",
        "date_of_birth": date(1996, 9, 3),
        "height": "5'3\"", "weight": "52kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Nadar", "sub_caste": "",
        "rasi": "Rishabam", "nakshatra": "Rohini",
        "mobile_number": "9840000002", "email": "kavya.ramanathan@example.dev",
        "community": "Nadar", "district": "Madurai", "place": "Anna Nagar", "state": "Tamil Nadu", "pincode": "625020",
        "highest_qualification": "MBA Finance", "college": "Madurai Kamaraj University",
        "occupation": "Bank Manager", "company": "State Bank of India", "designation": "Assistant Manager",
        "annual_income": "9,50,000", "work_location": "Madurai",
        "father_name": "Ramanathan", "mother_name": "Kalyani Ramanathan",
        "father_occupation": "Textile Business", "mother_occupation": "Teacher",
        "brothers_count": 0, "sisters_count": 1, "family_type": "joint", "family_status": "middle_class",
        "native_place": "Madurai",
        "partner_age_range": "27-33", "partner_height": "5'7\"-6'1\"", "partner_community": "Nadar",
        "hobbies": ["Cooking", "Dance", "Movies"], "interests": ["Travel", "Reading", "Fitness"],
        "pref": {"age_min": 27, "age_max": 33, "height_min": "5'6\"", "height_max": "6'1\"",
                  "communities": ["Nadar"], "educations": ["MBA", "Postgraduate"],
                  "professions": ["Banking", "Finance"], "locations": ["Madurai", "Trichy"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMBSEED003",
        "name": "Divya Chandrasekaran",
        "date_of_birth": date(1999, 1, 20),
        "height": "5'5\"", "weight": "58kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Mudaliar", "sub_caste": "",
        "rasi": "Mithunam", "nakshatra": "Mrigashira",
        "mobile_number": "9840000003", "email": "divya.chandrasekaran@example.dev",
        "community": "Mudaliar", "district": "Coimbatore", "place": "RS Puram", "state": "Tamil Nadu", "pincode": "641002",
        "highest_qualification": "B.E Mechanical", "college": "PSG College of Technology",
        "occupation": "Production Engineer", "company": "TVS Motors", "designation": "Engineer",
        "annual_income": "7,20,000", "work_location": "Coimbatore",
        "father_name": "Chandrasekaran", "mother_name": "Saraswathi Chandrasekaran",
        "father_occupation": "Farmer", "mother_occupation": "Homemaker",
        "brothers_count": 2, "sisters_count": 0, "family_type": "joint", "family_status": "middle_class",
        "native_place": "Erode",
        "partner_age_range": "26-32", "partner_height": "5'6\"-6'0\"", "partner_community": "Mudaliar",
        "hobbies": ["Photography", "Nature", "Sports"], "interests": ["Art", "Gardening", "Writing"],
        "pref": {"age_min": 26, "age_max": 32, "height_min": "5'5\"", "height_max": "6'0\"",
                  "communities": ["Mudaliar"], "educations": ["Engineering"],
                  "professions": ["Engineer", "Manufacturing"], "locations": ["Coimbatore", "Erode"],
                  "marital_statuses": ["never_married"], "lifestyle": "active", "food_preference": "non_vegetarian"},
    },
    {
        "profile_code": "CMBSEED004",
        "name": "Anitha Subramaniam",
        "date_of_birth": date(1997, 11, 8),
        "height": "5'2\"", "weight": "50kg", "marital_status": "never_married",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Chettiar", "sub_caste": "Nattukottai",
        "rasi": "Kadagam", "nakshatra": "Pushyami",
        "mobile_number": "9840000004", "email": "anitha.subramaniam@example.dev",
        "community": "Chettiar", "district": "Trichy", "place": "Srirangam", "state": "Tamil Nadu", "pincode": "620006",
        "highest_qualification": "M.Sc Nutrition", "college": "Bharathidasan University",
        "occupation": "Dietitian", "company": "Apollo Hospitals", "designation": "Chief Dietitian",
        "annual_income": "6,50,000", "work_location": "Trichy",
        "father_name": "Subramaniam Chettiar", "mother_name": "Valli Subramaniam",
        "father_occupation": "Business", "mother_occupation": "Homemaker",
        "brothers_count": 1, "sisters_count": 1, "family_type": "joint", "family_status": "affluent",
        "native_place": "Karaikudi",
        "partner_age_range": "28-35", "partner_height": "5'7\"-6'2\"", "partner_community": "Chettiar",
        "hobbies": ["Yoga", "Cooking", "Volunteering"], "interests": ["Fitness", "Music", "Reading"],
        "pref": {"age_min": 28, "age_max": 35, "height_min": "5'6\"", "height_max": "6'2\"",
                  "communities": ["Chettiar"], "educations": ["Postgraduate"],
                  "professions": ["Healthcare", "Business"], "locations": ["Trichy", "Chennai"],
                  "marital_statuses": ["never_married"], "lifestyle": "moderate", "food_preference": "vegetarian"},
    },
    {
        "profile_code": "CMBSEED005",
        "name": "Meera Krishnamurthy",
        "date_of_birth": date(1995, 6, 25),
        "height": "5'4\"", "weight": "54kg", "marital_status": "divorced",
        "mother_tongue": "Tamil", "religion": "Hindu", "caste": "Iyengar", "sub_caste": "Vadagalai",
        "rasi": "Simmam", "nakshatra": "Magha",
        "mobile_number": "9840000005", "email": "meera.krishnamurthy@example.dev",
        "community": "Brahmin", "district": "Chennai", "place": "Tambaram", "state": "Tamil Nadu", "pincode": "600045",
        "highest_qualification": "CA", "college": "ICAI",
        "occupation": "Chartered Accountant", "company": "Deloitte", "designation": "Senior Consultant",
        "annual_income": "15,00,000", "work_location": "Chennai",
        "father_name": "Krishnamurthy Iyengar", "mother_name": "Padma Krishnamurthy",
        "father_occupation": "Retired Professor", "mother_occupation": "Homemaker",
        "brothers_count": 0, "sisters_count": 2, "family_type": "nuclear", "family_status": "affluent",
        "native_place": "Srirangam",
        "partner_age_range": "32-40", "partner_height": "5'7\"-6'1\"", "partner_community": "Brahmin",
        "hobbies": ["Writing", "Travel", "Technology"], "interests": ["Movies", "Badminton", "Art"],
        "pref": {"age_min": 32, "age_max": 40, "height_min": "5'6\"", "height_max": "6'1\"",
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
                select(BrideProfile).where(BrideProfile.profile_code == entry["profile_code"])
            )
            if existing.scalar_one_or_none() is not None:
                print(f"skip {entry['profile_code']} (already seeded)")
                continue

            profile_fields = {
                key: value
                for key, value in entry.items()
                if key not in ("hobbies", "interests", "pref")
            }
            profile = BrideProfile(**profile_fields, status="approved", user_id=uuid.uuid4())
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
