from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.reports.core import CurrentUser, require_permission
from app.modules.reports.db import get_db
from app.modules.reports.models import DailyStats, RevenueReport, UserEngagement
from app.modules.reports.schemas import DailyStatsResponse, RevenueReportResponse, UserEngagementResponse

router = APIRouter(prefix="/api/v1/reports", tags=["Reports"])


@router.get("/daily", response_model=list[DailyStatsResponse])
async def daily_stats(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("reports:read"))],
):
    result = await session.execute(select(DailyStats).order_by(DailyStats.date.desc()).limit(90))
    return list(result.scalars().all())


@router.get("/revenue", response_model=list[RevenueReportResponse])
async def revenue_reports(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(RevenueReport).order_by(RevenueReport.date.desc()).limit(90))
    return list(result.scalars().all())


@router.get("/engagement", response_model=list[UserEngagementResponse])
async def engagement(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("reports:read"))],
):
    result = await session.execute(select(UserEngagement))
    return list(result.scalars().all())
