"""Member Search + Send Interest (with message) API + DB smoke test.

Run with the auth-service venv python, with auth-service (:8001),
approval-service (:8004) and notifications-service (:8010) running:
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\api_smoke_search_interest.py

Search checks run as the bride/groom demo accounts (read-only). Every
interest is sent between dedicated throwaway profiles registered here, and
everything the run creates (users, profiles, interests, notifications) is
deleted at the end, so the demo accounts are left exactly as they were.
"""

import asyncio
import sys
import time
import uuid

import asyncpg
import httpx
from smoke_config import api, connect

AUTH = api("auth")
APPROVAL = api("approval")
AUTH_DB, APPROVAL_DB, NOTIF_DB = "auth", "approval", "notifications"  # schemas

failures: list[str] = []


def check(label: str, ok: bool, detail: str = "") -> None:
    print(f"[{'PASS' if ok else 'FAIL'}] {label}{(' - ' + detail) if detail else ''}")
    if not ok:
        failures.append(label)


def db(url: str, sql: str, *args):
    async def run():
        conn = await connect(url)
        try:
            return await conn.fetch(sql, *args)
        finally:
            await conn.close()

    return asyncio.run(run())


class Member:
    def __init__(self, c: httpx.Client, headers: dict, user: dict, profile: dict):
        self.c, self.headers, self.user, self.profile = c, headers, user, profile

    @property
    def id(self) -> str:
        return self.profile["id"]

    @property
    def code(self) -> str:
        return self.profile["profile_code"]

    def get(self, path, **params):
        return self.c.get(f"{AUTH}{path}", headers=self.headers, params=params)

    def post(self, path, json=None):
        return self.c.post(f"{AUTH}{path}", headers=self.headers, json=json)

    def search(self, **params):
        r = self.get("/profiles/search", **params)
        assert r.status_code == 200, r.text
        return r.json()

    def mine(self, direction=None):
        r = self.get("/interests/mine", **({"direction": direction} if direction else {}))
        assert r.status_code == 200, r.text
        return r.json()


def login(c, username, password) -> Member:
    r = c.post(f"{AUTH}/auth/login", json={"email": username, "password": password})
    assert r.status_code == 200, r.text
    body = r.json()
    headers = {"Authorization": f"Bearer {body['tokens']['access_token']}"}
    return Member(c, headers, body["user"], c.get(f"{AUTH}/profiles/me", headers=headers).json())


def register(c, admin, *, profile_type, stamp, n, dob, details, approve=True) -> Member:
    email = f"si.{profile_type}{n}.{stamp}@example.com"
    phone = f"{6 if profile_type == 'bride' else 7}{(stamp * 10 + n) % 10**9:09d}"
    r = c.post(f"{AUTH}/auth/register", json={
        "email": email, "phone": phone, "password": "Smoke1234",
        "full_name": f"SI {profile_type.title()} {n} {stamp % 10000}", "profile_type": profile_type, "date_of_birth": dob,
    })
    assert r.status_code == 201, r.text
    member = login(c, email, "Smoke1234")
    # district/place are admin-scope fields a member can't PATCH themselves.
    district = details.pop("district", None)
    r = c.patch(f"{AUTH}/profiles/me", headers=member.headers, json=details)
    assert r.status_code == 200, r.text
    if district:
        db(AUTH_DB, "update profiles set district = $1 where id = $2", district, uuid.UUID(member.id))
    if approve:
        r = c.patch(f"{AUTH}/profiles/{member.id}", headers=admin, json={"status": "approved"})
        assert r.status_code == 200, r.text
    member.profile = c.get(f"{AUTH}/profiles/me", headers=member.headers).json()
    return member


def all_pages(m: Member, **params) -> list[dict]:
    items, page = [], 1
    while True:
        body = m.search(page=page, page_size=48, **params)
        items += body["items"]
        if page * 48 >= body["total"]:
            return items
        page += 1


def notifications(user_id: str, type_: str) -> int:
    return len(db(NOTIF_DB, "select id from notifications where recipient_id = $1 and type = $2", uuid.UUID(user_id), type_))


def main() -> int:
    stamp = int(time.time())
    created: list[Member] = []
    with httpx.Client(timeout=20.0) as c:
        r = c.post(f"{AUTH}/auth/login", json={"email": "admin", "password": "admin"})
        admin = {"Authorization": f"Bearer {r.json()['tokens']['access_token']}"}
        demo_bride, demo_groom = login(c, "bride", "bride"), login(c, "groom", "groom")
        district = f"SIDistrict{stamp}"
        demo_pair = (
            "select id, status, message from member_interests where (sender_profile_id=$1 and receiver_profile_id=$2) "
            "or (sender_profile_id=$2 and receiver_profile_id=$1)"
        )
        demo_before = db(APPROVAL_DB, demo_pair, uuid.UUID(demo_bride.id), uuid.UUID(demo_groom.id))
        try:
            b1 = register(c, admin, profile_type="bride", stamp=stamp, n=1, dob="1997-04-10", details={
                "religion": "Hindu", "caste": "Mudaliar", "state": "Tamil Nadu", "district": district,
                "marital_status": "Never Married", "mother_tongue": "Tamil", "height": "5'3\"", "occupation": "SI Bride Only Job",
            })
            created.append(b1)
            b2 = register(c, admin, profile_type="bride", stamp=stamp, n=2, dob="1998-01-01", details={"religion": "Hindu", "district": district})
            created.append(b2)
            g1 = register(c, admin, profile_type="groom", stamp=stamp, n=1, dob="1993-03-15", details={
                "religion": "Hindu", "caste": "SICaste", "state": "Kerala", "district": district,
                "marital_status": "Never Married", "mother_tongue": "Malayalam", "height": "5'11\" (180 cm)",
                "highest_qualification": "SI MBA", "occupation": "SI Banker", "rasi": "Kumbha", "nakshatra": "Sathayam",
            })
            created.append(g1)
            g2 = register(c, admin, profile_type="groom", stamp=stamp, n=2, dob="1992-01-01", details={"religion": "Hindu"}, approve=False)
            created.append(g2)
            g3 = register(c, admin, profile_type="groom", stamp=stamp, n=3, dob="1990-07-07", details={
                "religion": "Christian", "state": "Karnataka", "district": district, "height": "5'7\"",
            })
            created.append(g3)
            run_checks(c, demo_bride, demo_groom, b1, b2, g1, g2, g3, district)
        finally:
            cleanup(created)
            demo_after = db(APPROVAL_DB, demo_pair, uuid.UUID(demo_bride.id), uuid.UUID(demo_groom.id))
            check("cleanup: demo bride<->groom interest state untouched", [tuple(r) for r in demo_before] == [tuple(r) for r in demo_after])

    print(f"\n{'ALL PASS' if not failures else f'{len(failures)} FAILURE(S)'}")
    for f in failures:
        print("  -", f)
    return 1 if failures else 0


def run_checks(c, demo_bride, demo_groom, b1, b2, g1, g2, g3, district):
    # --- a. opposite type only, approved, never self; profile_type can't be forced
    items = all_pages(demo_bride)
    approved_grooms = db(AUTH_DB, "select count(*) from profiles where profile_type='groom' and status='approved'")[0][0]
    check("a. bride search returns only grooms", items and all(i["profile_type"] == "groom" for i in items), f"{len(items)} items")
    check("a. bride search total == approved grooms in DB", len(items) == approved_grooms, f"{len(items)} vs {approved_grooms}")
    check("a. bride search excludes self", demo_bride.id not in {i["id"] for i in items})
    check("a. unapproved groom never listed", g2.id not in {i["id"] for i in items})
    forced = all_pages(demo_bride, profile_type="bride")
    check("a. ?profile_type=bride is ignored", {i["id"] for i in forced} == {i["id"] for i in items})
    items = all_pages(demo_groom)
    check("a. groom search returns only brides", items and all(i["profile_type"] == "bride" for i in items), f"{len(items)} items")
    check("a. groom search excludes self", demo_groom.id not in {i["id"] for i in items})

    # --- b. filters narrow correctly
    def ids(**params):
        return {i["id"] for i in all_pages(b1, **params)}, all_pages(b1, **params)

    for label, params, field, expected in [
        ("religion", {"religion": "hindu"}, "religion", "Hindu"),
        ("state", {"state": "Kerala"}, "state", "Kerala"),
        ("district", {"district": district}, "district", district),
        ("city alias", {"city": district}, "district", district),
        ("mother tongue", {"mother_tongue": "Malayalam"}, "mother_tongue", "Malayalam"),
        ("marital status", {"marital_status": "Never Married"}, "marital_status", "Never Married"),
        ("caste", {"caste": "SICaste"}, "caste", "SICaste"),
        ("education", {"education": "SI MBA"}, "highest_qualification", "SI MBA"),
        ("occupation", {"occupation": "SI Banker"}, "occupation", "SI Banker"),
        ("rasi", {"rasi": "Kumbha"}, "rasi", "Kumbha"),
        ("nakshatra", {"nakshatra": "Sathayam"}, "nakshatra", "Sathayam"),
    ]:
        got_ids, got = ids(**params)
        ok = g1.id in got_ids and all((i[field] or "").lower() == expected.lower() for i in got)
        check(f"b. filter {label} narrows + includes match", ok, f"{len(got)} result(s)")
    got_ids, got = ids(age_min=30, age_max=34)
    check("b. age 30-34 includes 33yo, all within range", g1.id in got_ids and g3.id not in got_ids and all(30 <= i["age"] <= 34 for i in got))
    got_ids, _ = ids(height_min=178)
    check("b. height >= 178cm includes 180cm, excludes 5'7\"", g1.id in got_ids and g3.id not in got_ids)
    got_ids, _ = ids(height_max=172)
    check("b. height <= 172cm includes 5'7\" (170cm), excludes 180cm", g3.id in got_ids and g1.id not in got_ids)
    got_ids, _ = ids(district=district, religion="Christian")
    check("b. combined filters AND together", got_ids == {g3.id}, str(len(got_ids)))

    full = b1.search(page=1, page_size=48, sort="newest")
    p1, p2 = b1.search(page=1, page_size=2, sort="newest"), b1.search(page=2, page_size=2, sort="newest")
    check("b. pagination total stable across pages", p1["total"] == p2["total"] == full["total"])
    check("b. pagination page size + page number echoed", len(p1["items"]) == 2 and p1["page"] == 1 and p2["page"] == 2 and p2["page_size"] == 2)
    check("b. pages are the right slices", [i["id"] for i in p1["items"] + p2["items"]] == [i["id"] for i in full["items"][:4]])
    email_part, phone = g1.profile["email"].split("@")[0], g1.profile["mobile_number"]
    check("b. keyword never matches email", b1.search(keyword=email_part)["total"] == 0)
    check("b. keyword never matches phone", b1.search(keyword=phone)["total"] == 0)
    check("b. keyword matches name", g1.id in {i["id"] for i in b1.search(keyword=g1.profile["name"])["items"]})
    check("b. keyword matches occupation", g1.id in {i["id"] for i in b1.search(keyword="banker")["items"]})
    r = b1.get("/profiles/browse", search=email_part)
    check("b. /profiles/browse?search= no longer matches email", r.status_code == 200 and r.json() == [], r.text[:120])
    r = b1.get("/profiles/browse", search=phone)
    check("b. /profiles/browse?search= no longer matches phone", r.status_code == 200 and r.json() == [], r.text[:120])

    opts = b1.get("/profiles/search/options").json()
    check("b. options come from visible profiles", "Kerala" in opts["state"] and "SICaste" in opts["caste"] and "Sathayam" in opts["nakshatra"])
    check("b. options exclude values only same-type profiles have", "SI Bride Only Job" not in opts["occupation"])

    # --- c. profile code
    check("c. opposite-type code -> 1", [i["id"] for i in b1.search(profile_code=g1.code)["items"]] == [g1.id])
    check("c. code is case-insensitive", b1.search(profile_code=g1.code.lower())["total"] == 1)
    check("c. same-type code -> 0", b1.search(profile_code=b2.code)["total"] == 0)
    check("c. own code -> 0", b1.search(profile_code=b1.code)["total"] == 0)
    check("c. unapproved code -> 0", b1.search(profile_code=g2.code)["total"] == 0)

    # --- d. send with default / custom / too long message
    default = b1.get("/interests/default-message").json()["message"]
    r = b1.post(f"/profiles/{g1.id}/interest")
    check("d. send with no body -> 201", r.status_code == 201, r.text[:200])
    i1 = r.json()
    check("d. empty message stored as server default", i1.get("message") == default)
    stored = db(APPROVAL_DB, "select message from member_interests where id=$1", uuid.UUID(i1["id"]))[0][0]
    check("d. default message persisted in the approval schema", stored == default)
    r = b1.post(f"/profiles/{g3.id}/interest", json={"message": "x" * 501})
    check("d. 501-char message -> 422", r.status_code == 422, str(r.status_code))
    custom = "  Hello! I liked your profile — let's talk.  "
    r = b1.post(f"/profiles/{g3.id}/interest", json={"message": custom})
    check("d. custom message -> 201", r.status_code == 201, r.text[:200])
    i3 = r.json()
    stored = db(APPROVAL_DB, "select message from member_interests where id=$1", uuid.UUID(i3["id"]))[0][0]
    check("d. custom message stored exactly (trimmed)", stored == custom.strip(), repr(stored))
    r = b1.post(f"/profiles/{g2.id}/interest", json={"message": "   "})
    check("e. unapproved target -> 4xx", 400 <= r.status_code < 500, str(r.status_code))

    # --- e. duplicates + invalid targets
    r = b1.post(f"/profiles/{g1.id}/interest", json={"message": "again"})
    check("e. re-send while pending -> 409", r.status_code == 409, r.text[:160])
    r = g1.post(f"/profiles/{b1.id}/interest")
    check("e. reverse send while pending -> 409", r.status_code == 409, r.text[:160])
    for label, target in (("same-type", b2.id), ("own profile", b1.id)):
        r = b1.post(f"/profiles/{target}/interest")
        check(f"e. {label} target -> 4xx", 400 <= r.status_code < 500, f"{r.status_code} {r.text[:120]}")

    # --- f. both sides see it with message + card
    received = g1.mine("received")
    row = next((x for x in received if x["id"] == i1["id"]), None)
    check("f. receiver's received list has it", row is not None)
    check("f. ...with the message", row and row["message"] == default)
    check("f. ...with sender card data", row and row["other"]["name"] == b1.profile["name"] and row["other"]["profile_code"] == b1.code
          and row["other"]["age"] is not None and row["direction"] == "received")
    sent = b1.mine("sent")
    check("f. sender's sent list has both", {i1["id"], i3["id"]} <= {x["id"] for x in sent})
    check("f. sent list direction", all(x["direction"] == "sent" for x in sent))
    hit = b1.search(profile_code=g1.code)["items"][0]
    check("f. search card shows pending/sent", hit["interest_status"] == "pending" and hit["interest_direction"] == "sent")
    hit = g1.search(profile_code=b1.code)["items"][0]
    check("f. receiver's search card shows pending/received", hit["interest_status"] == "pending" and hit["interest_direction"] == "received")

    # --- i. withdraw rules (on the custom-message interest to g3)
    r = g3.post(f"/interests/{i3['id']}/withdraw")
    check("i. receiver cannot withdraw -> 403", r.status_code == 403, r.text[:160])
    r = b1.post(f"/interests/{i3['id']}/withdraw")
    check("i. sender withdraws pending -> 200 withdrawn", r.status_code == 200 and r.json()["status"] == "withdrawn", r.text[:160])
    r = b1.post(f"/interests/{i3['id']}/withdraw")
    check("i. withdraw again -> 409", r.status_code == 409, r.text[:160])
    r = b1.post(f"/profiles/{g3.id}/interest", json={"message": "Trying again"})
    check("i. re-send after withdraw -> pending, same row", r.status_code == 201 and r.json()["id"] == i3["id"] and r.json()["status"] == "pending", r.text[:160])

    # --- g. accept
    r = g1.post(f"/interests/{i1['id']}/accept")
    check("g. receiver accepts -> accepted", r.status_code == 200 and r.json()["status"] == "accepted", r.text[:160])
    r = b1.post(f"/interests/{i1['id']}/withdraw")
    check("i. cannot withdraw an accepted interest -> 409", r.status_code == 409, r.text[:160])
    check("g. accepted on sender side", next(x for x in b1.mine() if x["id"] == i1["id"])["status"] == "accepted")
    check("g. accepted on receiver side", next(x for x in g1.mine() if x["id"] == i1["id"])["status"] == "accepted")
    hit = b1.search(profile_code=g1.code)["items"][0]
    check("g. bride search shows interest_status=accepted + user_id", hit["interest_status"] == "accepted" and hit["user_id"] == g1.user["id"])
    v1, v2 = b1.get(f"/profiles/{g1.id}/browse").json(), g1.get(f"/profiles/{b1.id}/browse").json()
    check("g. profile unlocked for sender", v1["locked"] is False and v1["mobile_number"] == g1.profile["mobile_number"])
    check("g. profile unlocked for receiver", v2["locked"] is False and v2["email"] == b1.profile["email"])
    r = b1.post(f"/profiles/{g1.id}/interest")
    check("e. send while accepted -> 409", r.status_code == 409, r.text[:160])

    # --- h. decline + re-send (new pair: g3 -> b2)
    r = g3.post(f"/profiles/{b2.id}/interest")
    check("h. groom -> bride send -> 201", r.status_code == 201, r.text[:160])
    ih = r.json()
    r = b2.post(f"/interests/{ih['id']}/decline")
    check("h. bride declines -> declined", r.status_code == 200 and r.json()["status"] == "declined", r.text[:160])
    check("h. groom sees Declined", next(x for x in g3.mine("sent") if x["id"] == ih["id"])["status"] == "declined")
    r = g3.post(f"/profiles/{b2.id}/interest", json={"message": "Second try"})
    check("h. groom can re-send after decline -> pending", r.status_code == 201 and r.json()["status"] == "pending", r.text[:160])
    rows = db(APPROVAL_DB, "select id, status, message from member_interests where (sender_profile_id=$1 and receiver_profile_id=$2) "
              "or (sender_profile_id=$2 and receiver_profile_id=$1)", uuid.UUID(g3.id), uuid.UUID(b2.id))
    check("h. still exactly one row for the pair", len(rows) == 1 and rows[0]["status"] == "pending" and rows[0]["message"] == "Second try", str(rows))
    b2.post(f"/interests/{ih['id']}/decline")
    r = b2.post(f"/profiles/{g3.id}/interest", json={"message": "Actually, yes"})
    check("h. the decliner can send the other way -> same row, flipped", r.status_code == 201 and r.json()["id"] == ih["id"]
          and r.json()["sender_profile_id"] == b2.id, r.text[:160])

    # --- j. forgery against approval-service directly
    r = c.post(f"{APPROVAL}/interests", headers=b1.headers, json={
        "sender_profile_id": g1.id, "sender_user_id": g1.user["id"],
        "receiver_profile_id": b2.id, "receiver_user_id": b2.user["id"], "message": "forged",
    })
    check("j. forged sender_user_id -> 403", r.status_code == 403, f"{r.status_code} {r.text[:120]}")
    r = c.get(f"{APPROVAL}/interests", headers=b1.headers, params={"profile_id": g3.id})
    check("j. list someone else's interests -> 403", r.status_code == 403, f"{r.status_code} {r.text[:120]}")
    r = c.get(f"{APPROVAL}/interests", headers=b1.headers, params={"profile_id": b1.id})
    check("j. list own interests -> 200", r.status_code == 200)
    r = c.get(f"{APPROVAL}/interests/status", headers=b1.headers, params={"a": g3.id, "b": b2.id})
    check("j. status of someone else's pair -> 403", r.status_code == 403, f"{r.status_code}")

    # --- k. notifications
    check("k. receiver notified on send", notifications(g1.user["id"], "interest_received") >= 1)
    check("k. sender notified on accept", notifications(b1.user["id"], "interest_accepted") >= 1)
    check("k. sender notified on decline", notifications(g3.user["id"], "interest_declined") >= 1)
    r = g1.c.get(f"{api('notifications')}/notifications/me", headers=g1.headers)
    check("k. in-app feed (/notifications/me) shows it", r.status_code == 200 and any(
        n["type"] == "interest_received" and b1.profile["name"] in n["message"] for n in r.json()), r.text[:160])


def cleanup(members: list[Member]) -> None:
    profile_ids = [uuid.UUID(m.id) for m in members]
    user_ids = [uuid.UUID(m.user["id"]) for m in members]
    db(APPROVAL_DB, "delete from member_interests where sender_profile_id = any($1) or receiver_profile_id = any($1)", profile_ids)
    db(NOTIF_DB, "delete from notifications where recipient_id = any($1)", user_ids)
    db(AUTH_DB, "delete from profiles where id = any($1)", profile_ids)
    db(AUTH_DB, "delete from users where id = any($1)", user_ids)
    left = db(AUTH_DB, "select count(*) from profiles where id = any($1)", profile_ids)[0][0]
    check(f"cleanup: removed {len(members)} test members and their interests/notifications", left == 0)


if __name__ == "__main__":
    sys.exit(main())
