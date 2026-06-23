import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, Integer, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from .base import Base

class Document(Base):
    __tablename__ = "documents"

    id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), default="无标题文档")
    workspace_id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    parent_id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    is_folder: Mapped[bool] = mapped_column(Boolean, default=False)
    version: Mapped[int] = mapped_column(Integer, default=1)
    deleted_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    created_by: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
