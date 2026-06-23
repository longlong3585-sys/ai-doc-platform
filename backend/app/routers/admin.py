from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from pydantic import BaseModel
import uuid

from ..database import get_db
from ..models.user import User
from ..models.document import Document
from ..models.block import Block
from ..models.workspace import Workspace
from ..core.dependencies import require_admin

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


# ===== 请求/响应模型 =====

class UserStatusUpdate(BaseModel):
    is_active: bool

class AdminStats(BaseModel):
    total_users: int
    total_workspaces: int
    total_documents: int
    total_blocks: int

class AdminUserInfo(BaseModel):
    id: uuid.UUID
    email: str
    name: str
    is_active: bool
    is_admin: bool
    created_at: str

    class Config:
        from_attributes = True

class AdminDocumentInfo(BaseModel):
    id: uuid.UUID
    title: str
    workspace_id: uuid.UUID
    is_folder: bool
    created_by: Optional[uuid.UUID] = None
    created_by_name: str = ""
    created_by_email: str = ""
    created_at: str

    class Config:
        from_attributes = True


class BlockContent(BaseModel):
    id: uuid.UUID
    block_type: str
    content: dict
    position: float


class DocumentContent(BaseModel):
    id: uuid.UUID
    title: str
    created_by_name: str
    created_by_email: str
    created_at: str
    blocks: List[BlockContent]


# ===== 统计接口 =====

@router.get("/statistics", response_model=AdminStats)
def get_statistics(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    """获取平台统计数据"""
    return {
        "total_users": db.query(func.count(User.id)).scalar(),
        "total_workspaces": db.query(func.count(Workspace.id)).scalar(),
        "total_documents": db.query(func.count(Document.id)).filter(Document.deleted_at.is_(None)).scalar(),
        "total_blocks": db.query(func.count(Block.id)).scalar(),
    }


# ===== 用户管理 =====

@router.get("/users", response_model=List[AdminUserInfo])
def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    """获取所有用户列表"""
    offset = (page - 1) * page_size
    users = db.query(User).order_by(User.created_at.desc()).offset(offset).limit(page_size).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "name": u.name,
            "is_active": u.is_active,
            "is_admin": u.is_admin,
            "created_at": u.created_at.isoformat() if u.created_at else "",
        }
        for u in users
    ]


@router.put("/users/{user_id}/status")
def toggle_user_status(
    user_id: str,
    body: UserStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """启用/禁用用户"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot modify your own status")
    user.is_active = body.is_active
    db.commit()
    return {"message": f"User {'enabled' if body.is_active else 'disabled'}"}


@router.delete("/users/{user_id}")
def delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """删除用户"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    db.delete(user)
    db.commit()
    return {"message": "User deleted"}


# ===== 文档管理 =====

@router.get("/documents", response_model=List[AdminDocumentInfo])
def list_all_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    user_id: Optional[str] = Query(None, description="按创建者筛选"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    """查看所有文档（管理员越权），支持按 user_id 筛选"""
    offset = (page - 1) * page_size
    q = (
        db.query(Document, User.email, User.name)
        .outerjoin(User, Document.created_by == User.id)
        .filter(Document.deleted_at.is_(None))
    )
    if user_id:
        q = q.filter(Document.created_by == user_id)
    rows = (
        q
        .order_by(Document.created_at.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )
    return [
        {
            "id": d.id,
            "title": d.title,
            "workspace_id": d.workspace_id,
            "is_folder": d.is_folder,
            "created_by": d.created_by,
            "created_by_name": user_name or "",
            "created_by_email": user_email or "",
            "created_at": d.created_at.isoformat() if d.created_at else "",
        }
        for d, user_email, user_name in rows
    ]


@router.delete("/documents/{document_id}")
def delete_any_document(
    document_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    """删除任何文档（管理员越权）"""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    db.delete(doc)
    db.commit()
    return {"message": f"Document '{doc.title}' deleted"}


@router.get("/documents/{document_id}/content", response_model=DocumentContent)
def get_document_content(
    document_id: str,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    """获取文档完整内容（Block 列表）— 用于预览"""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # 查询创建者
    creator = db.query(User).filter(User.id == doc.created_by).first() if doc.created_by else None

    # 查询 blocks
    blocks = (
        db.query(Block)
        .filter(Block.document_id == document_id)
        .order_by(Block.position.asc())
        .all()
    )

    return {
        "id": doc.id,
        "title": doc.title,
        "created_by_name": creator.name if creator else "",
        "created_by_email": creator.email if creator else "",
        "created_at": doc.created_at.isoformat() if doc.created_at else "",
        "blocks": [
            {
                "id": b.id,
                "block_type": b.block_type,
                "content": b.content,
                "position": b.position,
            }
            for b in blocks
        ],
    }
