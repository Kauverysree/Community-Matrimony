import logging
import uuid
from datetime import datetime, timedelta, timezone

import httpx
from jose import jwt

from app.modules.bride.core.config import settings

logger = logging.getLogger(__name__)


def _mint_internal_service_token() -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": "bride-service",
        "type": "access",
        "roles": ["service"],
        "permissions": ["profiles:manage"],
        "iat": now,
        "exp": now + timedelta(seconds=30),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


class ApprovalServiceClient:
    """Enqueues a newly created profile into approval-service's review queue.
    Best-effort: approval-service being down must never block profile
    creation, since this service still owns the profile record either way."""

    async def submit_for_approval(
        self, *, profile_id: uuid.UUID, profile_type: str, community: str | None, district: str | None,
    ) -> None:
        try:
            async with httpx.AsyncClient(base_url=settings.approval_service_url, timeout=5.0) as client:
                response = await client.post(
                    "/api/v1/approvals",
                    json={
                        "profile_id": str(profile_id),
                        "profile_type": profile_type,
                        "community": community,
                        "district": district,
                    },
                    headers={"Authorization": f"Bearer {_mint_internal_service_token()}"},
                )
            response.raise_for_status()
        except httpx.HTTPError:
            logger.warning("Failed to enqueue profile %s for approval", profile_id, exc_info=True)
