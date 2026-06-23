from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime


class PermissionCreate(BaseModel):
    user_id: uuid.UUID
    role: str  # owner / editor / viewer


class PermissionUpdate(BaseModel):
    role: str


class PermissionResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    document_id: uuid.UUID
    role: str
    created_at: datetime

    class Config:
        from_attributes = True
