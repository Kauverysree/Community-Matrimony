import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.modules.approval.models.approval import ApprovalHistory, ApprovalQueue
from app.modules.approval.repositories.approval_repository import ApprovalRepository
from app.modules.approval.schemas.approval import ApprovalCreateRequest, ApprovalDecisionRequest
from app.modules.approval.services.community_admin_client import CommunityAdminClient


class ApprovalService:
    def __init__(self, repository: ApprovalRepository, community_admin_client: CommunityAdminClient | None = None):
        self.repository = repository
        self.community_admin_client = community_admin_client or CommunityAdminClient()

    async def submit(self, payload: ApprovalCreateRequest) -> ApprovalQueue:
        assigned_admin_id = await self.community_admin_client.find_assigned_admin(
            community=payload.community, district=payload.district,
        )
        entry = ApprovalQueue(
            profile_id=payload.profile_id,
            profile_type=payload.profile_type,
            status="pending",
            community=payload.community,
            district=payload.district,
            assigned_admin_id=assigned_admin_id,
        )
        return await self.repository.create(entry)

    async def list_pending(
        self, profile_type: str | None, *, community: str | None = None, district: str | None = None,
    ) -> list[ApprovalQueue]:
        return await self.repository.list_pending(profile_type=profile_type, community=community, district=district)

    async def _decide(self, approval_id: uuid.UUID, reviewer_id: uuid.UUID, new_status: str, payload: ApprovalDecisionRequest) -> ApprovalQueue:
        entry = await self.repository.get_by_id(approval_id)
        if not entry:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Approval entry not found")
        old_status = entry.status
        entry.status = new_status
        entry.reviewed_by = reviewer_id
        entry.reviewed_at = datetime.now(timezone.utc)
        entry.notes = payload.notes
        entry.rejection_reason = payload.rejection_reason
        await self.repository.add_history(
            ApprovalHistory(approval_id=approval_id, old_status=old_status, new_status=new_status, changed_by=reviewer_id)
        )
        return entry

    async def approve(self, approval_id: uuid.UUID, reviewer_id: uuid.UUID, payload: ApprovalDecisionRequest) -> ApprovalQueue:
        return await self._decide(approval_id, reviewer_id, "approved", payload)

    async def reject(self, approval_id: uuid.UUID, reviewer_id: uuid.UUID, payload: ApprovalDecisionRequest) -> ApprovalQueue:
        return await self._decide(approval_id, reviewer_id, "rejected", payload)

    async def get_history(self, approval_id: uuid.UUID) -> list[ApprovalHistory]:
        return await self.repository.get_history(approval_id)
