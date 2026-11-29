import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.chat.models.conversation import Conversation, ConversationParticipant


class ConversationRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, conversation_id: uuid.UUID) -> Conversation | None:
        result = await self.session.execute(
            select(Conversation)
            .options(selectinload(Conversation.participants))
            .where(Conversation.id == conversation_id)
        )
        return result.scalar_one_or_none()

    async def get_participant(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> ConversationParticipant | None:
        result = await self.session.execute(
            select(ConversationParticipant).where(
                ConversationParticipant.conversation_id == conversation_id,
                ConversationParticipant.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()

    async def is_participant(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        return await self.get_participant(conversation_id, user_id) is not None

    async def find_between(self, user_a: uuid.UUID, user_b: uuid.UUID) -> Conversation | None:
        """A 1-to-1 conversation is uniquely identified by its unordered pair
        of participants. Finds an existing conversation with exactly these two
        members so POST /conversations is idempotent (dedupes instead of
        creating a duplicate thread every time either side "starts" a chat)."""
        participant_a = select(ConversationParticipant.conversation_id).where(
            ConversationParticipant.user_id == user_a
        )
        participant_b = select(ConversationParticipant.conversation_id).where(
            ConversationParticipant.user_id == user_b
        )
        shared_ids = participant_a.intersect(participant_b).subquery()

        result = await self.session.execute(
            select(Conversation)
            .options(selectinload(Conversation.participants))
            .where(Conversation.id.in_(select(shared_ids.c.conversation_id)))
        )
        for conversation in result.scalars().all():
            member_ids = {p.user_id for p in conversation.participants}
            if member_ids == {user_a, user_b}:
                return conversation
        return None

    async def create_with_participants(self, user_a: uuid.UUID, user_b: uuid.UUID) -> Conversation:
        now = datetime.now(timezone.utc)
        conversation = Conversation(status="active")
        conversation.participants = [
            ConversationParticipant(user_id=user_a, joined_at=now),
            ConversationParticipant(user_id=user_b, joined_at=now),
        ]
        self.session.add(conversation)
        await self.session.flush()
        return conversation

    async def list_for_user(self, user_id: uuid.UUID) -> list[Conversation]:
        my_conversation_ids = select(ConversationParticipant.conversation_id).where(
            ConversationParticipant.user_id == user_id
        )
        result = await self.session.execute(
            select(Conversation)
            .options(selectinload(Conversation.participants))
            .where(Conversation.id.in_(my_conversation_ids))
            .order_by(Conversation.updated_at.desc())
        )
        return list(result.scalars().all())

    async def get_counterpart_user_ids(self, user_id: uuid.UUID) -> list[uuid.UUID]:
        """Every user this person has a conversation with — used to fan out
        presence.online/offline events without a DB write on every connect."""
        conversations = await self.list_for_user(user_id)
        counterparts: set[uuid.UUID] = set()
        for conversation in conversations:
            for participant in conversation.participants:
                if participant.user_id != user_id:
                    counterparts.add(participant.user_id)
        return list(counterparts)

    async def mark_read(
        self, participant: ConversationParticipant, last_read_message_id: uuid.UUID
    ) -> ConversationParticipant:
        participant.last_read_message_id = last_read_message_id
        participant.last_read_at = datetime.now(timezone.utc)
        await self.session.flush()
        return participant

    async def touch(self, conversation: Conversation) -> None:
        conversation.updated_at = datetime.now(timezone.utc)
        await self.session.flush()
