"""Module 02 (Bride/Groom Profile) API + DB smoke test.

Run with the auth-service venv python:
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\api_smoke_m02.py

Creates a fresh bride + groom through the real register endpoint, then
exercises: server-side completion %, About/privacy PATCH, gallery photo
upload/primary/delete (with admin review), horoscope upload, photo access
request round-trip, verification-OTP guards, and verifies the rows in
Postgres. Exit code 0 only if every check passes.
"""

import asyncio
import base64
import sys
import time
import uuid

import asyncpg
import httpx
from smoke_config import api, connect

AUTH = api("auth")
AUTH_DB = "auth"  # schema
ADMIN = {"email": "admin", "password": "admin"}

# 1x1 PNG and a minimal PDF — enough to exercise the upload validators.
PNG_1PX = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)
PDF_MIN = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"

failures: list[str] = []


def check(label: str, ok: bool, detail: str = "") -> None:
    print(f"[{'PASS' if ok else 'FAIL'}] {label}{(' - ' + detail) if detail else ''}")
    if not ok:
        failures.append(label)


def data_url(mime: str, raw: bytes) -> str:
    return f"data:{mime};base64,{base64.b64encode(raw).decode()}"


def register_and_login(c: httpx.Client, *, profile_type: str, stamp: int, digit: str) -> tuple[dict, dict]:
    email = f"smoke.{profile_type}.{stamp}@example.com"
    phone = f"{digit}{stamp % 10**9:09d}"
    r = c.post(f"{AUTH}/auth/register", json={
        "email": email, "phone": phone, "password": "Smoke1234",
        "full_name": f"Smoke {profile_type.title()}", "profile_type": profile_type, "date_of_birth": "1995-03-03",
    })
    assert r.status_code == 201, r.text
    r = c.post(f"{AUTH}/auth/login", json={"email": email, "password": "Smoke1234"})
    assert r.status_code == 200, r.text
    body = r.json()
    return body["user"], {"Authorization": f"Bearer {body['tokens']['access_token']}"}


def main() -> int:
    stamp = int(time.time())
    with httpx.Client(timeout=20.0) as c:
        bride_user, bride = register_and_login(c, profile_type="bride", stamp=stamp, digit="9")
        groom_user, groom = register_and_login(c, profile_type="groom", stamp=stamp, digit="8")
        r = c.post(f"{AUTH}/auth/login", json=ADMIN)
        check("admin login", r.status_code == 200, str(r.status_code))
        admin = {"Authorization": f"Bearer {r.json()['tokens']['access_token']}"} if r.status_code == 200 else {}

        # --- completion + about/privacy PATCH ---------------------------------
        r = c.get(f"{AUTH}/profiles/me", headers=bride)
        me = r.json()
        base_completion = me.get("completion_percent")
        check("GET /profiles/me has completion_percent", isinstance(base_completion, int), str(base_completion))
        check("privacy defaults", me.get("show_photos_to") == "everyone" and me.get("hide_from_community") is False
              and me.get("horoscope_requires_approval") is True)
        check("last_active_at stamped", bool(me.get("last_active_at")))

        r = c.patch(f"{AUTH}/profiles/me", headers=bride, json={
            "about_me": "Software engineer who loves classical music.", "hobbies": "Reading, Cooking, Travel",
            "height": "5'4\"", "religion": "Hindu", "hide_from_community": True,
        })
        me2 = r.json()
        check("PATCH /profiles/me about+privacy (200)", r.status_code == 200, f"{r.status_code} {r.text[:120]}")
        check("about_me persisted", me2.get("about_me", "").startswith("Software engineer"))
        check("hide_from_community persisted", me2.get("hide_from_community") is True)
        check("completion increased server-side", isinstance(me2.get("completion_percent"), int) and me2["completion_percent"] > base_completion,
              f"{base_completion} -> {me2.get('completion_percent')}")
        r = c.patch(f"{AUTH}/profiles/me", headers=bride, json={"show_photos_to": "friends"})
        check("invalid show_photos_to rejected (422)", r.status_code == 422, str(r.status_code))
        r = c.patch(f"{AUTH}/profiles/me", headers=bride, json={"status": "approved"})
        check("member cannot self-approve", r.status_code == 200 and r.json().get("status") == "pending_approval")

        # --- gallery photos ------------------------------------------------------
        r = c.post(f"{AUTH}/profiles/me/photos", headers=bride, json={"image_base64": data_url("image/png", PNG_1PX)})
        check("upload photo #1 (201)", r.status_code == 201, f"{r.status_code} {r.text[:120]}")
        photo1 = r.json() if r.status_code == 201 else {}
        check("photo #1 pending + primary", photo1.get("status") == "pending_review" and photo1.get("is_primary") is True)
        r = c.post(f"{AUTH}/profiles/me/photos", headers=bride, json={"image_base64": data_url("image/png", PNG_1PX)})
        photo2 = r.json() if r.status_code == 201 else {}
        check("upload photo #2 (201)", r.status_code == 201)
        r = c.post(f"{AUTH}/profiles/me/photos", headers=bride, json={"image_base64": "data:text/plain;base64,aGVsbG8="})
        check("non-image upload rejected (422)", r.status_code == 422, str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me/photos", headers=bride)
        check("list photos = 2", r.status_code == 200 and len(r.json()) == 2, str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me", headers=bride)
        check("unapproved primary not exposed as profile_picture_url", r.json().get("profile_picture_url") is None)

        # admin review queue
        r = c.get(f"{AUTH}/profiles/photos/review", headers=admin, params={"status": "pending_review"})
        ids = [p["id"] for p in r.json()] if r.status_code == 200 else []
        check("admin review queue lists photo", r.status_code == 200 and photo1.get("id") in ids, str(r.status_code))
        r = c.get(f"{AUTH}/profiles/photos/review", headers=bride)
        check("member cannot read review queue (403)", r.status_code == 403, str(r.status_code))
        r = c.post(f"{AUTH}/profiles/photos/{photo1.get('id')}/approve", headers=admin)
        check("admin approves photo #1", r.status_code == 200 and r.json().get("status") == "approved", str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me", headers=bride)
        check("approved primary becomes profile_picture_url", bool(r.json().get("profile_picture_url")))
        r = c.post(f"{AUTH}/profiles/me/photos/{photo2.get('id')}/primary", headers=bride)
        check("set photo #2 primary", r.status_code == 200 and r.json().get("is_primary") is True)
        r = c.delete(f"{AUTH}/profiles/me/photos/{photo2.get('id')}", headers=bride)
        check("delete photo #2 (204)", r.status_code == 204, str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me/photos", headers=bride)
        check("photo #1 becomes primary again", r.status_code == 200 and len(r.json()) == 1 and r.json()[0]["is_primary"] is True)
        r = c.delete(f"{AUTH}/profiles/me/photos/{photo1.get('id')}", headers=groom)
        check("other member cannot delete my photo (404)", r.status_code == 404, str(r.status_code))

        # --- horoscope -----------------------------------------------------------
        r = c.post(f"{AUTH}/profiles/me/horoscope", headers=bride, json={"file_base64": data_url("application/pdf", PDF_MIN)})
        check("upload horoscope pdf", r.status_code == 200 and (r.json().get("horoscope_pdf_url") or "").endswith(".pdf"), f"{r.status_code} {r.text[:120]}")
        r = c.get(f"{AUTH}/profiles/me/media-stats", headers=bride)
        st = r.json() if r.status_code == 200 else {}
        check("media-stats", st.get("photos_uploaded") == 1 and st.get("horoscope_uploaded") is True, str(st))

        # --- access requests (groom -> bride) ----------------------------------------
        bride_profile_id = me["id"]
        r = c.post(f"{AUTH}/profiles/{bride_profile_id}/access-requests", headers=groom, json={"kind": "photo"})
        check("request to unapproved profile is 404", r.status_code == 404, str(r.status_code))
        r = c.patch(f"{AUTH}/profiles/{bride_profile_id}", headers=admin, json={"status": "approved"})
        check("admin approves bride profile", r.status_code == 200 and r.json().get("status") == "approved", str(r.status_code))
        r = c.post(f"{AUTH}/profiles/{bride_profile_id}/access-requests", headers=groom, json={"kind": "photo"})
        check("groom requests photo access (201)", r.status_code == 201 and r.json().get("status") == "pending", f"{r.status_code} {r.text[:120]}")
        req = r.json() if r.status_code == 201 else {}
        r = c.post(f"{AUTH}/profiles/{bride_profile_id}/access-requests", headers=groom, json={"kind": "photo"})
        check("duplicate request 409", r.status_code == 409, str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me/access-requests", headers=bride, params={"direction": "received"})
        check("bride sees received request", r.status_code == 200 and any(x["id"] == req.get("id") for x in r.json()))
        r = c.get(f"{AUTH}/profiles/me/media-stats", headers=bride)
        check("media-stats pending photo request = 1", r.json().get("photo_requests_pending") == 1)
        r = c.post(f"{AUTH}/profiles/me/access-requests/{req.get('id')}/respond", headers=groom, json={"accept": True})
        check("requester cannot answer own request (404)", r.status_code == 404, str(r.status_code))
        r = c.post(f"{AUTH}/profiles/me/access-requests/{req.get('id')}/respond", headers=bride, json={"accept": True})
        check("bride approves request", r.status_code == 200 and r.json().get("status") == "approved", str(r.status_code))
        r = c.get(f"{AUTH}/profiles/me/access-requests", headers=groom, params={"direction": "sent"})
        check("groom sees approved in sent", r.status_code == 200 and r.json()[0]["status"] == "approved")

        # --- verification OTP guards --------------------------------------------------
        r = c.post(f"{AUTH}/auth/otp/send", json={"user_id": bride_user["id"], "purpose": "email_verification", "channel": "email"})
        check("otp/send without auth is 401", r.status_code == 401, str(r.status_code))
        r = c.post(f"{AUTH}/auth/otp/send", headers=groom, json={"user_id": bride_user["id"], "purpose": "email_verification", "channel": "email"})
        check("otp/send for another user is 403", r.status_code == 403, str(r.status_code))
        r = c.post(f"{AUTH}/auth/otp/send", headers=bride, json={"user_id": bride_user["id"], "purpose": "email_verification", "channel": "email"})
        check("otp/send for self (200)", r.status_code == 200, f"{r.status_code} {r.text[:100]}")
        r = c.post(f"{AUTH}/auth/otp/verify", headers=bride, json={"user_id": bride_user["id"], "purpose": "email_verification", "code": "000000"})
        check("wrong verification code is 422", r.status_code == 422, str(r.status_code))

    async def db_checks() -> None:
        conn = await connect(AUTH_DB)
        try:
            rows = await conn.fetch("select status, is_primary from profile_photos where profile_id=$1", uuid.UUID(bride_profile_id))
            check("DB profile_photos: 1 approved primary row", len(rows) == 1 and rows[0]["status"] == "approved" and rows[0]["is_primary"])
            row = await conn.fetchrow(
                "select status, kind from profile_access_requests where target_profile_id=$1", uuid.UUID(bride_profile_id)
            )
            check("DB profile_access_requests approved photo row", row is not None and row["status"] == "approved" and row["kind"] == "photo")
            prow = await conn.fetchrow(
                "select about_me, hide_from_community, horoscope_pdf_url, profile_picture_url, last_active_at from profiles where id=$1",
                uuid.UUID(bride_profile_id),
            )
            check("DB profiles about/privacy/media columns", prow is not None and prow["hide_from_community"] and bool(prow["horoscope_pdf_url"])
                  and bool(prow["profile_picture_url"]) and prow["last_active_at"] is not None, str(dict(prow) if prow else None))
            ver = await conn.fetchval("select version_num from alembic_version")
            check("alembic head = 0013_profile_media_privacy", ver == "0013_profile_media_privacy", str(ver))
        finally:
            await conn.close()

    asyncio.run(db_checks())
    print()
    print("RESULT:", "ALL PASS" if not failures else f"{len(failures)} FAILED -> {failures}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
