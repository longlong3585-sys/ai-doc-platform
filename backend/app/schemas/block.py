from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid


class BlockCreate(BaseModel):
    block_type: str
    content: Optional[dict] = None
    style: Optional[dict] = None
    position: Optional[float] = None


class BlockUpdate(BaseModel):
    block_type: Optional[str] = None
    content: Optional[dict] = None
    style: Optional[dict] = None
    version: int


class BlockMove(BaseModel):
    new_position: float


class BlockResponse(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    parent_block_id: Optional[uuid.UUID] = None
    block_type: str
    content: dict
    style: dict
    position: float
    version: int
    deleted_at: Optional[datetime] = None
    created_by: Optional[uuid.UUID] = None
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
