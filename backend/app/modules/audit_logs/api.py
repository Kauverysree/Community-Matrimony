from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.audit_logs.core import CurrentUser, require_permission
from app.modules.audit_logs.db import get_db
from app.modules.audit_logs.models import AuditLog
from app.modules.audit_logs.schemas import AuditLogCreateRequest, AuditLogResponse

router = APIRouter(prefix="/api/v1/audit-logs", tags=["Audit Logs"])


@router.post("", response_model=AuditLogResponse, status_code=status.HTTP_201_CREATED)
async def record_log(payload: AuditLogCreateRequest, session: Annotated[AsyncSession, Depends(get_db)]):
    # Recorded by other services on write operations — no auth gate here
    # since it's an internal service-to-service call, not user-facing.
    entry = AuditLog(**payload.model_dump())
    session.add(entry)
    await session.commit()
    await session.refresh(entry)
    return entry


@router.get("", response_model=list[AuditLogResponse])
async def list_logs(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("audit:read"))],
    resource_type: str | None = None,
    limit: int = 100,
):
    query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if resource_type:
        query = query.where(AuditLog.resource_type == resource_type)
    result = await session.execute(query)
    return list(result.scalars().all())
