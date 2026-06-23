from sqlalchemy.orm import Session
from sqlalchemy import select
from ..models.workspace import Workspace
from ..models.document import Document
from ..schemas.workspace import WorkspaceCreate

class WorkspaceService:
    @staticmethod
    def create(db: Session, user_id: str, data: WorkspaceCreate):
        workspace = Workspace(
            name=data.name,
            type=data.type,
            owner_id=user_id
        )
        db.add(workspace)
        db.commit()
        db.refresh(workspace)
        return workspace

    @staticmethod
    def get_user_workspaces(db: Session, user_id: str):
        return db.execute(
            select(Workspace).where(Workspace.owner_id == user_id)
        ).scalars().all()

    @staticmethod
    def delete(db: Session, workspace: Workspace, user_id: str):
        """仅 owner 可删除，同时软删除工作区下所有文档"""
        if str(workspace.owner_id) != user_id:
            raise PermissionError("Only workspace owner can delete it")

        from datetime import datetime
        # 软删除该工作区下的所有文档
        docs = db.execute(
            select(Document).where(
                Document.workspace_id == str(workspace.id),
                Document.deleted_at.is_(None)
            )
        ).scalars().all()
        now = datetime.utcnow()
        for doc in docs:
            doc.deleted_at = now
            doc.updated_by = user_id

        # 硬删除工作区
        db.delete(workspace)
        db.commit()
        return workspace
