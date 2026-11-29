"""Where the smoke scripts find the backend and its database.

Override with CM_API_URL / CM_DATABASE_URL, e.g. to run them against Render.
Each module's tables live in its own schema of the one database.
"""
import os

import asyncpg

API = os.environ.get("CM_API_URL", "http://localhost:8000").rstrip("/")
DATABASE_URL = os.environ.get(
    "CM_DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/community_matrimony"
).replace("postgresql+asyncpg://", "postgresql://")


def api(module: str) -> str:
    """Base URL of a module's API, e.g. api("auth") -> .../auth/api/v1."""
    return f"{API}/{module}/api/v1"


async def connect(schema: str) -> asyncpg.Connection:
    return await asyncpg.connect(DATABASE_URL, server_settings={"search_path": schema})
