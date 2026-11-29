import logging

import httpx

from app.modules.groom.core.config import settings

logger = logging.getLogger(__name__)


class SubscriptionClient:
    """Checks premium-access state against revenue-service, the sole owner
    of subscription data — see app/core/subscription.py::require_active_subscription
    for the FastAPI dependency built on top of this. Unlike
    ApprovalServiceClient.submit_for_approval's fire-and-forget semantics, a
    failure here must NOT default to granting access: an unreachable
    revenue-service means "cannot confirm subscription", which is treated as
    "no access", not free access."""

    async def has_active_subscription(self, *, bearer_token: str) -> bool:
        try:
            async with httpx.AsyncClient(base_url=settings.revenue_service_url, timeout=5.0) as client:
                response = await client.get(
                    "/api/v1/subscriptions/me/status",
                    headers={"Authorization": f"Bearer {bearer_token}"},
                )
            response.raise_for_status()
            return bool(response.json().get("has_active_subscription", False))
        except httpx.HTTPError:
            logger.warning("Failed to verify subscription status against revenue-service", exc_info=True)
            return False
