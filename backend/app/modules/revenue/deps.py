"""FastAPI dependencies that gate access on subscription state. Kept in its
own module (rather than app/core.py) because it needs both the JWT-derived
CurrentUser AND a DB session, and app/db.py already imports app/core.py for
settings — importing db.py back into core.py would be circular."""

import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.revenue.core import CurrentUser, get_current_user
from app.modules.revenue.db import get_db
from app.modules.revenue.models import Subscription


async def require_active_subscription(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> Subscription:
    """Protects a premium endpoint. Access is derived purely from backend
    subscription state (status="active" AND end_date in the future) — never
    from a frontend flag or a cached claim on the JWT — so an expired
    subscription loses access the moment end_date passes, without requiring
    the user to log in again. Services other than revenue-service should
    call GET /api/v1/subscriptions/me/status (see app/api.py) via an
    httpx-based client (mirroring app/services/approval_client.py's pattern
    in bride-service/groom-service) rather than reimplementing this query,
    since subscription data lives only in this service's database."""
    result = await session.execute(
        select(Subscription).where(
            Subscription.user_id == uuid.UUID(user.id),
            Subscription.status == "active",
            Subscription.end_date.is_not(None),
            Subscription.end_date > datetime.now(timezone.utc),
        )
    )
    subscription = result.scalars().first()
    if subscription is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Subscription Required")
    return subscription
