from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..schemas.workspace import WorkspaceCreate, WorkspaceResponse
from ..services.workspace_service import WorkspaceService

router = APIRouter(prefix="/api/v1/workspaces", tags=["workspaces"])

@router.post("/", response_model=WorkspaceResponse)
def create_workspace(
    data: WorkspaceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return WorkspaceService.create(db, current_user.id, data)

@router.get("/", response_model=List[WorkspaceResponse])
def list_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return WorkspaceService.get_user_workspaces(db, current_user.id)

@router.delete("/{workspace_id}")
def delete_workspace(
    workspace_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from sqlalchemy import select
    from ..models.workspace import Workspace
    ws = db.execute(
        select(Workspace).where(Workspace.id == workspace_id)
    ).scalar_one_or_none()
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    try:
        WorkspaceService.delete(db, ws, str(current_user.id))
        return {"message": "Workspace deleted successfully"}
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
