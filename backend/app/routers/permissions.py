from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import uuid
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..schemas.permission import PermissionCreate, PermissionUpdate, PermissionResponse
from ..services.permission_service import PermissionService

router = APIRouter(prefix="/api/v1/documents/{document_id}/permissions", tags=["permissions"])


@router.get("/", response_model=List[PermissionResponse])
def list_permissions(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "owner"):
        raise HTTPException(status_code=403, detail="Only owner can view permissions")
    return PermissionService.get_document_permissions(db, str(document_id))


@router.post("/", response_model=PermissionResponse, status_code=status.HTTP_201_CREATED)
def create_permission(
    document_id: uuid.UUID,
    data: PermissionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "owner"):
        raise HTTPException(status_code=403, detail="Only owner can add permissions")
    try:
        return PermissionService.create_permission(db, str(document_id), data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{permission_id}", response_model=PermissionResponse)
def update_permission(
    document_id: uuid.UUID,
    permission_id: uuid.UUID,
    data: PermissionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "owner"):
        raise HTTPException(status_code=403, detail="Only owner can update permissions")
    try:
        return PermissionService.update_permission(db, str(permission_id), data)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete("/{permission_id}")
def delete_permission(
    document_id: uuid.UUID,
    permission_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "owner"):
        raise HTTPException(status_code=403, detail="Only owner can delete permissions")
    try:
        PermissionService.delete_permission(db, str(permission_id))
        return {"message": "Permission deleted"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
