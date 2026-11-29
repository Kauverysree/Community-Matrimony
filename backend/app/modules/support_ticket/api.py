import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.support_ticket.core import CurrentUser, require_permission
from app.modules.support_ticket.db import get_db
from app.modules.support_ticket.models import SupportTicket
from app.modules.support_ticket.schemas import TicketCreateRequest, TicketResponse, TicketUpdateRequest

router = APIRouter(prefix="/api/v1/support-tickets", tags=["Support Tickets"])


@router.post("", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket(
    payload: TicketCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("support:manage"))],
):
    ticket = SupportTicket(**payload.model_dump(), user_id=uuid.UUID(user.id))
    session.add(ticket)
    await session.commit()
    await session.refresh(ticket)
    return ticket


@router.get("", response_model=list[TicketResponse])
async def list_tickets(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("support:read"))],
    status_filter: str | None = None,
):
    query = select(SupportTicket)
    if status_filter:
        query = query.where(SupportTicket.status == status_filter)
    result = await session.execute(query.order_by(SupportTicket.created_at.desc()))
    return list(result.scalars().all())


@router.patch("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(
    ticket_id: uuid.UUID,
    payload: TicketUpdateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("support:manage"))],
):
    ticket = await session.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(ticket, field, value)
    if payload.status == "closed":
        ticket.resolved_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(ticket)
    return ticket
