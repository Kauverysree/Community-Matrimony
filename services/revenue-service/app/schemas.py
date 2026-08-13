import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SubscriptionCreateRequest(BaseModel):
    user_id: uuid.UUID
    plan: str
    amount: float
    billing_cycle: str
    start_date: datetime
    end_date: datetime | None = None


class SubscriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    plan: str
    amount: float
    billing_cycle: str
    start_date: datetime
    end_date: datetime | None
    status: str
    created_at: datetime


class PaymentCreateRequest(BaseModel):
    subscription_id: uuid.UUID
    amount: float
    payment_method: str


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    subscription_id: uuid.UUID
    amount: float
    payment_method: str
    status: str
    created_at: datetime


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    payment_id: uuid.UUID
    invoice_number: str
    amount: float
    due_date: datetime | None
    status: str
