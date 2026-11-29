import uuid
from datetime import datetime, timedelta, timezone

import httpx
from jose import jwt

from app.modules.approval.core.config import settings


def _mint_internal_service_token() -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": "approval-service",
        "type": "access",
        "roles": ["service"],
        "permissions": ["admins:read"],
        "iat": now,
        "exp": now + timedelta(seconds=30),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


class CommunityAdminClient:
    """Resolves which community admin owns a given community/district, per
    community-admin-service's CommunityAssignment — the system of record for
    that scoping (see that service's app/models.py)."""

    async def find_assigned_admin(self, *, community: str | None, district: str | None) -> uuid.UUID | None:
        if not community or not district:
            return None
        try:
            async with httpx.AsyncClient(base_url=settings.community_admin_service_url, timeout=5.0) as client:
                response = await client.get(
                    "/api/v1/community-admins",
                    headers={"Authorization": f"Bearer {_mint_internal_service_token()}"},
                )
            response.raise_for_status()
        except httpx.HTTPError:
            return None

        for assignment in response.json():
            if assignment.get("community") == community and assignment.get("district") == district:
                return uuid.UUID(assignment["admin_id"])
        return None
