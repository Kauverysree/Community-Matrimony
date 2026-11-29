import uuid
from datetime import date

from sqlalchemy import Date, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.bride.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class BrideProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A bride matrimony profile — lives in this service's own database
    (bride_db), fully independent from groom-service/user-service. `user_id`
    and `created_by`/`updated_by` are *not* foreign keys here (unlike the
    monolith's profiles table) because the users table lives in a different
    service/database; referential integrity for those is enforced at the
    application layer via the User Service's API instead."""

    __tablename__ = "bride_profiles"

    profile_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending_approval")

    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), unique=True, nullable=True)

    community: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    place: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # --- Basic Information ---
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    height: Mapped[str | None] = mapped_column(String(20), nullable=True)
    weight: Mapped[str | None] = mapped_column(String(20), nullable=True)
    marital_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    mother_tongue: Mapped[str | None] = mapped_column(String(50), nullable=True)
    religion: Mapped[str | None] = mapped_column(String(50), nullable=True)
    caste: Mapped[str | None] = mapped_column(String(50), nullable=True)
    sub_caste: Mapped[str | None] = mapped_column(String(50), nullable=True)
    gothram: Mapped[str | None] = mapped_column(String(50), nullable=True)
    rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    nakshatra: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # --- Contact ---
    mobile_number: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, nullable=True)
    alternate_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, nullable=True)
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(10), nullable=True)

    # --- Education & Career ---
    highest_qualification: Mapped[str | None] = mapped_column(String(150), nullable=True)
    college: Mapped[str | None] = mapped_column(String(150), nullable=True)
    university: Mapped[str | None] = mapped_column(String(150), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    company: Mapped[str | None] = mapped_column(String(150), nullable=True)
    designation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    annual_income: Mapped[str | None] = mapped_column(String(50), nullable=True)
    work_location: Mapped[str | None] = mapped_column(String(150), nullable=True)

    # --- Family ---
    father_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    father_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    brothers_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sisters_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    family_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    family_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    native_place: Mapped[str | None] = mapped_column(String(150), nullable=True)

    # --- Partner Preferences ---
    partner_age_range: Mapped[str | None] = mapped_column(String(20), nullable=True)
    partner_height: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_education: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_community: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_religion: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_marital_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    partner_state: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # --- Media ---
    profile_picture_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    biodata_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    horoscope_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
