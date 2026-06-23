import bcrypt
import secrets
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import select, and_
from ..models.share_link import ShareLink
from ..models.document import Document
from ..schemas.share import ShareCreate, ShareAccess


class ShareService:
    @staticmethod
    def create_share(db: Session, document_id: str, user_id: str, data: ShareCreate):
        token = secrets.token_urlsafe(32)
        password_hash = None
        if data.password:
            password_hash = bcrypt.hashpw(data.password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        link = ShareLink(
            document_id=document_id,
            token=token,
            password_hash=password_hash,
            permission_level=data.permission_level,
            expires_at=data.expires_at,
            created_by=user_id,
        )
        db.add(link)
        db.commit()
        db.refresh(link)
        return link

    @staticmethod
    def list_shares(db: Session, document_id: str):
        return db.execute(
            select(ShareLink).where(ShareLink.document_id == document_id)
        ).scalars().all()

    @staticmethod
    def delete_share(db: Session, share_id: str):
        link = db.execute(select(ShareLink).where(ShareLink.id == share_id)).scalar_one_or_none()
        if not link:
            raise ValueError("Share link not found")
        db.delete(link)
        db.commit()

    @staticmethod
    def access_share(db: Session, data: ShareAccess):
        link = db.execute(
            select(ShareLink).where(ShareLink.token == data.token)
        ).scalar_one_or_none()

        if not link:
            raise ValueError("Invalid share link")

        # 检查过期
        if link.expires_at and link.expires_at < datetime.utcnow():
            raise ValueError("Share link has expired")

        # 检查密码
        if link.password_hash:
            if not data.password:
                raise ValueError("Password required")
            if not bcrypt.checkpw(data.password.encode("utf-8"), link.password_hash.encode("utf-8")):
                raise ValueError("Incorrect password")

        # 更新访问计数
        link.access_count += 1
        link.last_accessed_at = datetime.utcnow()
        db.commit()

        # 返回对应文档
        doc = db.execute(
            select(Document).where(
                and_(Document.id == link.document_id, Document.deleted_at.is_(None))
            )
        ).scalar_one_or_none()

        return {"document": doc, "permission_level": link.permission_level}
