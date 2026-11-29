import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Integer, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.reports.db import Base, UUIDPrimaryKeyMixin


class DailyStats(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "daily_stats"

    date: Mapped[date] = mapped_column(Date, unique=True, nullable=False)
    total_profiles: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_brides: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_grooms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    new_registrations: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    successful_matches: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    approvals: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rejections: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class RevenueReport(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "revenue_reports"

    date: Mapped[date] = mapped_column(Date, unique=True, nullable=False)
    total_revenue: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    subscriptions_revenue: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    premium_features_revenue: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)


class UserEngagement(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "user_engagement"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    login_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    profile_views: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    messages_sent: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    interests_sent: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_active: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
