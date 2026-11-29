from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.settings.db import Base, UUIDPrimaryKeyMixin


class SystemSetting(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    value: Mapped[str] = mapped_column(String(2000), nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
