import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class DailyStatsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    date: date
    total_profiles: int
    total_brides: int
    total_grooms: int
    new_registrations: int
    successful_matches: int
    approvals: int
    rejections: int


class RevenueReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    date: date
    total_revenue: float
    subscriptions_revenue: float
    premium_features_revenue: float


class UserEngagementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    profile_id: uuid.UUID
    login_count: int
    profile_views: int
    messages_sent: int
    interests_sent: int
    last_active: datetime | None
