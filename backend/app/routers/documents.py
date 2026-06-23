from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..schemas.document import DocumentCreate, DocumentUpdate, DocumentResponse
from ..services.document_service import DocumentService

router = APIRouter(prefix="/api/v1/documents", tags=["documents"])


@router.post("/", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def create_document(
    data: DocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return DocumentService.create(db, str(current_user.id), data)


@router.get("/", response_model=List[DocumentResponse])
def list_documents(
    workspace_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return DocumentService.get_by_workspace(db, str(workspace_id), str(current_user.id))


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document(
    doc_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = DocumentService.get_by_id(db, str(doc_id), str(current_user.id))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied")
    return doc


@router.put("/{doc_id}", response_model=DocumentResponse)
def update_document(
    doc_id: uuid.UUID,
    data: DocumentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = DocumentService.get_by_id(db, str(doc_id), str(current_user.id))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied")
    try:
        return DocumentService.update(db, doc, data, str(current_user.id))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.delete("/{doc_id}")
def delete_document(
    doc_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = DocumentService.get_by_id(db, str(doc_id), str(current_user.id))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied")
    try:
        DocumentService.delete(db, doc, str(current_user.id))
        return {"message": "Document deleted successfully"}
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.post("/{doc_id}/restore", response_model=DocumentResponse)
def restore_document(
    doc_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy import select, and_
    from ..models.document import Document
    doc = db.execute(
        select(Document).where(
            and_(Document.id == str(doc_id), Document.created_by == current_user.id)
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    try:
        return DocumentService.restore(db, doc, str(current_user.id))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
