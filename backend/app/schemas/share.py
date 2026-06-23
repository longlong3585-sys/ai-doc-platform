from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime


class ShareCreate(BaseModel):
    permission_level: str = "viewer"
    password: Optional[str] = None
    expires_at: Optional[datetime] = None


class ShareAccess(BaseModel):
    token: str
    password: Optional[str] = None


class ShareResponse(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    token: str
    permission_level: str
    expires_at: Optional[datetime] = None
    access_count: int
    last_accessed_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
