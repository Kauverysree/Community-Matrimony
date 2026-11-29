"""Idempotently prepare two rich, approved member accounts for manual /
browser testing (sign in with the OTP flow — the code lands in
services/notifications-service/logs/dev-outbox.jsonl in local dev).

    services\\auth-service\\venv\\Scripts\\python.exe scripts\\dev_browser_accounts.py

Accounts (password Browser1234):
    bride  browser.bride@example.com   mobile 9000000001
    groom  browser.groom@example.com   mobile 9000000002
"""

import sys

import httpx

AUTH = "http://localhost:8001/api/v1"
ADMIN = {"email": "admin", "password": "admin"}
PASSWORD = "Browser1234"

ACCOUNTS = [
    {
        "email": "browser.bride@example.com", "phone": "9000000001", "full_name": "Anjali Raman",
        "profile_type": "bride", "date_of_birth": "1998-04-12",
        "profile": {
            "height": "5'4\"", "weight": "56 kg", "marital_status": "Never Married", "mother_tongue": "Tamil",
            "religion": "Hindu", "caste": "Mudaliar", "sub_caste": "Sengunthar", "gothram": "Bharadwaja",
            "rasi": "Simha", "nakshatra": "Pooram", "birth_time": "06:40", "birth_place": "Coimbatore", "lagnam": "Thulam",
            "state": "Tamil Nadu", "district": "Coimbatore", "place": "Sulur", "pincode": "641402",
            "address": "12, Kamarajar Street, Sulur", "highest_qualification": "M.Sc Computer Science",
            "college": "PSG College of Arts & Science", "university": "Bharathiar University",
            "occupation": "Software Engineer", "company": "Infosys", "designation": "Senior Engineer",
            "annual_income": "8 - 10 Lakhs", "work_location": "Coimbatore",
            "father_name": "Raman K", "mother_name": "Meenakshi R", "father_occupation": "Retired Bank Manager",
            "mother_occupation": "Homemaker", "brothers_count": 1, "sisters_count": 0, "family_type": "Nuclear",
            "family_status": "Upper Middle Class", "native_place": "Kumbakonam",
            "about_me": "Software engineer who loves Carnatic music, trekking and cooking for friends.",
            "hobbies": "Carnatic music, Trekking, Cooking",
            "partner_age_range": "27 - 33", "partner_height": "5'7\" and above", "partner_education": "B.E",
            "partner_occupation": "Engineer", "partner_religion": "Hindu", "partner_marital_status": "Never Married",
            "partner_country": "India", "partner_state": "Tamil Nadu",
        },
    },
    {
        "email": "browser.groom@example.com", "phone": "9000000002", "full_name": "Karthik Subramanian",
        "profile_type": "groom", "date_of_birth": "1994-09-03",
        "profile": {
            "height": "5'9\"", "weight": "72 kg", "marital_status": "Never Married", "mother_tongue": "Tamil",
            "religion": "Hindu", "caste": "Mudaliar", "sub_caste": "Sengunthar", "gothram": "Kashyapa",
            "rasi": "Mesha", "nakshatra": "Bharani", "birth_time": "21:15", "birth_place": "Chennai", "lagnam": "Kanni",
            "state": "Tamil Nadu", "district": "Coimbatore", "place": "Peelamedu", "pincode": "641004",
            "address": "4/21, Avinashi Road, Peelamedu", "highest_qualification": "B.E Mechanical",
            "college": "PSG Tech", "university": "Anna University", "occupation": "Mechanical Engineer",
            "company": "L&T", "designation": "Project Lead", "annual_income": "12 - 15 Lakhs", "work_location": "Coimbatore",
            "father_name": "Subramanian V", "mother_name": "Lakshmi S", "father_occupation": "Businessman",
            "mother_occupation": "Teacher", "brothers_count": 0, "sisters_count": 1, "family_type": "Joint",
            "family_status": "Upper Middle Class", "native_place": "Madurai",
            "about_me": "Mechanical engineer, weekend cricketer and an avid reader of Tamil literature.",
            "hobbies": "Cricket, Reading, Travel",
            "partner_age_range": "24 - 30", "partner_height": "5'2\" and above", "partner_education": "Graduate",
            "partner_occupation": "Any", "partner_religion": "Hindu", "partner_marital_status": "Never Married",
            "partner_country": "India", "partner_state": "Tamil Nadu",
        },
    },
]


def main() -> int:
    with httpx.Client(timeout=20.0) as c:
        r = c.post(f"{AUTH}/auth/login", json=ADMIN)
        r.raise_for_status()
        admin = {"Authorization": f"Bearer {r.json()['tokens']['access_token']}"}
        for account in ACCOUNTS:
            r = c.post(f"{AUTH}/auth/register", json={
                "email": account["email"], "phone": account["phone"], "password": PASSWORD,
                "full_name": account["full_name"], "profile_type": account["profile_type"],
                "date_of_birth": account["date_of_birth"],
            })
            if r.status_code == 201:
                print("created", account["email"])
            elif r.status_code == 409:
                print("exists ", account["email"])
            else:
                print("FAILED register", account["email"], r.status_code, r.text[:200])
                return 1
            r = c.post(f"{AUTH}/auth/login", json={"email": account["email"], "password": PASSWORD})
            r.raise_for_status()
            member = {"Authorization": f"Bearer {r.json()['tokens']['access_token']}"}
            r = c.patch(f"{AUTH}/profiles/me", headers=member, json=account["profile"])
            r.raise_for_status()
            profile = r.json()
            if profile["status"] != "approved":
                r = c.patch(f"{AUTH}/profiles/{profile['id']}", headers=admin, json={"status": "approved"})
                r.raise_for_status()
            print(f"  -> {profile['profile_code']} {account['profile_type']} approved, completion {profile['completion_percent']}%")
    print("Sign in via 'Login via OTP' -> mobile 9000000001 (bride) / 9000000002 (groom); code in services/notifications-service/logs/dev-outbox.jsonl")
    return 0


if __name__ == "__main__":
    sys.exit(main())
