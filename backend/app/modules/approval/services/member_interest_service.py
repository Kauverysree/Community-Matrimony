import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status

from app.modules.approval.models.member_interest import MemberInterest
from app.modules.approval.repositories.member_interest_repository import MemberInterestRepository
from app.modules.approval.schemas.member_interest import InterestCreateRequest

# A closed interest (declined/withdrawn) can be re-sent; an open one can't.
RESENDABLE_STATUSES = ("declined", "withdrawn")


class MemberInterestService:
    def __init__(self, repository: MemberInterestRepository):
        self.repository = repository

    async def send(self, payload: InterestCreateRequest, caller_user_id: uuid.UUID) -> MemberInterest:
        if payload.sender_user_id != caller_user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only send an interest as yourself")
        if payload.sender_profile_id == payload.receiver_profile_id or payload.sender_user_id == payload.receiver_user_id:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cannot send interest to your own profile")
        existing = await self.repository.get_between(payload.sender_profile_id, payload.receiver_profile_id)
        if existing and existing.status == "pending":
            raise HTTPException(status.HTTP_409_CONFLICT, "An interest between you is already pending")
        if existing and existing.status == "accepted":
            raise HTTPException(status.HTTP_409_CONFLICT, "You are already connected with this member")
        now = datetime.now(timezone.utc)
        if existing and existing.status in RESENDABLE_STATUSES:
            # uq_member_interest_pair allows one row per direction, and the
            # pair is treated as symmetric everywhere (get_between), so a
            # re-send reuses the pair's row — re-pointed at the new sender
            # when the other side is the one trying again.
            existing.sender_profile_id = payload.sender_profile_id
            existing.receiver_profile_id = payload.receiver_profile_id
            existing.sender_user_id = payload.sender_user_id
            existing.receiver_user_id = payload.receiver_user_id
            existing.status = "pending"
            existing.message = payload.message
            existing.responded_at = None
            existing.created_at = now
            await self.repository.flush()
            return existing
        entry = MemberInterest(
            sender_profile_id=payload.sender_profile_id,
            receiver_profile_id=payload.receiver_profile_id,
            sender_user_id=payload.sender_user_id,
            receiver_user_id=payload.receiver_user_id,
            status="pending",
            message=payload.message,
            created_at=now,
        )
        return await self.repository.create(entry)

    async def _get(self, interest_id: uuid.UUID) -> MemberInterest:
        entry = await self.repository.get_by_id(interest_id)
        if not entry:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Interest not found")
        return entry

    async def _respond(self, interest_id: uuid.UUID, responder_user_id: uuid.UUID, new_status: str) -> MemberInterest:
        entry = await self._get(interest_id)
        if entry.receiver_user_id != responder_user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the receiver can respond to this interest")
        if entry.status != "pending":
            raise HTTPException(status.HTTP_409_CONFLICT, f"Interest is already {entry.status}")
        entry.status = new_status
        entry.responded_at = datetime.now(timezone.utc)
        return entry

    async def accept(self, interest_id: uuid.UUID, responder_user_id: uuid.UUID) -> MemberInterest:
        return await self._respond(interest_id, responder_user_id, "accepted")

    async def decline(self, interest_id: uuid.UUID, responder_user_id: uuid.UUID) -> MemberInterest:
        return await self._respond(interest_id, responder_user_id, "declined")

    async def withdraw(self, interest_id: uuid.UUID, caller_user_id: uuid.UUID) -> MemberInterest:
        entry = await self._get(interest_id)
        if entry.sender_user_id != caller_user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the sender can withdraw this interest")
        if entry.status != "pending":
            raise HTTPException(status.HTTP_409_CONFLICT, f"Only a pending interest can be withdrawn (this one is {entry.status})")
        entry.status = "withdrawn"
        entry.responded_at = datetime.now(timezone.utc)
        return entry

    async def status_between(
        self, profile_a: uuid.UUID, profile_b: uuid.UUID, caller_user_id: uuid.UUID
    ) -> tuple[str, uuid.UUID | None]:
        entry = await self.repository.get_between(profile_a, profile_b)
        if not entry:
            return "none", None
        if caller_user_id not in (entry.sender_user_id, entry.receiver_user_id):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only look up interests you are part of")
        return entry.status, entry.id

    async def list_for_profile(
        self, profile_id: uuid.UUID, caller_user_id: uuid.UUID, *, direction: str | None = None
    ) -> list[MemberInterest]:
        """approval-service has no profiles table of its own, so ownership is
        proven from the rows themselves: on every row where `profile_id` is
        a party, that side's user id must be the caller's. A profile with no
        interests at all returns [] — nothing to leak either way."""
        entries = await self.repository.list_for_profile(profile_id)
        for entry in entries:
            owner = entry.sender_user_id if entry.sender_profile_id == profile_id else entry.receiver_user_id
            if owner != caller_user_id:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only list your own profile's interests")
        if direction == "sent":
            return [e for e in entries if e.sender_profile_id == profile_id]
        if direction == "received":
            return [e for e in entries if e.receiver_profile_id == profile_id]
        return entries
