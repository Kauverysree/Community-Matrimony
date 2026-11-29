import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.auth.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Profile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A submitted bride/groom matrimony profile. Single wide table for both
    genders (distinguished by profile_type) rather than two near-identical
    tables — the wizard that produces these (apps/web ProfileWizard.tsx)
    collects the same field set for both, just under a different heading.

    Scope model mirrors User's admin-scope columns (see User.community/
    district/place, added for community-admin creation): a profile is
    authored under a community admin's (community, district, place), and
    that triple is what ProfileService filters on for a scoped admin. An
    admin with no scope set (community IS NULL) is treated as unscoped and
    sees every profile — this covers the super_admin / legacy-admin case
    without a separate is_super_admin flag on Profile itself.
    """

    __tablename__ = "profiles"

    profile_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    profile_type: Mapped[str] = mapped_column(String(10), nullable=False)  # "bride" | "groom"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending_approval")

    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    # The profile owner's own login account (role "user", see
    # RBACService.DEFAULT_ROLE_NAME) — distinct from created_by/updated_by,
    # which are the *admin* who authored/edited this row. Nullable: profiles
    # created before this column existed have no login and stay that way.
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), unique=True, nullable=True
    )

    # Scope — stamped from the creating admin's own (community, district,
    # place) at creation time. NULL on all three means unscoped (visible to
    # every admin), matching how an unscoped admin User behaves today.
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
    # --- Horoscope / birth chart (added for the Horoscope Preview template) ---
    birth_time: Mapped[str | None] = mapped_column(String(20), nullable=True)  # free-text "HH:MM"
    birth_place: Mapped[str | None] = mapped_column(String(150), nullable=True)
    lagnam: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # --- Contact ---
    mobile_number: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    alternate_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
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

    # --- Partner Preference ---
    partner_age_range: Mapped[str | None] = mapped_column(String(20), nullable=True)
    partner_height: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_education: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_community: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_religion: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_marital_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    partner_state: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # --- About ---
    about_me: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Comma-separated free text ("Reading, Cooking, Travel") — edited on
    # /dashboard/my-profile. Kept as text rather than a link table because
    # this service has no master hobby list of its own.
    hobbies: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # --- Privacy controls (self-service, /dashboard/photos-horoscope) ---
    # "everyone": any signed-in member sees photos; "accepted_interests": only
    # members whose interest this profile accepted (or an approved photo
    # access request) — enforced in ProfileService.browse.
    show_photos_to: Mapped[str] = mapped_column(String(20), nullable=False, default="everyone")
    # Exclude this profile from discovery/search for members of its own
    # community (see ProfileRepository.list_discovery).
    hide_from_community: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # When True, horoscope details/PDF are only visible after an approved
    # horoscope access request.
    horoscope_requires_approval: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Stamped on login and on every GET /profiles/me — drives "recently
    # active" ordering on the member dashboard.
    last_active_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # --- Uploads ---
    # Stored as plain URL/path strings. This service has no file-storage
    # subsystem (S3/local disk + upload endpoint) yet — that is a separate,
    # undecided piece of infrastructure. These columns exist so the schema
    # is complete and ready for it; nothing currently populates them.
    profile_picture_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    biodata_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    horoscope_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # --- Selfie Verification ---
    # Captured via the in-app camera at profile-creation time (see
    # ProfileWizard's Selfie Verification step) — required before a profile
    # can be submitted for approval (see ProfileService.create). An admin
    # reviews and approves it manually (no third-party liveness check).
    selfie_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_selfie_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Explicit tri-state review flag: "pending_review" | "approved" |
    # "rejected" — is_selfie_verified alone can't distinguish "never
    # reviewed" from "reviewed and rejected", both of which are False. Kept
    # in sync with is_selfie_verified (True only when "approved") rather
    # than replacing it, since existing code already reads that column.
    selfie_status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending_review")
    selfie_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    selfie_verified_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    # Shown to the member when an admin rejects the verification photo
    # ("face not clearly visible", ...). Cleared on every recapture.
    selfie_rejection_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
