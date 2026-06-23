from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import uuid
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..schemas.share import ShareCreate, ShareAccess, ShareResponse
from ..schemas.document import DocumentResponse
from ..services.share_service import ShareService
from ..services.permission_service import PermissionService

router = APIRouter(prefix="/api/v1/documents/{document_id}/shares", tags=["shares"])


@router.get("/", response_model=List[ShareResponse])
def list_share_links(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "editor"):
        raise HTTPException(status_code=403, detail="Permission denied")
    return ShareService.list_shares(db, str(document_id))


@router.post("/", response_model=ShareResponse, status_code=status.HTTP_201_CREATED)
def create_share_link(
    document_id: uuid.UUID,
    data: ShareCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "editor"):
        raise HTTPException(status_code=403, detail="Permission denied")
    return ShareService.create_share(db, str(document_id), str(current_user.id), data)


@router.delete("/{share_id}")
def delete_share_link(
    document_id: uuid.UUID,
    share_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not PermissionService.has_access(db, str(current_user.id), str(document_id), "editor"):
        raise HTTPException(status_code=403, detail="Permission denied")
    try:
        ShareService.delete_share(db, str(share_id))
        return {"message": "Share link deleted"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ---- 公开端点 - 不需要认证，但需要 share token ----
public_router = APIRouter(prefix="/api/v1/share", tags=["share-public"])


@public_router.post("/access", response_model=DocumentResponse)
def access_shared_document(
    data: ShareAccess,
    db: Session = Depends(get_db),
):
    try:
        result = ShareService.access_share(db, data)
        return result["document"]
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
