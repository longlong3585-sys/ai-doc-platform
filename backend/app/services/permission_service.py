from sqlalchemy.orm import Session
from sqlalchemy import select, and_, or_
from ..models.permission import Permission
from ..models.document import Document
from ..schemas.permission import PermissionCreate, PermissionUpdate
from typing import Optional

ROLE_HIERARCHY = {"owner": 3, "editor": 2, "viewer": 1}


class PermissionService:
    @staticmethod
    def has_access(db: Session, user_id: str, document_id: str, required_role: str) -> bool:
        """检查: 文档的 created_by 就是 owner，或 permissions 表中有记录且角色足够"""
        doc = db.execute(
            select(Document).where(
                and_(Document.id == document_id, Document.deleted_at.is_(None))
            )
        ).scalar_one_or_none()
        if not doc:
            return False

        # 创建者始终是 owner
        if str(doc.created_by) == str(user_id):
            return True

        perm = db.execute(
            select(Permission).where(
                and_(Permission.user_id == user_id, Permission.document_id == document_id)
            )
        ).scalar_one_or_none()
        if not perm:
            return False
        return ROLE_HIERARCHY.get(perm.role, 0) >= ROLE_HIERARCHY.get(required_role, 0)

    @staticmethod
    def get_documents_for_user(db: Session, user_id: str, workspace_id: str, required_role: str = "viewer"):
        """获取用户有权限的文档（包括自己创建的 + 被授权的）"""
        doc_ids_with_perm = db.execute(
            select(Permission.document_id).where(
                and_(
                    Permission.user_id == user_id,
                    Permission.role.in_(
                        [r for r, lv in ROLE_HIERARCHY.items() if lv >= ROLE_HIERARCHY.get(required_role, 0)]
                    )
                )
            )
        ).scalars().all()

        return db.execute(
            select(Document).where(
                and_(
                    Document.workspace_id == workspace_id,
                    Document.deleted_at.is_(None),
                    or_(
                        Document.created_by == user_id,
                        Document.id.in_(doc_ids_with_perm) if doc_ids_with_perm else False,
                    )
                )
            ).order_by(Document.created_at.desc())
        ).scalars().all()

    @staticmethod
    def get_user_permission(db: Session, user_id: str, document_id: str) -> Optional[Permission]:
        return db.execute(
            select(Permission).where(
                and_(Permission.user_id == user_id, Permission.document_id == document_id)
            )
        ).scalar_one_or_none()

    @staticmethod
    def create_permission(db: Session, document_id: str, data: PermissionCreate):
        existing = PermissionService.get_user_permission(db, str(data.user_id), document_id)
        if existing:
            raise ValueError("User already has a permission on this document")
        perm = Permission(user_id=data.user_id, document_id=document_id, role=data.role)
        db.add(perm)
        db.commit()
        db.refresh(perm)
        return perm

    @staticmethod
    def update_permission(db: Session, permission_id: str, data: PermissionUpdate):
        perm = db.execute(
            select(Permission).where(Permission.id == permission_id)
        ).scalar_one_or_none()
        if not perm:
            raise ValueError("Permission not found")
        perm.role = data.role
        db.commit()
        db.refresh(perm)
        return perm

    @staticmethod
    def delete_permission(db: Session, permission_id: str):
        perm = db.execute(
            select(Permission).where(Permission.id == permission_id)
        ).scalar_one_or_none()
        if not perm:
            raise ValueError("Permission not found")
        db.delete(perm)
        db.commit()
        return True

    @staticmethod
    def get_document_permissions(db: Session, document_id: str):
        return db.execute(
            select(Permission).where(Permission.document_id == document_id)
        ).scalars().all()

    @staticmethod
    def auto_add_owner(db: Session, user_id: str, document_id: str):
        """创建文档时自动添加 owner 权限记录"""
        perm = Permission(user_id=user_id, document_id=document_id, role="owner")
        db.add(perm)
        # 注意: commit 由外层调用者负责
