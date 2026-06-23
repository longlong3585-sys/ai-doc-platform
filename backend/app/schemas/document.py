from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

# ---------- 请求模型 ----------
class DocumentCreate(BaseModel):
    title: str = "无标题文档"
    workspace_id: uuid.UUID
    parent_id: Optional[uuid.UUID] = None
    is_folder: bool = False

class DocumentUpdate(BaseModel):
    title: Optional[str] = None
    parent_id: Optional[uuid.UUID] = None
    is_folder: Optional[bool] = None

# ---------- 响应模型 ----------
class DocumentResponse(BaseModel):
    id: uuid.UUID
    title: str
    workspace_id: uuid.UUID
    parent_id: Optional[uuid.UUID]
    is_folder: bool
    version: int
    deleted_at: Optional[datetime]
    created_by: Optional[uuid.UUID]
    updated_by: Optional[uuid.UUID]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
