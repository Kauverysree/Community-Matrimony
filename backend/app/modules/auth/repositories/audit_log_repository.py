from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models.audit_log import AuditLog


class AuditLogRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_filtered(
        self, *, target_table: str | None = None, search: str | None = None, limit: int = 200
    ) -> list[AuditLog]:
        query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
        if target_table:
            query = query.where(AuditLog.target_table == target_table)
        if search:
            pattern = f"%{search}%"
            query = query.where(or_(AuditLog.target_table.ilike(pattern), AuditLog.target_id.ilike(pattern)))
        result = await self.session.execute(query)
        return list(result.scalars().all())
