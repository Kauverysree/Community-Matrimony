"""Module 03 (Dashboard / discovery) API + DB smoke test.

Run with the auth-service venv python:
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\api_smoke_m03.py

Registers a bride and a groom, has admin approve them, then checks that
discovery is opposite-type and preference-driven on the server, that
visits/visitors/stats are recorded, that the profile page locks contact
details until an interest is accepted, and that hide_from_community works.
"""

import asyncio
import sys
import time
import uuid

import asyncpg
import httpx
from smoke_config import api, connect

AUTH = api("auth")
AUTH_DB = "auth"  # schema
ADMIN = {"email": "admin", "password": "admin"}

failures: list[str] = []


def check(label: str, ok: bool, detail: str = "") -> None:
    print(f"[{'PASS' if ok else 'FAIL'}] {label}{(' - ' + detail) if detail else ''}")
    if not ok:
        failures.append(label)


def register_and_login(c, *, profile_type, stamp, digit, dob):
    email = f"disc.{profile_type}.{stamp}@example.com"
    phone = f"{digit}{stamp % 10**9:09d}"
    r = c.post(f"{AUTH}/auth/register", json={
        "email": email, "phone": phone, "password": "Smoke1234",
        "full_name": f"Disc {profile_type.title()} {stamp % 1000}", "profile_type": profile_type, "date_of_birth": dob,
    })
    assert r.status_code == 201, r.text
    r = c.post(f"{AUTH}/auth/login", json={"email": email, "password": "Smoke1234"})
    assert r.status_code == 200, r.text
    body = r.json()
    headers = {"Authorization": f"Bearer {body['tokens']['access_token']}"}
    me = c.get(f"{AUTH}/profiles/me", headers=headers).json()
    return body["user"], headers, me


def main() -> int:
    stamp = int(time.time())
    with httpx.Client(timeout=20.0) as c:
        r = c.post(f"{AUTH}/auth/login", json=ADMIN)
        admin = {"Authorization": f"Bearer {r.json()['tokens']['access_token']}"}
        bride_user, bride, bride_me = register_and_login(c, profile_type="bride", stamp=stamp, digit="9", dob="1998-06-10")
        groom_user, groom, groom_me = register_and_login(c, profile_type="groom", stamp=stamp, digit="8", dob="1994-02-20")
        _, groom2, groom2_me = register_and_login(c, profile_type="groom", stamp=stamp + 1, digit="7", dob="1990-01-01")

        # Fill in the details discovery keys off.
        c.patch(f"{AUTH}/profiles/me", headers=bride, json={
            "religion": "Hindu", "caste": "Mudaliar", "state": "Tamil Nadu", "district": "Coimbatore", "place": "Sulur",
            "marital_status": "Never Married", "mother_tongue": "Tamil", "highest_qualification": "M.Sc",
            "occupation": "Software Engineer", "partner_age_range": "28 - 34", "partner_religion": "Hindu",
        })
        c.patch(f"{AUTH}/profiles/me", headers=groom, json={
            "religion": "Hindu", "caste": "Mudaliar", "state": "Tamil Nadu", "district": "Coimbatore",
            "marital_status": "Never Married", "mother_tongue": "Tamil", "highest_qualification": "B.E",
            "occupation": "Engineer", "partner_age_range": "24 - 30", "partner_religion": "Hindu",
            "partner_education": "M.Sc", "partner_marital_status": "Never Married",
        })
        c.patch(f"{AUTH}/profiles/me", headers=groom2, json={"religion": "Christian", "marital_status": "Never Married"})

        # Unapproved profiles must not be discoverable.
        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=groom)
        check("discovery works before approval (200)", r.status_code == 200, str(r.status_code))
        ids = [i["id"] for i in r.json().get("items", [])]
        check("unapproved bride not recommended", bride_me["id"] not in ids)

        for pid in (bride_me["id"], groom_me["id"], groom2_me["id"]):
            r = c.patch(f"{AUTH}/profiles/{pid}", headers=admin, json={"status": "approved"})
            assert r.status_code == 200, r.text

        # --- opposite-type + preference-filtered recommendations ---------------------
        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=groom, params={"limit": 48})
        body = r.json()
        items = body.get("items", [])
        check("groom recommendations (200)", r.status_code == 200, str(r.status_code))
        check("groom sees only brides", items and all(i["profile_type"] == "bride" for i in items), str([i["profile_type"] for i in items][:5]))
        mine = next((i for i in items if i["id"] == bride_me["id"]), None)
        check("groom sees the new bride (preference match)", mine is not None and body.get("preference_filtered") is True)
        check("compatibility computed server-side", mine is not None and 40 <= mine["compatibility"] <= 99, str(mine and mine["compatibility"]))
        check("match item has no contact fields", mine is not None and "mobile_number" not in mine and "email" not in mine)

        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=bride, params={"limit": 48})
        items = r.json().get("items", [])
        ids = [i["id"] for i in items]
        check("bride sees only grooms", items and all(i["profile_type"] == "groom" for i in items))
        check("bride pref (Hindu, 28-34) excludes Christian groom2 (36)", groom2_me["id"] not in ids and groom_me["id"] in ids)

        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=admin)
        check("admin (no profile) gets 403 on discovery", r.status_code == 403, str(r.status_code))

        # --- new / recently joined ---------------------------------------------------------
        r = c.get(f"{AUTH}/profiles/discovery/new", headers=groom, params={"window": "today"})
        check("new matches today includes bride", r.status_code == 200 and any(i["id"] == bride_me["id"] and i["added_on"] == "Today" for i in r.json()))
        r = c.get(f"{AUTH}/profiles/discovery/recently-joined", headers=groom)
        check("recently joined includes bride", r.status_code == 200 and any(i["id"] == bride_me["id"] for i in r.json()))

        # --- browse (locked) records a visit ------------------------------------------------
        r = c.get(f"{AUTH}/profiles/{bride_me['id']}/browse", headers=groom)
        view = r.json() if r.status_code == 200 else {}
        check("groom browses bride (200)", r.status_code == 200, f"{r.status_code} {r.text[:150]}")
        check("locked: contact hidden, public fields shown", view.get("locked") is True and view.get("mobile_number") is None and view.get("occupation") == "Software Engineer")
        check("horoscope gated by default", view.get("horoscope_visible") is False and view.get("date_of_birth") is None)
        check("interest state none", view.get("interest", {}).get("status") == "none")
        r = c.get(f"{AUTH}/profiles/me/visitors", headers=bride)
        check("bride visitors lists groom", r.status_code == 200 and any(v["id"] == groom_me["id"] for v in r.json()), str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me/viewed", headers=groom)
        check("groom 'viewed' lists bride", r.status_code == 200 and any(v["id"] == bride_me["id"] for v in r.json()))
        r = c.get(f"{AUTH}/profiles/me/dashboard-stats", headers=bride)
        stats = r.json() if r.status_code == 200 else {}
        check("bride dashboard-stats visitors_week >= 1", stats.get("profile_visitors_week", 0) >= 1, str(stats))
        check("bride dashboard-stats new_matches >= 1", stats.get("new_matches", 0) >= 1)
        check("dashboard-stats has profile_completion", isinstance(stats.get("profile_completion"), int))

        # --- interest → mutual → unlocked ----------------------------------------------------
        r = c.post(f"{AUTH}/profiles/{bride_me['id']}/interest", headers=groom)
        check("groom sends interest (201)", r.status_code == 201, f"{r.status_code} {r.text[:120]}")
        r = c.get(f"{AUTH}/profiles/me/dashboard-stats", headers=bride)
        check("bride interests_received = 1", r.json().get("interests_received") == 1, str(r.json()))
        r = c.get(f"{AUTH}/profiles/{groom_me['id']}/browse", headers=bride)
        v = r.json()
        check("bride sees received pending interest", v.get("interest", {}).get("status") == "pending" and v["interest"]["direction"] == "received")
        r = c.post(f"{AUTH}/interests/{v['interest']['id']}/accept", headers=bride)
        check("bride accepts interest", r.status_code == 200, f"{r.status_code} {r.text[:100]}")
        r = c.get(f"{AUTH}/profiles/discovery/mutual", headers=groom)
        check("groom mutual includes bride", r.status_code == 200 and any(i["id"] == bride_me["id"] for i in r.json()))
        r = c.get(f"{AUTH}/profiles/{bride_me['id']}/browse", headers=groom)
        v = r.json()
        check("unlocked after accept: contact visible", v.get("locked") is False and v.get("mobile_number") == bride_me["mobile_number"] and v.get("user_id") == bride_user["id"])
        r = c.get(f"{AUTH}/profiles/me/dashboard-stats", headers=groom)
        check("groom mutual_matches = 1", r.json().get("mutual_matches") == 1)

        # --- hide_from_community --------------------------------------------------------------
        # `community` is admin scope (stamped at creation, not editable over
        # PATCH), so set it straight in the DB for both test profiles.
        async def set_community() -> None:
            conn = await connect(AUTH_DB)
            try:
                await conn.execute(
                    "update profiles set community='Mudaliar' where id = any($1::uuid[])",
                    [uuid.UUID(bride_me["id"]), uuid.UUID(groom_me["id"])],
                )
            finally:
                await conn.close()

        asyncio.run(set_community())
        c.patch(f"{AUTH}/profiles/me", headers=bride, json={"hide_from_community": True})
        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=groom, params={"limit": 48})
        check("hidden-from-community bride not shown to same-community groom", bride_me["id"] not in [i["id"] for i in r.json()["items"]])
        r = c.get(f"{AUTH}/profiles/discovery/recommendations", headers=groom2, params={"limit": 48})
        check("...but still shown to a groom from another community", bride_me["id"] in [i["id"] for i in r.json()["items"]])
        c.patch(f"{AUTH}/profiles/me", headers=bride, json={"hide_from_community": False})

    async def db_checks() -> None:
        conn = await connect(AUTH_DB)
        try:
            row = await conn.fetchrow(
                "select view_count from profile_views where viewer_profile_id=$1 and viewed_profile_id=$2",
                uuid.UUID(groom_me["id"]), uuid.UUID(bride_me["id"]),
            )
            check("DB profile_views row (view_count 2)", row is not None and row["view_count"] == 2, str(row and row["view_count"]))
            ver = await conn.fetchval("select version_num from alembic_version")
            check("alembic head = 0014_profile_views", ver == "0014_profile_views", str(ver))
        finally:
            await conn.close()

    asyncio.run(db_checks())
    print()
    print("RESULT:", "ALL PASS" if not failures else f"{len(failures)} FAILED -> {failures}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
