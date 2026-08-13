"""Aggregated read/write DB console for every OTHER microservice's own
database, mounted alongside the local /admin console (see app/main.py).
Each service (bride, groom, approval, ...) has its own PostgreSQL database
per the microservices architecture — sqladmin binds one Admin instance to
exactly one engine, so viewing all 19 services' tables means mounting one
additional Admin instance per external database, each at its own base_url
under /dbadmin/<slug> (e.g. http://localhost:8001/dbadmin/bride) — a
sibling prefix to /admin, not nested under it (see register_service_admins
below for why nesting breaks routing) — all gated by the same
super_admin-only AdminAuth backend as the local console.

The model classes below are read/write MIRRORS of each service's real
SQLAlchemy models (same __tablename__ and columns) — not the actual classes
imported from that service, because every service's own code lives under an
identically-named top-level `app` package, which would collide on import if
pulled directly into this process. Each mirror is declared against its own
dedicated `DeclarativeBase` (one per service) so table names that happen to
repeat across services (e.g. "notifications" vs this service's own tables)
never share a metadata namespace. No create_all is ever run against these
engines — the tables already exist, created by their owning service.
"""

import uuid
from datetime import date, datetime

from sqladmin import Admin
from sqlalchemy import ARRAY, Boolean, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.core.admin import AdminAuth, AuditedModelView
from app.core.config import settings


def _mixins(base: type[DeclarativeBase]):
    class UUIDPrimaryKeyMixin:
        id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    class TimestampMixin:
        created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    return UUIDPrimaryKeyMixin, TimestampMixin


# ===================================================================
# BRIDE SERVICE (bride_db)
# ===================================================================
class BrideBase(DeclarativeBase):
    pass


_BrideUUIDMixin, _BrideTimestampMixin = _mixins(BrideBase)


class BrideProfileMirror(_BrideUUIDMixin, _BrideTimestampMixin, BrideBase):
    __tablename__ = "bride_profiles"

    profile_code: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20))
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    community: Mapped[str | None] = mapped_column(String(100), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    place: Mapped[str | None] = mapped_column(String(100), nullable=True)
    name: Mapped[str] = mapped_column(String(150))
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
    mobile_number: Mapped[str | None] = mapped_column(String(20), nullable=True)
    alternate_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(10), nullable=True)
    highest_qualification: Mapped[str | None] = mapped_column(String(150), nullable=True)
    college: Mapped[str | None] = mapped_column(String(150), nullable=True)
    university: Mapped[str | None] = mapped_column(String(150), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    company: Mapped[str | None] = mapped_column(String(150), nullable=True)
    designation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    annual_income: Mapped[str | None] = mapped_column(String(50), nullable=True)
    work_location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    father_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    father_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    brothers_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sisters_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    family_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    family_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    native_place: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_age_range: Mapped[str | None] = mapped_column(String(20), nullable=True)
    partner_height: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_education: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_community: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_religion: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_marital_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    partner_state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    profile_picture_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    biodata_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    horoscope_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)


class BrideProfileAdmin(AuditedModelView, model=BrideProfileMirror):
    name_plural = "Bride Profiles"
    column_list = [
        BrideProfileMirror.profile_code, BrideProfileMirror.status, BrideProfileMirror.name,
        BrideProfileMirror.mobile_number, BrideProfileMirror.email, BrideProfileMirror.community,
        BrideProfileMirror.district, BrideProfileMirror.created_at,
    ]
    column_searchable_list = [BrideProfileMirror.profile_code, BrideProfileMirror.name, BrideProfileMirror.mobile_number]
    column_sortable_list = [BrideProfileMirror.created_at, BrideProfileMirror.name]


# ===================================================================
# GROOM SERVICE (groom_db) — identical shape to bride, own table/DB
# ===================================================================
class GroomBase(DeclarativeBase):
    pass


_GroomUUIDMixin, _GroomTimestampMixin = _mixins(GroomBase)


class GroomProfileMirror(_GroomUUIDMixin, _GroomTimestampMixin, GroomBase):
    __tablename__ = "groom_profiles"

    profile_code: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20))
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    community: Mapped[str | None] = mapped_column(String(100), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    place: Mapped[str | None] = mapped_column(String(100), nullable=True)
    name: Mapped[str] = mapped_column(String(150))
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
    mobile_number: Mapped[str | None] = mapped_column(String(20), nullable=True)
    alternate_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(10), nullable=True)
    highest_qualification: Mapped[str | None] = mapped_column(String(150), nullable=True)
    college: Mapped[str | None] = mapped_column(String(150), nullable=True)
    university: Mapped[str | None] = mapped_column(String(150), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    company: Mapped[str | None] = mapped_column(String(150), nullable=True)
    designation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    annual_income: Mapped[str | None] = mapped_column(String(50), nullable=True)
    work_location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    father_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    father_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    mother_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    brothers_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sisters_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    family_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    family_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    native_place: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_age_range: Mapped[str | None] = mapped_column(String(20), nullable=True)
    partner_height: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_education: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_occupation: Mapped[str | None] = mapped_column(String(150), nullable=True)
    partner_community: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_religion: Mapped[str | None] = mapped_column(String(50), nullable=True)
    partner_marital_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    partner_country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    partner_state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    profile_picture_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    biodata_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    horoscope_pdf_url: Mapped[str | None] = mapped_column(String(500), nullable=True)


class GroomProfileAdmin(AuditedModelView, model=GroomProfileMirror):
    name_plural = "Groom Profiles"
    column_list = [
        GroomProfileMirror.profile_code, GroomProfileMirror.status, GroomProfileMirror.name,
        GroomProfileMirror.mobile_number, GroomProfileMirror.email, GroomProfileMirror.community,
        GroomProfileMirror.district, GroomProfileMirror.created_at,
    ]
    column_searchable_list = [GroomProfileMirror.profile_code, GroomProfileMirror.name, GroomProfileMirror.mobile_number]
    column_sortable_list = [GroomProfileMirror.created_at, GroomProfileMirror.name]


# ===================================================================
# APPROVAL SERVICE (approval_db)
# ===================================================================
class ApprovalBase(DeclarativeBase):
    pass


_ApprovalUUIDMixin, _ApprovalTimestampMixin = _mixins(ApprovalBase)


class ApprovalQueueMirror(_ApprovalUUIDMixin, _ApprovalTimestampMixin, ApprovalBase):
    __tablename__ = "approval_queues"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    profile_type: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class ApprovalHistoryMirror(_ApprovalUUIDMixin, ApprovalBase):
    __tablename__ = "approval_history"

    approval_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    old_status: Mapped[str] = mapped_column(String(20))
    new_status: Mapped[str] = mapped_column(String(20))
    changed_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ApprovalQueueAdmin(AuditedModelView, model=ApprovalQueueMirror):
    name_plural = "Approval Queue"
    column_list = [
        ApprovalQueueMirror.profile_id, ApprovalQueueMirror.profile_type, ApprovalQueueMirror.status,
        ApprovalQueueMirror.reviewed_by, ApprovalQueueMirror.reviewed_at, ApprovalQueueMirror.created_at,
    ]
    column_sortable_list = [ApprovalQueueMirror.created_at]


class ApprovalHistoryAdmin(AuditedModelView, model=ApprovalHistoryMirror):
    """Read-only: a history trail shouldn't be editable from the panel that reads it."""

    name_plural = "Approval History"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        ApprovalHistoryMirror.approval_id, ApprovalHistoryMirror.old_status,
        ApprovalHistoryMirror.new_status, ApprovalHistoryMirror.changed_by, ApprovalHistoryMirror.changed_at,
    ]
    column_sortable_list = [ApprovalHistoryMirror.changed_at]


# ===================================================================
# DOCUMENTS SERVICE (documents_db)
# ===================================================================
class DocumentsBase(DeclarativeBase):
    pass


_DocsUUIDMixin, _DocsTimestampMixin = _mixins(DocumentsBase)


class DocumentMirror(_DocsUUIDMixin, _DocsTimestampMixin, DocumentsBase):
    __tablename__ = "documents"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    profile_type: Mapped[str] = mapped_column(String(10))
    document_type: Mapped[str] = mapped_column(String(30))
    file_url: Mapped[str] = mapped_column(String(500))
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(20))
    uploaded_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))


class StorageQuotaMirror(_DocsUUIDMixin, DocumentsBase):
    __tablename__ = "storage_quota"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    max_storage_mb: Mapped[int] = mapped_column(Integer)
    used_storage_mb: Mapped[int] = mapped_column(Integer)


class DocumentAdmin(AuditedModelView, model=DocumentMirror):
    name_plural = "Documents"
    column_list = [
        DocumentMirror.profile_id, DocumentMirror.profile_type, DocumentMirror.document_type,
        DocumentMirror.status, DocumentMirror.file_size, DocumentMirror.created_at,
    ]
    column_sortable_list = [DocumentMirror.created_at]


class StorageQuotaAdmin(AuditedModelView, model=StorageQuotaMirror):
    name_plural = "Storage Quota"
    column_list = [StorageQuotaMirror.profile_id, StorageQuotaMirror.max_storage_mb, StorageQuotaMirror.used_storage_mb]


# ===================================================================
# HOROSCOPE SERVICE (horoscope_db)
# ===================================================================
class HoroscopeBase(DeclarativeBase):
    pass


_HoroUUIDMixin, _HoroTimestampMixin = _mixins(HoroscopeBase)


class RasiMirror(_HoroUUIDMixin, HoroscopeBase):
    __tablename__ = "rasi_data"

    rasi_name: Mapped[str] = mapped_column(String(50))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    compatibility: Mapped[list[str]] = mapped_column(ARRAY(String))


class NakshatraMirror(_HoroUUIDMixin, HoroscopeBase):
    __tablename__ = "nakshatra_data"

    nakshatra_name: Mapped[str] = mapped_column(String(50))
    rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    lucky_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    lucky_color: Mapped[str | None] = mapped_column(String(30), nullable=True)


class HoroscopeCompatibilityMirror(_HoroUUIDMixin, _HoroTimestampMixin, HoroscopeBase):
    __tablename__ = "horoscope_compatibility"

    bride_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    groom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    bride_rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    groom_rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    compatibility_score: Mapped[int] = mapped_column(Integer)
    analysis: Mapped[str | None] = mapped_column(Text, nullable=True)


class RasiAdmin(AuditedModelView, model=RasiMirror):
    name_plural = "Rasi"
    column_list = [RasiMirror.rasi_name, RasiMirror.description]
    column_searchable_list = [RasiMirror.rasi_name]


class NakshatraAdmin(AuditedModelView, model=NakshatraMirror):
    name_plural = "Nakshatra"
    column_list = [NakshatraMirror.nakshatra_name, NakshatraMirror.rasi, NakshatraMirror.lucky_number]
    column_searchable_list = [NakshatraMirror.nakshatra_name]


class HoroscopeCompatibilityAdmin(AuditedModelView, model=HoroscopeCompatibilityMirror):
    name_plural = "Horoscope Compatibility"
    column_list = [
        HoroscopeCompatibilityMirror.bride_id, HoroscopeCompatibilityMirror.groom_id,
        HoroscopeCompatibilityMirror.compatibility_score, HoroscopeCompatibilityMirror.created_at,
    ]
    column_sortable_list = [HoroscopeCompatibilityMirror.created_at]


# ===================================================================
# MASTER DATA SERVICE (master_db)
# ===================================================================
class MasterBase(DeclarativeBase):
    pass


_MasterUUIDMixin, _ = _mixins(MasterBase)


class ReligionMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "religions"

    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)


class CommunityMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "communities"

    name: Mapped[str] = mapped_column(String(100))
    religion_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("religions.id"), nullable=True)


class DistrictMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "districts"

    name: Mapped[str] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)


class PlaceMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "places"

    name: Mapped[str] = mapped_column(String(100))
    district_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("districts.id"), nullable=True)


class OccupationMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "occupations"

    name: Mapped[str] = mapped_column(String(150))
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)


class QualificationMirror(_MasterUUIDMixin, MasterBase):
    __tablename__ = "qualifications"

    name: Mapped[str] = mapped_column(String(150))
    level: Mapped[str | None] = mapped_column(String(30), nullable=True)


class ReligionAdmin(AuditedModelView, model=ReligionMirror):
    name_plural = "Religions"
    column_list = [ReligionMirror.name, ReligionMirror.description]
    column_searchable_list = [ReligionMirror.name]


class CommunityMasterAdmin(AuditedModelView, model=CommunityMirror):
    name_plural = "Communities (Master)"
    column_list = [CommunityMirror.name, CommunityMirror.religion_id]
    column_searchable_list = [CommunityMirror.name]


class DistrictAdmin(AuditedModelView, model=DistrictMirror):
    name_plural = "Districts"
    column_list = [DistrictMirror.name, DistrictMirror.state]
    column_searchable_list = [DistrictMirror.name]


class PlaceAdmin(AuditedModelView, model=PlaceMirror):
    name_plural = "Places"
    column_list = [PlaceMirror.name, PlaceMirror.district_id]
    column_searchable_list = [PlaceMirror.name]


class OccupationAdmin(AuditedModelView, model=OccupationMirror):
    name_plural = "Occupations"
    column_list = [OccupationMirror.name, OccupationMirror.category]
    column_searchable_list = [OccupationMirror.name]


class QualificationAdmin(AuditedModelView, model=QualificationMirror):
    name_plural = "Qualifications"
    column_list = [QualificationMirror.name, QualificationMirror.level]
    column_searchable_list = [QualificationMirror.name]


# ===================================================================
# SUCCESS STORIES SERVICE (success_db)
# ===================================================================
class SuccessBase(DeclarativeBase):
    pass


_SuccessUUIDMixin, _SuccessTimestampMixin = _mixins(SuccessBase)


class MatchMirror(_SuccessUUIDMixin, _SuccessTimestampMixin, SuccessBase):
    __tablename__ = "matches"

    bride_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    groom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    status: Mapped[str] = mapped_column(String(20))
    matched_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    engaged_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    married_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SuccessStoryMirror(_SuccessUUIDMixin, _SuccessTimestampMixin, SuccessBase):
    __tablename__ = "success_stories"

    match_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("matches.id"))
    title: Mapped[str] = mapped_column(String(200))
    story: Mapped[str | None] = mapped_column(Text, nullable=True)
    bride_testimonial: Mapped[str | None] = mapped_column(Text, nullable=True)
    groom_testimonial: Mapped[str | None] = mapped_column(Text, nullable=True)
    photos: Mapped[list[str]] = mapped_column(ARRAY(String))
    published: Mapped[bool] = mapped_column(Boolean)
    views: Mapped[int] = mapped_column(Integer)


class MatchAdmin(AuditedModelView, model=MatchMirror):
    name_plural = "Matches"
    column_list = [MatchMirror.bride_id, MatchMirror.groom_id, MatchMirror.status, MatchMirror.matched_date]
    column_sortable_list = [MatchMirror.matched_date]


class SuccessStoryAdmin(AuditedModelView, model=SuccessStoryMirror):
    name_plural = "Success Stories"
    column_list = [SuccessStoryMirror.title, SuccessStoryMirror.published, SuccessStoryMirror.views, SuccessStoryMirror.created_at]
    column_searchable_list = [SuccessStoryMirror.title]
    column_sortable_list = [SuccessStoryMirror.created_at, SuccessStoryMirror.views]


# ===================================================================
# REPORTS SERVICE (reports_db) — read-only aggregate/rollup tables
# ===================================================================
class ReportsBase(DeclarativeBase):
    pass


_ReportsUUIDMixin, _ = _mixins(ReportsBase)


class DailyStatsMirror(_ReportsUUIDMixin, ReportsBase):
    __tablename__ = "daily_stats"

    date: Mapped[date] = mapped_column(Date)
    total_profiles: Mapped[int] = mapped_column(Integer)
    total_brides: Mapped[int] = mapped_column(Integer)
    total_grooms: Mapped[int] = mapped_column(Integer)
    new_registrations: Mapped[int] = mapped_column(Integer)
    successful_matches: Mapped[int] = mapped_column(Integer)
    approvals: Mapped[int] = mapped_column(Integer)
    rejections: Mapped[int] = mapped_column(Integer)


class RevenueReportMirror(_ReportsUUIDMixin, ReportsBase):
    __tablename__ = "revenue_reports"

    date: Mapped[date] = mapped_column(Date)
    total_revenue: Mapped[float] = mapped_column(Numeric(12, 2))
    subscriptions_revenue: Mapped[float] = mapped_column(Numeric(12, 2))
    premium_features_revenue: Mapped[float] = mapped_column(Numeric(12, 2))


class UserEngagementMirror(_ReportsUUIDMixin, ReportsBase):
    __tablename__ = "user_engagement"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    login_count: Mapped[int] = mapped_column(Integer)
    profile_views: Mapped[int] = mapped_column(Integer)
    messages_sent: Mapped[int] = mapped_column(Integer)
    interests_sent: Mapped[int] = mapped_column(Integer)
    last_active: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class DailyStatsAdmin(AuditedModelView, model=DailyStatsMirror):
    name_plural = "Daily Stats"
    column_list = [DailyStatsMirror.date, DailyStatsMirror.total_profiles, DailyStatsMirror.new_registrations]
    column_sortable_list = [DailyStatsMirror.date]


class RevenueReportAdmin(AuditedModelView, model=RevenueReportMirror):
    name_plural = "Revenue Reports"
    column_list = [RevenueReportMirror.date, RevenueReportMirror.total_revenue]
    column_sortable_list = [RevenueReportMirror.date]


class UserEngagementAdmin(AuditedModelView, model=UserEngagementMirror):
    name_plural = "User Engagement"
    column_list = [UserEngagementMirror.profile_id, UserEngagementMirror.login_count, UserEngagementMirror.last_active]


# ===================================================================
# NOTIFICATIONS SERVICE (notif_db)
# ===================================================================
class NotifBase(DeclarativeBase):
    pass


_NotifUUIDMixin, _NotifTimestampMixin = _mixins(NotifBase)


class NotificationMirror(_NotifUUIDMixin, _NotifTimestampMixin, NotifBase):
    __tablename__ = "notifications"

    recipient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    type: Mapped[str] = mapped_column(String(20))
    subject: Mapped[str | None] = mapped_column(String(200), nullable=True)
    message: Mapped[str] = mapped_column(String(2000))
    status: Mapped[str] = mapped_column(String(20))
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class NotificationAdmin(AuditedModelView, model=NotificationMirror):
    name_plural = "Notifications"
    column_list = [
        NotificationMirror.recipient_id, NotificationMirror.type, NotificationMirror.status, NotificationMirror.created_at,
    ]
    column_sortable_list = [NotificationMirror.created_at]


# ===================================================================
# CMS SERVICE (cms_db)
# ===================================================================
class CmsBase(DeclarativeBase):
    pass


_CmsUUIDMixin, _CmsTimestampMixin = _mixins(CmsBase)


class PageMirror(_CmsUUIDMixin, _CmsTimestampMixin, CmsBase):
    __tablename__ = "pages"

    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str | None] = mapped_column(Text, nullable=True)
    slug: Mapped[str] = mapped_column(String(200))
    published: Mapped[bool] = mapped_column(Boolean)


class BlogPostMirror(_CmsUUIDMixin, _CmsTimestampMixin, CmsBase):
    __tablename__ = "blog_posts"

    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str | None] = mapped_column(Text, nullable=True)
    author_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    published: Mapped[bool] = mapped_column(Boolean)
    views: Mapped[int] = mapped_column(Integer)


class PageAdmin(AuditedModelView, model=PageMirror):
    name_plural = "CMS Pages"
    column_list = [PageMirror.title, PageMirror.slug, PageMirror.published, PageMirror.created_at]
    column_searchable_list = [PageMirror.title, PageMirror.slug]


class BlogPostAdmin(AuditedModelView, model=BlogPostMirror):
    name_plural = "Blog Posts"
    column_list = [BlogPostMirror.title, BlogPostMirror.published, BlogPostMirror.views, BlogPostMirror.created_at]
    column_searchable_list = [BlogPostMirror.title]


# ===================================================================
# ADS SERVICE (ads_db)
# ===================================================================
class AdsBase(DeclarativeBase):
    pass


_AdsUUIDMixin, _AdsTimestampMixin = _mixins(AdsBase)


class AdvertisementMirror(_AdsUUIDMixin, _AdsTimestampMixin, AdsBase):
    __tablename__ = "advertisements"

    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20))


class AdvertisementAdmin(AuditedModelView, model=AdvertisementMirror):
    name_plural = "Advertisements"
    column_list = [AdvertisementMirror.title, AdvertisementMirror.status, AdvertisementMirror.start_date, AdvertisementMirror.end_date]
    column_searchable_list = [AdvertisementMirror.title]


# ===================================================================
# SETTINGS SERVICE (settings_db)
# ===================================================================
class SettingsDbBase(DeclarativeBase):
    pass


_SettingsUUIDMixin, _ = _mixins(SettingsDbBase)


class SystemSettingMirror(_SettingsUUIDMixin, SettingsDbBase):
    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(150))
    value: Mapped[str] = mapped_column(String(2000))
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)


class SystemSettingAdmin(AuditedModelView, model=SystemSettingMirror):
    name_plural = "System Settings"
    column_list = [SystemSettingMirror.key, SystemSettingMirror.value, SystemSettingMirror.category]
    column_searchable_list = [SystemSettingMirror.key, SystemSettingMirror.category]


# ===================================================================
# COMMUNITY ADMIN SERVICE (community_db)
# ===================================================================
class CommunityAdminBase(DeclarativeBase):
    pass


_CommAdminUUIDMixin, _CommAdminTimestampMixin = _mixins(CommunityAdminBase)


class CommunityAssignmentMirror(_CommAdminUUIDMixin, _CommAdminTimestampMixin, CommunityAdminBase):
    __tablename__ = "community_assignments"

    admin_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    community: Mapped[str] = mapped_column(String(100))
    district: Mapped[str] = mapped_column(String(100))


class CommunityAssignmentAdmin(AuditedModelView, model=CommunityAssignmentMirror):
    name_plural = "Community Assignments"
    column_list = [
        CommunityAssignmentMirror.admin_id, CommunityAssignmentMirror.community,
        CommunityAssignmentMirror.district, CommunityAssignmentMirror.created_at,
    ]
    column_searchable_list = [CommunityAssignmentMirror.community, CommunityAssignmentMirror.district]


# ===================================================================
# ROLES & PERMISSIONS SERVICE (roles_db)
# ===================================================================
class RolesDbBase(DeclarativeBase):
    pass


_RolesUUIDMixin, _ = _mixins(RolesDbBase)


class RoleMirror(_RolesUUIDMixin, RolesDbBase):
    __tablename__ = "roles"

    name: Mapped[str] = mapped_column(String(50))
    permissions: Mapped[list[str]] = mapped_column(ARRAY(String))


class RoleAssignmentMirror(_RolesUUIDMixin, RolesDbBase):
    __tablename__ = "role_assignments"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    role_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))


class RoleMirrorAdmin(AuditedModelView, model=RoleMirror):
    name_plural = "Roles (service)"
    column_list = [RoleMirror.name, RoleMirror.permissions]
    column_searchable_list = [RoleMirror.name]


class RoleAssignmentAdmin(AuditedModelView, model=RoleAssignmentMirror):
    name_plural = "Role Assignments"
    column_list = [RoleAssignmentMirror.user_id, RoleAssignmentMirror.role_id]
    column_searchable_list = [RoleAssignmentMirror.user_id]


# ===================================================================
# AUDIT LOGS SERVICE (audit_db) — read-only, same rationale as local AuditLog
# ===================================================================
class AuditDbBase(DeclarativeBase):
    pass


_AuditUUIDMixin, _AuditTimestampMixin = _mixins(AuditDbBase)


class AuditLogMirror(_AuditUUIDMixin, _AuditTimestampMixin, AuditDbBase):
    __tablename__ = "audit_logs"

    action: Mapped[str] = mapped_column(String(50))
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    resource_type: Mapped[str] = mapped_column(String(50))
    resource_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    changes: Mapped[dict | None] = mapped_column(JSONB, nullable=True)


class AuditLogMirrorAdmin(AuditedModelView, model=AuditLogMirror):
    name_plural = "Audit Logs (service)"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        AuditLogMirror.action, AuditLogMirror.user_id, AuditLogMirror.resource_type,
        AuditLogMirror.resource_id, AuditLogMirror.created_at,
    ]
    column_sortable_list = [AuditLogMirror.created_at]
    column_searchable_list = [AuditLogMirror.resource_type]


# ===================================================================
# SUPPORT TICKET SERVICE (support_db)
# ===================================================================
class SupportBase(DeclarativeBase):
    pass


_SupportUUIDMixin, _SupportTimestampMixin = _mixins(SupportBase)


class SupportTicketMirror(_SupportUUIDMixin, _SupportTimestampMixin, SupportBase):
    __tablename__ = "support_tickets"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    subject: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    priority: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20))
    assigned_to: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SupportTicketAdmin(AuditedModelView, model=SupportTicketMirror):
    name_plural = "Support Tickets"
    column_list = [
        SupportTicketMirror.subject, SupportTicketMirror.priority, SupportTicketMirror.status,
        SupportTicketMirror.assigned_to, SupportTicketMirror.created_at,
    ]
    column_searchable_list = [SupportTicketMirror.subject]
    column_sortable_list = [SupportTicketMirror.created_at]


# ===================================================================
# REVENUE SERVICE (revenue_db)
# ===================================================================
class RevenueBase(DeclarativeBase):
    pass


_RevenueUUIDMixin, _RevenueTimestampMixin = _mixins(RevenueBase)


class SubscriptionMirror(_RevenueUUIDMixin, _RevenueTimestampMixin, RevenueBase):
    __tablename__ = "subscriptions"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    plan: Mapped[str] = mapped_column(String(20))
    amount: Mapped[float] = mapped_column(Numeric(10, 2))
    billing_cycle: Mapped[str] = mapped_column(String(10))
    start_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20))


class PaymentMirror(_RevenueUUIDMixin, _RevenueTimestampMixin, RevenueBase):
    __tablename__ = "payments"

    subscription_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("subscriptions.id"))
    amount: Mapped[float] = mapped_column(Numeric(10, 2))
    payment_method: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20))


class InvoiceMirror(_RevenueUUIDMixin, _RevenueTimestampMixin, RevenueBase):
    __tablename__ = "invoices"

    payment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("payments.id"))
    invoice_number: Mapped[str] = mapped_column(String(30))
    amount: Mapped[float] = mapped_column(Numeric(10, 2))
    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20))


class SubscriptionAdmin(AuditedModelView, model=SubscriptionMirror):
    name_plural = "Subscriptions"
    column_list = [
        SubscriptionMirror.user_id, SubscriptionMirror.plan, SubscriptionMirror.amount,
        SubscriptionMirror.status, SubscriptionMirror.start_date,
    ]
    column_sortable_list = [SubscriptionMirror.start_date]


class PaymentAdmin(AuditedModelView, model=PaymentMirror):
    name_plural = "Payments"
    column_list = [PaymentMirror.subscription_id, PaymentMirror.amount, PaymentMirror.payment_method, PaymentMirror.status]


class InvoiceAdmin(AuditedModelView, model=InvoiceMirror):
    name_plural = "Invoices"
    can_create = False  # invoices are generated by revenue-service on payment, not hand-authored
    column_list = [InvoiceMirror.invoice_number, InvoiceMirror.amount, InvoiceMirror.status, InvoiceMirror.due_date]
    column_searchable_list = [InvoiceMirror.invoice_number]


# ===================================================================
# Registration: one Admin instance per external database, all gated by the
# same super_admin-only auth backend as the local /admin console.
# ===================================================================
_SERVICE_ADMIN_REGISTRY: list[tuple[str, str, str, list]] = [
    ("bride", settings.bride_database_url, "Bride Service", [BrideProfileAdmin]),
    ("groom", settings.groom_database_url, "Groom Service", [GroomProfileAdmin]),
    ("approval", settings.approval_database_url, "Approval Service", [ApprovalQueueAdmin, ApprovalHistoryAdmin]),
    ("documents", settings.documents_database_url, "Documents Service", [DocumentAdmin, StorageQuotaAdmin]),
    ("horoscope", settings.horoscope_database_url, "Horoscope Service", [RasiAdmin, NakshatraAdmin, HoroscopeCompatibilityAdmin]),
    ("master", settings.master_database_url, "Master Data Service", [
        ReligionAdmin, CommunityMasterAdmin, DistrictAdmin, PlaceAdmin, OccupationAdmin, QualificationAdmin,
    ]),
    ("success", settings.success_database_url, "Success Stories Service", [MatchAdmin, SuccessStoryAdmin]),
    ("reports", settings.reports_database_url, "Reports Service", [DailyStatsAdmin, RevenueReportAdmin, UserEngagementAdmin]),
    ("notifications", settings.notif_database_url, "Notifications Service", [NotificationAdmin]),
    ("cms", settings.cms_database_url, "CMS Service", [PageAdmin, BlogPostAdmin]),
    ("ads", settings.ads_database_url, "Ads Service", [AdvertisementAdmin]),
    ("settings", settings.settings_database_url, "Settings Service", [SystemSettingAdmin]),
    ("community", settings.community_database_url, "Community Admin Service", [CommunityAssignmentAdmin]),
    ("roles", settings.roles_database_url, "Roles & Permissions Service", [RoleMirrorAdmin, RoleAssignmentAdmin]),
    ("audit", settings.audit_database_url, "Audit Logs Service", [AuditLogMirrorAdmin]),
    ("support", settings.support_database_url, "Support Ticket Service", [SupportTicketAdmin]),
    ("revenue", settings.revenue_database_url, "Revenue Service", [SubscriptionAdmin, PaymentAdmin, InvoiceAdmin]),
]


def register_service_admins(app) -> None:
    """Mounts one sqladmin Admin per external service database at
    /dbadmin/<slug>, reusing the same super_admin-only AdminAuth gate as the
    local console (see register_admin in app/core/admin.py).

    Deliberately NOT nested under /admin/<slug>: sqladmin mounts each Admin
    instance as a Starlette prefix Mount, and Starlette matches mounts by
    "does this path start with my prefix" in registration order — since the
    local console is mounted at "/admin" first (see app/main.py), it would
    swallow every request under "/admin/*", including "/admin/bride/...",
    before a later, more specific "/admin/bride" mount ever saw it. Using a
    disjoint top-level prefix ("/dbadmin") sidesteps that ordering trap
    entirely rather than relying on registration order to avoid it.
    """
    for slug, database_url, title, views in _SERVICE_ADMIN_REGISTRY:
        engine = create_async_engine(database_url, pool_pre_ping=True)
        auth_backend = AdminAuth(secret_key=settings.jwt_secret_key)
        service_admin = Admin(
            app,
            engine,
            authentication_backend=auth_backend,
            base_url=f"/dbadmin/{slug}",
            title=f"Community Matrimony — {title} DB Viewer",
        )
        for view in views:
            service_admin.add_view(view)
