"""Clears all bride/groom profile data and their login accounts across every
service's own database, keeping master data (communities, districts, places,
occupations, qualifications, rasi/nakshatra, roles/permissions, etc.) and
every super_admin/admin account untouched.

Run: python cleardata.py
Requires asyncpg (already installed in services/auth-service/venv).
"""

import asyncio

import asyncpg

# One entry per service database that can hold bride/groom profile data.
# Local (non-docker) dev ports — all services run on the same local Postgres
# instance (localhost:5432), one database per service.
AUTH_DB = "postgresql://postgres:postgres@localhost:5432/CommunityMatrimony2026"
BRIDE_DB = "postgresql://postgres:postgres@localhost:5432/bride_db"
GROOM_DB = "postgresql://postgres:postgres@localhost:5432/groom_db"
APPROVAL_DB = "postgresql://postgres:postgres@localhost:5432/approval_db"
DOCUMENTS_DB = "postgresql://postgres:postgres@localhost:5432/documents_db"
HOROSCOPE_DB = "postgresql://postgres:postgres@localhost:5432/horoscope_db"


async def clear(dsn: str, label: str, statements: list[str]) -> None:
    try:
        conn = await asyncpg.connect(dsn)
    except (OSError, asyncpg.PostgresError) as exc:
        print(f"[skip] {label}: could not connect ({exc})")
        return
    try:
        for sql in statements:
            result = await conn.execute(sql)
            print(f"[{label}] {sql} -> {result}")
    finally:
        await conn.close()


async def main() -> None:
    # bride-service / groom-service: profile rows only (bride_profiles,
    # groom_profiles). Nothing else lives in these databases.
    await clear(BRIDE_DB, "bride_db", ["DELETE FROM bride_profiles"])
    await clear(GROOM_DB, "groom_db", ["DELETE FROM groom_profiles"])

    # approval-service: pending/decided approval rows reference profile ids
    # that no longer exist once profiles are cleared above.
    await clear(
        APPROVAL_DB,
        "approval_db",
        ["DELETE FROM approval_history", "DELETE FROM approval_queues"],
    )

    # documents-service: uploaded files + per-profile storage quota. Not
    # master data — both are keyed to a profile_id.
    await clear(
        DOCUMENTS_DB,
        "documents_db",
        ["DELETE FROM documents", "DELETE FROM storage_quota"],
    )

    # horoscope-service: only horoscope_compatibility is profile-linked
    # (bride_id/groom_id). rasi_data and nakshatra_data are master lookup
    # tables and are intentionally NOT touched.
    await clear(HOROSCOPE_DB, "horoscope_db", ["DELETE FROM horoscope_compatibility"])

    # auth-service: local profiles mirror, then every user account except
    # ones holding the admin or super_admin role. Cascades (via ON DELETE
    # CASCADE) take user_roles/otps/password_resets/refresh_tokens with it;
    # audit_logs.actor_user_id is ON DELETE SET NULL, so history is kept.
    await clear(
        AUTH_DB,
        "auth_db",
        [
            "DELETE FROM profiles",
            """
            DELETE FROM users
            WHERE id NOT IN (
                SELECT ur.user_id FROM user_roles ur
                JOIN roles r ON r.id = ur.role_id
                WHERE r.name IN ('admin', 'super_admin')
            )
            """,
        ],
    )

    conn = await asyncpg.connect(AUTH_DB)
    remaining = await conn.fetch("SELECT email FROM users ORDER BY email")
    await conn.close()
    print("\nRemaining auth-service users (admin/super_admin only):")
    for row in remaining:
        print(" -", row["email"])


if __name__ == "__main__":
    asyncio.run(main())
