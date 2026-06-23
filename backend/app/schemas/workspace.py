from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

class WorkspaceCreate(BaseModel):
    name: str
    type: str = "personal"  # personal 或 team

class WorkspaceResponse(BaseModel):
    id: uuid.UUID
    name: str
    type: str
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
