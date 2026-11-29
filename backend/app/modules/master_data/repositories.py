import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


class CategoryRepository:
    """Generic CRUD over a simple admin-managed category table (id + a few
    scalar columns). Every category model in app/models.py fits this shape,
    so one repository implementation serves all of them."""

    def __init__(self, session: AsyncSession, model: type):
        self.session = session
        self.model = model

    async def list(self) -> list:
        result = await self.session.execute(select(self.model))
        return list(result.scalars().all())

    async def get(self, id_: uuid.UUID):
        return await self.session.get(self.model, id_)

    async def create(self, **fields) -> object:
        obj = self.model(**fields)
        self.session.add(obj)
        await self.session.commit()
        await self.session.refresh(obj)
        return obj

    async def update(self, obj: object, **fields) -> object:
        for key, value in fields.items():
            if value is not None:
                setattr(obj, key, value)
        await self.session.commit()
        await self.session.refresh(obj)
        return obj
