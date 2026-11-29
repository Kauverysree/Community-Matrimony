import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.chat.models.message import Message


class MessageRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, message: Message) -> Message:
        self.session.add(message)
        await self.session.flush()
        return message

    async def get_by_id(self, message_id: uuid.UUID) -> Message | None:
        return await self.session.get(Message, message_id)

    async def get_last_message(self, conversation_id: uuid.UUID) -> Message | None:
        result = await self.session.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id, Message.deleted_at.is_(None))
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()

    async def list_page(
        self, conversation_id: uuid.UUID, *, limit: int, before_id: uuid.UUID | None
    ) -> tuple[list[Message], bool]:
        """Cursor pagination, newest-first internally (so LIMIT bounds the
        query), reversed to chronological order for the caller — avoids ever
        loading a conversation's full history at once (see plan section 18)."""
        query = select(Message).where(Message.conversation_id == conversation_id, Message.deleted_at.is_(None))
        if before_id is not None:
            cursor_message = await self.get_by_id(before_id)
            if cursor_message is not None:
                query = query.where(Message.created_at < cursor_message.created_at)
        query = query.order_by(Message.created_at.desc()).limit(limit + 1)

        result = await self.session.execute(query)
        rows = list(result.scalars().all())
        has_more = len(rows) > limit
        page = rows[:limit]
        page.reverse()
        return page, has_more

    async def count_unread(self, conversation_id: uuid.UUID, user_id: uuid.UUID, last_read_at) -> int:
        query = select(func.count()).where(
            Message.conversation_id == conversation_id,
            Message.sender_id != user_id,
            Message.deleted_at.is_(None),
        )
        if last_read_at is not None:
            query = query.where(Message.created_at > last_read_at)
        result = await self.session.execute(query)
        return int(result.scalar_one())

    async def mark_delivered(self, message: Message) -> Message:
        if message.status == "sent":
            message.status = "delivered"
            await self.session.flush()
        return message

    async def mark_conversation_read(self, conversation_id: uuid.UUID, reader_user_id: uuid.UUID, up_to) -> int:
        """Marks every not-yet-read message sent by the OTHER participant (not
        the reader's own messages) as read, up to and including `up_to`'s
        created_at. Returns how many rows changed."""
        result = await self.session.execute(
            select(Message).where(
                Message.conversation_id == conversation_id,
                Message.sender_id != reader_user_id,
                Message.status != "read",
                Message.created_at <= up_to.created_at,
                Message.deleted_at.is_(None),
            )
        )
        rows = list(result.scalars().all())
        for message in rows:
            message.status = "read"
        if rows:
            await self.session.flush()
        return len(rows)
