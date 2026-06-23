"""
全文搜索 API
搜索文档标题和 Block 内容，返回路径和 workspace 信息
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, and_, or_
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..models.document import Document
from ..models.block import Block
from ..models.workspace import Workspace
from ..models.permission import Permission

router = APIRouter(prefix="/api/v1/search", tags=["search"])


def _build_path(db: Session, doc: Document) -> str:
    """递归构建文档路径：工作区名称 / 文件夹 / 文档名"""
    parts = []
    current_id = doc.parent_id
    # 递归查找父文件夹链
    while current_id:
        parent = db.execute(
            select(Document).where(
                and_(Document.id == str(current_id), Document.deleted_at.is_(None))
            )
        ).scalar_one_or_none()
        if not parent:
            break
        parts.insert(0, parent.title)
        current_id = parent.parent_id
    # 工作区名称
    ws = db.execute(
        select(Workspace).where(Workspace.id == doc.workspace_id)
    ).scalar_one_or_none()
    if ws:
        parts.insert(0, ws.name)
    parts.append(doc.title)
    return " / ".join(parts)


@router.get("/")
async def search(
    q: str = Query(..., min_length=1, description="搜索关键词"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    搜索用户有权访问的文档，匹配标题和 Block 内容。
    返回结果包含完整路径（workspace / folder / doc）、高亮匹配信息。
    """
    user_id = str(current_user.id)
    search_term = q.strip()
    like_pattern = f"%{search_term}%"

    # 用户有权限的文档 ID
    perm_doc_ids = db.execute(
        select(Permission.document_id).where(Permission.user_id == user_id)
    ).scalars().all()

    # Block 内容匹配的文档 ID
    block_matched_ids = db.execute(
        select(Block.document_id.distinct())
        .where(
            and_(
                Block.deleted_at.is_(None),
                Block.content["text"].as_string().ilike(like_pattern),
            )
        )
    ).scalars().all()

    # 主查询
    results = db.execute(
        select(Document)
        .where(
            and_(
                Document.deleted_at.is_(None),
                Document.is_folder.is_(False),
                or_(
                    Document.created_by == user_id,
                    Document.id.in_(perm_doc_ids) if perm_doc_ids else False,
                ),
                or_(
                    Document.title.ilike(like_pattern),
                    Document.id.in_(block_matched_ids) if block_matched_ids else False,
                ),
            )
        )
        .order_by(Document.updated_at.desc())
        .limit(20)
    ).scalars().all()

    output = []
    for doc in results:
        # 构建路径
        path = _build_path(db, doc)

        # 判断匹配来源
        title_match = search_term.lower() in doc.title.lower()
        block_match = any(
            bm == str(doc.id) for bm in block_matched_ids
        )

        match_type = "title" if title_match else "content"

        output.append({
            "id": str(doc.id),
            "title": doc.title,
            "workspace_id": str(doc.workspace_id),
            "path": path,
            "match_type": match_type,
            "created_at": doc.created_at.isoformat() if doc.created_at else None,
            "updated_at": doc.updated_at.isoformat() if doc.updated_at else None,
        })

    return output
