import uuid
from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, JSON, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from .base import Base

class Block(Base):
    __tablename__ = "blocks"

    id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    parent_block_id: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    block_type: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[dict] = mapped_column(JSON, default={})
    style: Mapped[dict] = mapped_column(JSON, default={})
    position: Mapped[float] = mapped_column(Float, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1)
    deleted_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    created_by: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[UUID] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        CheckConstraint(
            "block_type IN ('paragraph', 'heading1', 'heading2', 'heading3', "
            "'bullet_list', 'numbered_list', 'todo', 'code', 'image', 'quote', 'divider', 'equation')",
            name="valid_block_type"
        ),
    )
