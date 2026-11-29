"""Reset the Community Matrimony databases to a clean state.

Keeps
  * master / configuration tables (see RULES below)
  * four logins: superadmin, admin, bride, groom
  * the bride and groom profiles linked to those two logins (with their photos)

Removes everything else: every other user and profile, interests, approvals,
chats, notifications, documents, payments, subscriptions, reports, CMS pages,
ads, success stories, support tickets, audit logs, OTPs and sessions.

Usage (from the repo root, with the auth-service venv):
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\reset_data.py            preview, then asks before deleting
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\reset_data.py --preview  preview only, deletes nothing
    services\\auth-service\\venv\\Scripts\\python.exe scripts\\reset_data.py --yes      delete without asking

Every row that is deleted is first written to backups/reset_<timestamp>/ as JSON.
Each database is changed inside one transaction: it is fully cleaned or not touched.
Tables this script does not know are never touched; they are listed as UNKNOWN.
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

import asyncpg

ROOT = Path(__file__).resolve().parent.parent
SERVICES_DIR = ROOT / "services"
LOG_PATH = ROOT / "logs" / "reset_data.log"

# Logins that survive the reset (users.email in auth-service).
KEEP_ADMIN_LOGINS = ["superadmin", "admin"]
KEEP_MEMBER_LOGINS = ["bride", "groom"]

ALWAYS_KEEP = {"alembic_version"}

# service -> (database name used when the service has no .env, rules)
#   keep     : master / configuration tables, never touched
#   clear    : emptied completely
#   keep_all : every table in this database is master data
# auth-service has extra row-level rules, see auth_statements().
RULES: dict[str, dict] = {
    "auth-service": {
        "db": "CommunityMatrimony2026",
        "keep": {"roles", "permissions", "role_permissions", "communities", "sub_communities", "master_list_items"},
        "clear": {"otp", "password_reset", "refresh_tokens", "audit_logs", "profile_views", "profile_access_requests"},
    },
    "master-data-service": {"db": "master_db", "keep_all": True},
    "bride-service": {"db": "bride_db", "clear": {"bride_profiles", "partner_preferences", "profile_hobbies", "profile_interests"}},
    "groom-service": {"db": "groom_db", "clear": {"groom_profiles", "partner_preferences", "profile_hobbies", "profile_interests"}},
    "approval-service": {"db": "approval_db", "clear": {"member_interests", "approval_queues", "approval_history"}},
    "documents-service": {"db": "documents_db", "clear": {"documents", "storage_quota"}},
    "horoscope-service": {
        "db": "horoscope_db",
        "keep": {"rasi_data", "nakshatra_data", "horoscope_templates"},
        "clear": {"horoscope_compatibility", "horoscope_template_audit"},
    },
    "success-service": {"db": "success_db", "clear": {"matches", "success_stories"}},
    "reports-service": {"db": "reports_db", "clear": {"daily_stats", "revenue_reports", "user_engagement"}},
    "notifications-service": {"db": "notif_db", "clear": {"notifications", "push_devices"}},
    "cms-service": {"db": "cms_db", "clear": {"pages", "blog_posts"}},
    "ads-service": {"db": "ads_db", "clear": {"advertisements"}},
    "settings-service": {"db": "settings_db", "keep": {"settings"}},
    "community-admin-service": {"db": "community_db"},  # community_assignments: row-level rule
    "roles-permissions-service": {"db": "roles_db", "keep": {"roles"}},  # role_assignments: row-level rule
    "audit-logs-service": {"db": "audit_db", "clear": {"audit_logs"}},
    "support-ticket-service": {"db": "support_db", "clear": {"support_tickets"}},
    "revenue-service": {
        "db": "revenue_db",
        "keep": {"subscription_plans"},
        "clear": {"subscriptions", "payments", "payment_events", "invoices"},
    },
    "chat-service": {"db": "chat_db", "clear": {"messages", "conversations", "conversation_participants"}},
}

_log_lines: list[str] = []


def say(text: str = "") -> None:
    print(text)
    _log_lines.append(text)


def flush_log() -> None:
    try:
        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        LOG_PATH.write_text("\n".join(_log_lines) + "\n", encoding="utf-8")
    except OSError as exc:
        print(f"(could not write {LOG_PATH}: {exc})")


def read_env(service: str) -> dict[str, str]:
    values: dict[str, str] = {}
    path = SERVICES_DIR / service / ".env"
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def dsn_for(service: str, default_db: str) -> str:
    url = read_env(service).get("DATABASE_URL")
    if not url:
        url = f"postgresql://postgres:postgres@localhost:5432/{default_db}"
    scheme, _, rest = url.partition("://")
    return "postgresql://" + rest if scheme.startswith("postgres") else url


def label(dsn: str) -> str:
    parts = urlsplit(dsn)
    return f"{parts.hostname}:{parts.port or 5432}{parts.path}"


def group_databases() -> dict[str, dict]:
    """Services may share one database, so rules are merged per DSN. Keep wins over clear."""
    groups: dict[str, dict] = {}
    for service, rule in RULES.items():
        dsn = dsn_for(service, rule["db"])
        group = groups.setdefault(dsn, {"services": [], "keep": set(ALWAYS_KEEP), "clear": set(), "keep_all": False})
        group["services"].append(service)
        group["keep"] |= rule.get("keep", set())
        group["clear"] |= rule.get("clear", set())
        group["keep_all"] = group["keep_all"] or rule.get("keep_all", False)
    for group in groups.values():
        group["clear"] -= group["keep"]
    return groups


async def list_tables(conn: asyncpg.Connection) -> list[str]:
    rows = await conn.fetch("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
    return [r["tablename"] for r in rows]


async def columns(conn: asyncpg.Connection, table: str) -> set[str]:
    rows = await conn.fetch(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", table
    )
    return {r["column_name"] for r in rows}


def q(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


async def load_kept_identities(auth_dsn: str) -> dict:
    conn = await asyncpg.connect(auth_dsn)
    try:
        wanted = KEEP_ADMIN_LOGINS + KEEP_MEMBER_LOGINS
        users = await conn.fetch("SELECT id, email FROM users WHERE email = ANY($1::text[])", wanted)
        by_email = {u["email"]: u["id"] for u in users}
        member_ids = [by_email[e] for e in KEEP_MEMBER_LOGINS if e in by_email]
        profiles = await conn.fetch(
            "SELECT id, user_id, profile_code, profile_type, name, status FROM profiles WHERE user_id = ANY($1::uuid[])",
            member_ids,
        )
        return {
            "by_email": by_email,
            "user_ids": list(by_email.values()),
            "admin_ids": [by_email[e] for e in KEEP_ADMIN_LOGINS if e in by_email],
            "profiles": profiles,
            "profile_ids": [p["id"] for p in profiles],
            "missing": [e for e in wanted if e not in by_email],
        }
    finally:
        await conn.close()


async def build_statements(conn: asyncpg.Connection, group: dict, kept: dict) -> tuple[list[dict], list[str], list[str]]:
    """Returns (statements, kept_tables, unknown_tables). A statement deletes rows
    from one table; `where` is None for a full clear."""
    tables = await list_tables(conn)
    statements: list[dict] = []
    kept_tables: list[str] = []
    unknown: list[str] = []
    services = set(group["services"])
    is_auth = "auth-service" in services

    row_rules: dict[str, tuple[str, list]] = {}
    if is_auth:
        row_rules.update(
            {
                "users": ("NOT (id = ANY($1::uuid[]))", [kept["user_ids"]]),
                "user_roles": ("NOT (user_id = ANY($1::uuid[]))", [kept["user_ids"]]),
                "profiles": ("NOT (id = ANY($1::uuid[]))", [kept["profile_ids"]]),
                "profile_photos": ("NOT (profile_id = ANY($1::uuid[]))", [kept["profile_ids"]]),
                "media_assets": ("profile_id IS NULL OR NOT (profile_id = ANY($1::uuid[]))", [kept["profile_ids"]]),
            }
        )
    if "roles-permissions-service" in services:
        row_rules["role_assignments"] = ("NOT (user_id = ANY($1::uuid[]))", [kept["user_ids"]])
    if "community-admin-service" in services:
        row_rules["community_assignments"] = ("NOT (admin_id = ANY($1::uuid[]))", [kept["admin_ids"]])

    for table in tables:
        if group["keep_all"] and table not in group["clear"] and table not in row_rules:
            kept_tables.append(table)
        elif table in row_rules:
            where, args = row_rules[table]
            statements.append({"table": table, "where": where, "args": args})
        elif table in group["keep"]:
            kept_tables.append(table)
        elif table in group["clear"]:
            statements.append({"table": table, "where": None, "args": []})
        else:
            unknown.append(table)

    for st in statements:
        where = f" WHERE {st['where']}" if st["where"] else ""
        st["total"] = await conn.fetchval(f"SELECT count(*) FROM {q(st['table'])}")
        st["doomed"] = await conn.fetchval(f"SELECT count(*) FROM {q(st['table'])}{where}", *st["args"])
    return statements, kept_tables, unknown


async def backup_rows(conn: asyncpg.Connection, st: dict, folder: Path, db_name: str) -> None:
    if not st["doomed"]:
        return
    where = f" WHERE {st['where']}" if st["where"] else ""
    rows = await conn.fetch(f"SELECT * FROM {q(st['table'])}{where}", *st["args"])
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"{db_name}.{st['table']}.json"
    target.write_text(json.dumps([dict(r) for r in rows], default=str, ensure_ascii=False, indent=1), encoding="utf-8")


async def detach_survivors(conn: asyncpg.Connection, blocked: list[dict], statements: list[dict]) -> None:
    """Called only when deletes are stuck. Rows that stay may point at rows that go (for example a kept profile whose
    created_by is a deleted admin). Where that foreign-key column allows NULL it
    is set to NULL, so the delete is not blocked. Columns that do not allow NULL
    are left alone: the delete then fails and the whole database is rolled back."""
    fully_cleared = {st["table"] for st in statements if st["where"] is None}
    for st in blocked:
        refs = await conn.fetch(
            """
            SELECT child.relname AS child, a.attname AS col, af.attname AS parent_col
            FROM pg_constraint c
            JOIN pg_class child ON child.oid = c.conrelid
            JOIN pg_class parent ON parent.oid = c.confrelid
            JOIN pg_namespace n ON n.oid = parent.relnamespace AND n.nspname = 'public'
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
            JOIN pg_attribute af ON af.attrelid = c.confrelid AND af.attnum = c.confkey[1]
            WHERE c.contype = 'f' AND parent.relname = $1
              AND array_length(c.conkey, 1) = 1 AND NOT a.attnotnull
            """,
            st["table"],
        )
        where = f" WHERE {st['where']}" if st["where"] else ""
        for ref in refs:
            if ref["child"] in fully_cleared:
                continue
            await conn.execute(
                f"UPDATE {q(ref['child'])} SET {q(ref['col'])} = NULL WHERE {q(ref['col'])} IN "
                f"(SELECT {q(ref['parent_col'])} FROM {q(st['table'])}{where})",
                *st["args"],
            )


async def run_deletes(conn: asyncpg.Connection, statements: list[dict]) -> None:
    """Deletes in whatever order the foreign keys allow: a statement that fails
    on a foreign key is retried after the others (each attempt in a savepoint).
    If the remaining ones are blocked only by rows that stay, those rows are
    detached once (see detach_survivors) and the deletes are tried again."""
    pending = [st for st in statements if st["doomed"]]
    detached = False
    while pending:
        retry: list[dict] = []
        last_error: Exception | None = None
        for st in pending:
            where = f" WHERE {st['where']}" if st["where"] else ""
            try:
                async with conn.transaction():
                    await conn.execute(f"DELETE FROM {q(st['table'])}{where}", *st["args"])
            except asyncpg.ForeignKeyViolationError as exc:
                retry.append(st)
                last_error = exc
        if len(retry) == len(pending):
            if detached:
                raise RuntimeError(f"foreign key blocks deleting from {[s['table'] for s in retry]}: {last_error}")
            await detach_survivors(conn, retry, statements)
            detached = True
        pending = retry


def report(statements: list[dict], kept_tables: list[str], unknown: list[str]) -> None:
    say(f"  {'table':<28}{'rows now':>10}{'delete':>10}{'keep':>10}   action")
    for st in statements:
        action = "clear" if st["where"] is None else "keep selected rows"
        say(f"  {st['table']:<28}{st['total']:>10}{st['doomed']:>10}{st['total'] - st['doomed']:>10}   {action}")
    if kept_tables:
        say(f"  kept untouched (master/config): {', '.join(kept_tables)}")
    if unknown:
        say(f"  UNKNOWN tables, NOT touched: {', '.join(unknown)}")


def flush_redis() -> None:
    urls = set()
    for service in RULES:
        url = read_env(service).get("REDIS_URL")
        if url:
            urls.add(url)
    if not urls:
        say("Redis: no REDIS_URL found in any .env, skipped")
        return
    try:
        import redis  # type: ignore
    except ImportError:
        say("Redis: python package 'redis' not installed in this venv, cache NOT flushed")
        return
    for url in sorted(urls):
        target = url.split("@")[-1]
        try:
            client = redis.Redis.from_url(url, socket_connect_timeout=3)
            client.flushdb()
            client.close()
            say(f"Redis: flushed {target}")
        except Exception as exc:  # noqa: BLE001 - cache flush is best effort
            say(f"Redis: could not flush {target} ({exc.__class__.__name__})")


async def main() -> int:
    preview_only = "--preview" in sys.argv
    assume_yes = "--yes" in sys.argv
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    say(f"Community Matrimony data reset - {datetime.now():%Y-%m-%d %H:%M:%S}")
    say(f"mode: {'PREVIEW ONLY' if preview_only else 'preview, then delete after confirmation'}")
    say()

    groups = group_databases()
    auth_dsn = dsn_for("auth-service", RULES["auth-service"]["db"])
    try:
        kept = await load_kept_identities(auth_dsn)
    except (OSError, asyncpg.PostgresError) as exc:
        say(f"STOP: cannot read the auth-service database {label(auth_dsn)}: {exc}")
        say("Is PostgreSQL running? Nothing was changed.")
        return 2

    say("Logins that will be kept:")
    for email, user_id in kept["by_email"].items():
        say(f"  {email:<12} {user_id}")
    say("Profiles that will be kept:")
    for p in kept["profiles"]:
        say(f"  {p['profile_code']}  {p['profile_type']:<6} {p['name']}  status={p['status']}")
    kept_types = sorted(p["profile_type"] for p in kept["profiles"])
    problems = []
    if kept["missing"]:
        problems.append(f"login(s) not found: {', '.join(kept['missing'])}")
    if kept_types != ["bride", "groom"]:
        problems.append(f"expected one bride and one groom profile, found: {kept_types or 'none'}")
    if problems:
        say()
        for problem in problems:
            say(f"STOP: {problem}")
        say("Start auth-service once (it creates these logins and profiles), then run this again.")
        say("Nothing was changed.")
        return 2
    say()

    plans: list[dict] = []
    unreachable: list[str] = []
    total_doomed = 0
    for dsn, group in groups.items():
        say(f"[{label(dsn)}]  used by: {', '.join(group['services'])}")
        try:
            conn = await asyncpg.connect(dsn)
        except (OSError, asyncpg.PostgresError) as exc:
            say(f"  NOT REACHABLE, skipped: {exc}")
            unreachable.append(label(dsn))
            say()
            continue
        try:
            statements, kept_tables, unknown = await build_statements(conn, group, kept)
        finally:
            await conn.close()
        report(statements, kept_tables, unknown)
        doomed = sum(st["doomed"] for st in statements)
        total_doomed += doomed
        plans.append({"dsn": dsn, "group": group, "doomed": doomed})
        say()

    say(f"Rows to delete in total: {total_doomed}")
    if unreachable:
        say(f"Databases that could not be reached: {', '.join(unreachable)}")
    if preview_only:
        say("Preview only. Nothing was changed.")
        return 0
    if total_doomed == 0:
        say("Nothing to delete. The databases are already clean.")
        flush_redis()
        return 0

    if not assume_yes:
        flush_log()
        answer = input("\nType YES (capital letters) to delete these rows permanently: ").strip()
        if answer != "YES":
            say("Cancelled. Nothing was changed.")
            return 1

    backup_dir = ROOT / "backups" / f"reset_{stamp}"
    failures: list[str] = []
    for plan in plans:
        if not plan["doomed"]:
            continue
        dsn = plan["dsn"]
        db_name = urlsplit(dsn).path.lstrip("/")
        conn = await asyncpg.connect(dsn)
        try:
            async with conn.transaction():
                statements, _, _ = await build_statements(conn, plan["group"], kept)
                for st in statements:
                    await backup_rows(conn, st, backup_dir, db_name)
                await run_deletes(conn, statements)
            say(f"cleaned  {label(dsn)}")
        except Exception as exc:  # noqa: BLE001 - report and continue with the next database
            failures.append(label(dsn))
            say(f"FAILED   {label(dsn)}: {exc}  (this database was rolled back, unchanged)")
        finally:
            await conn.close()
    say(f"Backup of deleted rows: {backup_dir}")
    flush_redis()

    say()
    say("Verification (fresh counts after the reset):")
    leftover = 0
    for plan in plans:
        conn = await asyncpg.connect(plan["dsn"])
        try:
            statements, _, _ = await build_statements(conn, plan["group"], kept)
        finally:
            await conn.close()
        for st in statements:
            leftover += st["doomed"]
            if st["doomed"] or st["total"]:
                say(f"  {label(plan['dsn'])}  {st['table']:<26} rows left={st['total']}  still to delete={st['doomed']}")
    after = await load_kept_identities(auth_dsn)
    say(f"  logins left: {', '.join(sorted(after['by_email']))}")
    say(f"  profiles left: {', '.join(sorted(p['profile_code'] + '/' + p['profile_type'] for p in after['profiles']))}")
    if leftover or failures or unreachable:
        say(f"RESULT: NOT CLEAN - rows still to delete: {leftover}; failed: {failures}; unreachable: {unreachable}")
        return 3
    say("RESULT: CLEAN - only master data, 4 logins and the bride + groom profiles remain.")
    return 0


if __name__ == "__main__":
    code = 1
    try:
        code = asyncio.run(main())
    finally:
        flush_log()
    sys.exit(code)
