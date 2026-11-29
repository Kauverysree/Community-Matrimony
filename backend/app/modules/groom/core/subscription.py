"""Premium-access gate for this service's own endpoints. Not wired to any
route today (no endpoint here is currently marked premium) — add
`Depends(require_active_subscription)` to a route's signature to protect it.
See services/revenue-service/app/deps.py for the equivalent, DB-backed
dependency used inside revenue-service itself; this version delegates the
actual check over HTTP since subscription data lives only in that
service's database (see app/services/subscription_client.py)."""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials

from app.modules.groom.core.security import bearer_scheme
from app.modules.groom.services.subscription_client import SubscriptionClient

_subscription_client = SubscriptionClient()


async def require_active_subscription(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> None:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    if not await _subscription_client.has_active_subscription(bearer_token=credentials.credentials):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Subscription Required")
