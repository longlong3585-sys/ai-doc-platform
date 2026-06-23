import traceback
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..schemas.block import BlockCreate, BlockUpdate, BlockMove, BlockResponse
from ..services.block_service import BlockService

router = APIRouter(prefix="/api/v1/blocks", tags=["blocks"])


@router.post("/", response_model=BlockResponse, status_code=status.HTTP_201_CREATED)
def create_block(
    document_id: uuid.UUID,
    data: BlockCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return BlockService.create(db, str(document_id), str(current_user.id), data)
    except ValueError as e:
        raise HTTPException(status_code=404 if "Document not found" in str(e) else 400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Internal error: {e}")


@router.get("/documents/{document_id}", response_model=List[BlockResponse])
def get_document_blocks(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return BlockService.get_by_document(db, str(document_id), str(current_user.id))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.get("/{block_id}", response_model=BlockResponse)
def get_block(
    block_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    block = BlockService.get_by_id(db, str(block_id), str(current_user.id))
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    return block


@router.put("/{block_id}", response_model=BlockResponse)
def update_block(
    block_id: uuid.UUID,
    data: BlockUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return BlockService.update(db, str(block_id), str(current_user.id), data)
    except ValueError as e:
        if "Version conflict" in str(e):
            raise HTTPException(status_code=409, detail=str(e))
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Internal error: {e}")


@router.post("/{block_id}/move", response_model=BlockResponse)
def move_block(
    block_id: uuid.UUID,
    data: BlockMove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return BlockService.move(db, str(block_id), str(current_user.id), data)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.delete("/{block_id}")
def delete_block(
    block_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        BlockService.delete(db, str(block_id), str(current_user.id))
        return {"message": "Block deleted successfully"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.post("/{block_id}/restore", response_model=BlockResponse)
def restore_block(
    block_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return BlockService.restore(db, str(block_id), str(current_user.id))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
