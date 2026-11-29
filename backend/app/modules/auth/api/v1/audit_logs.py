from typing import Annotated

from fastapi import APIRouter, Depends

from app.modules.auth.core.dependencies import get_audit_log_repository, require_permission
from app.modules.auth.repositories.audit_log_repository import AuditLogRepository
from app.modules.auth.schemas.audit_log import AuditLogResponse

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])


@router.get(
    "",
    response_model=list[AuditLogResponse],
    dependencies=[Depends(require_permission("audit:read"))],
)
async def list_audit_logs(
    audit_log_repository: Annotated[AuditLogRepository, Depends(get_audit_log_repository)],
    target_table: str | None = None,
    search: str | None = None,
):
    return await audit_log_repository.list_filtered(target_table=target_table, search=search)
