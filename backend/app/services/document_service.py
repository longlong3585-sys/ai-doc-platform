from sqlalchemy.orm import Session
from sqlalchemy import select, and_
from ..models.document import Document
from ..schemas.document import DocumentCreate, DocumentUpdate
from .permission_service import PermissionService

class DocumentService:
    @staticmethod
    def create(db: Session, user_id: str, data: DocumentCreate):
        doc = Document(
            title=data.title,
            workspace_id=data.workspace_id,
            parent_id=data.parent_id,
            is_folder=data.is_folder,
            created_by=user_id,
            updated_by=user_id
        )
        db.add(doc)
        db.flush()  # 先获取 doc.id，不提交事务
        # 自动添加 owner 权限
        PermissionService.auto_add_owner(db, user_id, str(doc.id))
        db.commit()
        db.refresh(doc)
        return doc

    @staticmethod
    def get_by_id(db: Session, doc_id: str, user_id: str):
        """需要至少 viewer 权限才能查看"""
        if not PermissionService.has_access(db, user_id, doc_id, "viewer"):
            return None
        return db.execute(
            select(Document).where(
                and_(Document.id == doc_id, Document.deleted_at.is_(None))
            )
        ).scalar_one_or_none()

    @staticmethod
    def get_by_workspace(db: Session, workspace_id: str, user_id: str):
        """列出用户有 viewer 以上权限的文档"""
        return PermissionService.get_documents_for_user(db, user_id, workspace_id, "viewer")

    @staticmethod
    def update(db: Session, doc: Document, data: DocumentUpdate, user_id: str):
        """需要 editor 以上权限"""
        if not PermissionService.has_access(db, user_id, str(doc.id), "editor"):
            raise PermissionError("Insufficient permissions")
        if data.title is not None:
            doc.title = data.title
        if data.parent_id is not None:
            doc.parent_id = data.parent_id
        if data.is_folder is not None:
            doc.is_folder = data.is_folder
        doc.updated_by = user_id
        doc.version += 1
        db.commit()
        db.refresh(doc)
        return doc

    @staticmethod
    def delete(db: Session, doc: Document, user_id: str):
        """需要 owner 权限"""
        if not PermissionService.has_access(db, user_id, str(doc.id), "owner"):
            raise PermissionError("Insufficient permissions")
        from datetime import datetime
        doc.deleted_at = datetime.utcnow()
        doc.updated_by = user_id
        db.commit()
        return doc

    @staticmethod
    def restore(db: Session, doc: Document, user_id: str):
        """需要 owner 权限"""
        if not PermissionService.has_access(db, user_id, str(doc.id), "owner"):
            raise PermissionError("Insufficient permissions")
        doc.deleted_at = None
        doc.updated_by = user_id
        db.commit()
        db.refresh(doc)
        return doc
