from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from ..database import get_db
from ..core.dependencies import get_current_user
from ..models.user import User
from ..services.file_service import FileService

router = APIRouter(prefix="/api/v1/upload", tags=["upload"])

ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"]
MAX_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Validate content type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"不支持的文件类型: {file.content_type}，支持: {', '.join(ALLOWED_TYPES)}")

    # 2. Read and validate size
    file_data = await file.read()
    if len(file_data) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="文件大小不能超过 10MB")

    # 3. Validate image integrity
    if not FileService.validate_image(file_data):
        raise HTTPException(status_code=400, detail="无效的图片文件")

    # 4. Save
    try:
        url = FileService.save_upload_file(file_data, file.filename or "image.jpg")
        return {"url": url, "filename": file.filename, "size": len(file_data)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"保存失败: {str(e)}")
