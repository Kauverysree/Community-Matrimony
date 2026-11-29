"""Setup / cleanup for scripts/e2e_search_interest.mjs (browser test).

    python scripts/e2e_search_interest_fixtures.py setup      # 6 extra approved grooms so bride's search paginates
    python scripts/e2e_search_interest_fixtures.py reset-pair # clear the bride<->groom demo interest between phases
    python scripts/e2e_search_interest_fixtures.py cleanup    # remove everything the browser run created

Run with the auth-service venv python. Leaves the bride/groom demo accounts
as they were before `setup`: no interest between them, and no notifications
or chat conversation created by the run.
"""

import asyncio
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import asyncpg
import httpx

AUTH = "http://localhost:8001/api/v1"
PG = "postgresql://postgres:postgres@localhost:5432"
STATE = Path(__file__).with_name(".e2e_search_interest_state.json")
EXTRA_GROOMS = 6


async def q(db: str, sql: str, *args):
    conn = await asyncpg.connect(f"{PG}/{db}")
    try:
        return await conn.fetch(sql, *args)
    finally:
        await conn.close()


async def demo_ids() -> dict:
    rows = await q("CommunityMatrimony2026", "select profile_code, id, user_id from profiles where profile_code in ('CMBDEMO001','CMGDEMO001')")
    by = {r["profile_code"]: r for r in rows}
    return {"bride": by["CMBDEMO001"], "groom": by["CMGDEMO001"]}


async def pair_rows(ids) -> list:
    return await q(
        "approval_db",
        "select id, status from member_interests where (sender_profile_id=$1 and receiver_profile_id=$2) "
        "or (sender_profile_id=$2 and receiver_profile_id=$1)",
        ids["bride"]["id"], ids["groom"]["id"],
    )


async def reset_pair() -> None:
    ids = await demo_ids()
    await q("approval_db", "delete from member_interests where id = any($1)", [r["id"] for r in await pair_rows(ids)])
    print("demo pair interest cleared")


def setup() -> None:
    ids = asyncio.run(demo_ids())
    existing = asyncio.run(pair_rows(ids))
    if existing:
        sys.exit(f"bride<->groom already have an interest ({existing[0]['status']}); run cleanup/reset-pair first")
    stamp = int(time.time())
    with httpx.Client(timeout=20) as c:
        admin = {"Authorization": "Bearer " + c.post(f"{AUTH}/auth/login", json={"email": "admin", "password": "admin"}).json()["tokens"]["access_token"]}
        for n in range(EXTRA_GROOMS):
            email = f"e2e.groom{n}.{stamp}@example.com"
            r = c.post(f"{AUTH}/auth/register", json={
                "email": email, "phone": f"5{(stamp * 10 + n) % 10**9:09d}", "password": "Smoke1234",
                "full_name": f"E2E Groom {n + 1}", "profile_type": "groom", "date_of_birth": f"199{n}-05-05",
            })
            r.raise_for_status()
            tokens = c.post(f"{AUTH}/auth/login", json={"email": email, "password": "Smoke1234"}).json()["tokens"]
            h = {"Authorization": f"Bearer {tokens['access_token']}"}
            me = c.get(f"{AUTH}/profiles/me", headers=h).json()
            c.patch(f"{AUTH}/profiles/me", headers=h, json={"religion": "Hindu", "state": "Tamil Nadu", "mother_tongue": "Tamil"}).raise_for_status()
            c.patch(f"{AUTH}/profiles/{me['id']}", headers=admin, json={"status": "approved"}).raise_for_status()
    STATE.write_text(json.dumps({"started_at": datetime.now(timezone.utc).isoformat(), "stamp": stamp}))
    print(f"created {EXTRA_GROOMS} approved E2E grooms; state -> {STATE.name}")


async def cleanup() -> None:
    state = json.loads(STATE.read_text()) if STATE.exists() else {"started_at": datetime.now(timezone.utc).isoformat()}
    started = datetime.fromisoformat(state["started_at"])
    ids = await demo_ids()
    await reset_pair()
    users = [ids["bride"]["user_id"], ids["groom"]["user_id"]]
    n = await q("notif_db", "delete from notifications where recipient_id = any($1) and created_at >= $2 returning id", users, started)
    convs = await q(
        "chat_db",
        "select c.id from conversations c where c.created_at >= $2 and "
        "(select count(*) from conversation_participants p where p.conversation_id = c.id and p.user_id = any($1)) = 2",
        users, started,
    )
    conv_ids = [r["id"] for r in convs]
    await q("chat_db", "delete from messages where conversation_id = any($1)", conv_ids)
    await q("chat_db", "delete from conversation_participants where conversation_id = any($1)", conv_ids)
    await q("chat_db", "delete from conversations where id = any($1)", conv_ids)
    extra = await q("CommunityMatrimony2026", "select u.id uid, p.id pid from users u left join profiles p on p.user_id = u.id where u.email like 'e2e.groom%@example.com'")
    pids, uids = [r["pid"] for r in extra if r["pid"]], [r["uid"] for r in extra]
    await q("approval_db", "delete from member_interests where sender_profile_id = any($1) or receiver_profile_id = any($1)", pids)
    await q("notif_db", "delete from notifications where recipient_id = any($1)", uids)
    await q("CommunityMatrimony2026", "delete from profiles where id = any($1)", pids)
    await q("CommunityMatrimony2026", "delete from users where id = any($1)", uids)
    STATE.unlink(missing_ok=True)
    print(f"cleanup: {len(n)} demo notifications, {len(conv_ids)} conversation(s), {len(uids)} E2E grooms removed")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "setup":
        setup()
    elif cmd == "reset-pair":
        asyncio.run(reset_pair())
    elif cmd == "cleanup":
        asyncio.run(cleanup())
    else:
        sys.exit(__doc__)
