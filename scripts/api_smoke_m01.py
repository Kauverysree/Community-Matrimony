"""Module 01 (Authentication) API + DB smoke test.

Run with the auth-service venv python (httpx + asyncpg are installed there):
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\api_smoke_m01.py

Exercises the real running services on localhost — nothing is mocked:
  register (bride) -> login by email -> login by mobile -> /auth/me ->
  /profiles/me -> OTP login request -> forgot password -> register-admin is
  404 -> DB rows exist in auth DB (users/profiles) and notif DB (notifications).
Exit code 0 only if every check passes.
"""

import asyncio
import json
import sys
import time
import uuid

import asyncpg
import httpx
from smoke_config import api, connect

AUTH = api("auth")
AUTH_DB = "auth"  # schema
NOTIF_DB = "notifications"  # schema

failures: list[str] = []


def check(label: str, ok: bool, detail: str = "") -> None:
    print(f"[{'PASS' if ok else 'FAIL'}] {label}{(' - ' + detail) if detail else ''}")
    if not ok:
        failures.append(label)


def main() -> int:
    stamp = int(time.time())
    email = f"smoke.bride.{stamp}@example.com"
    phone = f"9{stamp % 10**9:09d}"  # 10 digits starting with 9
    password = "Smoke1234"

    with httpx.Client(timeout=15.0) as c:
        # --- register -------------------------------------------------------
        r = c.post(f"{AUTH}/auth/register", json={
            "email": email, "phone": phone, "password": password,
            "full_name": "Smoke Test Bride", "profile_type": "bride", "date_of_birth": "1996-05-14",
        })
        check("register member (201)", r.status_code == 201, f"{r.status_code} {r.text[:200]}")
        user = r.json() if r.status_code == 201 else {}
        user_id = user.get("id")
        check("register returns role user", "user" in user.get("roles", []), str(user.get("roles")))

        # underage must be rejected
        r = c.post(f"{AUTH}/auth/register", json={
            "email": f"minor.{stamp}@example.com", "phone": f"8{stamp % 10**9:09d}", "password": password,
            "full_name": "Too Young", "profile_type": "groom", "date_of_birth": "2015-01-01",
        })
        check("register under-18 rejected (422)", r.status_code == 422, str(r.status_code))

        # duplicate email
        r = c.post(f"{AUTH}/auth/register", json={"email": email, "password": password})
        check("duplicate email rejected (409)", r.status_code == 409, str(r.status_code))

        # --- login by email / by phone --------------------------------------
        r = c.post(f"{AUTH}/auth/login", json={"email": email, "password": password})
        check("login by email (200)", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
        tokens = r.json().get("tokens", {}) if r.status_code == 200 else {}
        access = tokens.get("access_token")

        r = c.post(f"{AUTH}/auth/login", json={"email": phone, "password": password})
        check("login by mobile number (200)", r.status_code == 200, f"{r.status_code} {r.text[:200]}")

        r = c.post(f"{AUTH}/auth/login", json={"email": email, "password": "wrong-pass-1"})
        check("wrong password rejected (401)", r.status_code == 401, str(r.status_code))

        headers = {"Authorization": f"Bearer {access}"} if access else {}
        r = c.get(f"{AUTH}/auth/me", headers=headers)
        check("/auth/me (200)", r.status_code == 200 and r.json().get("email") == email, str(r.status_code))
        check("/auth/me carries full_name", r.status_code == 200 and r.json().get("full_name") == "Smoke Test Bride")

        r = c.get(f"{AUTH}/profiles/me", headers=headers)
        ok = r.status_code == 200
        prof = r.json() if ok else {}
        check("/profiles/me (200)", ok, f"{r.status_code} {r.text[:200]}")
        check("profile is bride + pending_approval",
              prof.get("profile_type") == "bride" and prof.get("status") == "pending_approval",
              f"{prof.get('profile_type')}/{prof.get('status')}")
        check("profile_code starts with CMB", str(prof.get("profile_code", "")).startswith("CMB"), str(prof.get("profile_code")))
        profile_id = prof.get("id")

        # --- refresh token ----------------------------------------------------
        r = c.post(f"{AUTH}/auth/refresh-token", json={"refresh_token": tokens.get("refresh_token")})
        check("refresh-token (200)", r.status_code == 200, str(r.status_code))

        # --- OTP login request + forgot password (generic responses) ---------
        r = c.post(f"{AUTH}/auth/otp/login/request", json={"identifier": phone})
        check("otp login request by mobile (200)", r.status_code == 200, f"{r.status_code} {r.text[:120]}")
        r = c.post(f"{AUTH}/auth/password/forgot", json={"email": email})
        check("forgot password (200)", r.status_code == 200, f"{r.status_code} {r.text[:120]}")

        # --- demo admin registration must be closed ---------------------------
        r = c.post(f"{AUTH}/auth/register-admin", json={"email": f"evil.{stamp}@example.com", "password": password})
        check("register-admin closed (404)", r.status_code == 404, str(r.status_code))

    # give the BackgroundTasks a moment to reach notifications-service
    time.sleep(1.5)

    async def db_checks() -> None:
        conn = await connect(AUTH_DB)
        try:
            row = await conn.fetchrow("select id, phone, full_name from users where email=$1", email)
            check("DB users row exists", row is not None)
            check("DB users.phone stored normalised", row is not None and row["phone"] == phone, str(row and row["phone"]))
            prow = await conn.fetchrow(
                "select profile_type, status, user_id, created_by from profiles where id=$1",
                uuid.UUID(profile_id) if profile_id else uuid.uuid4(),
            )
            check("DB profiles row exists", prow is not None)
            check("DB profiles.user_id = owner", prow is not None and str(prow["user_id"]) == user_id)
        finally:
            await conn.close()

        conn = await connect(NOTIF_DB)
        try:
            rows = await conn.fetch(
                "select type, subject, status, extra from notifications where recipient_id=$1 order by created_at",
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
            )
            purposes = sorted({(json.loads(r["extra"]) if isinstance(r["extra"], str) else r["extra"] or {}).get("purpose") for r in rows})
            check("DB notif rows for OTP + password reset", {"login", "password_reset"} <= set(purposes), str(purposes))
            leaked = [r for r in rows if any(tok in (r["subject"] or "") + r["status"] for tok in ("token=",))]
            check("no reset token stored in notification rows", not leaked)
        finally:
            await conn.close()

    asyncio.run(db_checks())

    print()
    print("RESULT:", "ALL PASS" if not failures else f"{len(failures)} FAILED -> {failures}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
