import os
import uuid
import shutil
from pathlib import Path
from datetime import datetime
from typing import Optional

UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"


class FileService:
    @staticmethod
    def save_upload_file(file_data: bytes, filename: str) -> str:
        """Save uploaded file, return relative path like /uploads/2026/06/22/abc.jpg"""
        ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'jpg'
        if ext not in ('jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'):
            ext = 'jpg'
        new_filename = f"{uuid.uuid4().hex}.{ext}"

        # date-based subdirectory
        date_path = datetime.now().strftime("%Y/%m/%d")
        save_dir = UPLOAD_DIR / date_path
        save_dir.mkdir(parents=True, exist_ok=True)

        file_path = save_dir / new_filename
        with open(file_path, "wb") as f:
            f.write(file_data)

        return f"/uploads/{date_path}/{new_filename}"

    @staticmethod
    def delete_file(file_path: str) -> bool:
        """Delete a file by its relative path"""
        if not file_path or not file_path.startswith("/uploads/"):
            return False
        full_path = UPLOAD_DIR / file_path.replace("/uploads/", "")
        if full_path.exists():
            full_path.unlink()
            return True
        return False

    @staticmethod
    def validate_image(file_data: bytes) -> bool:
        """Validate file bytes match an expected image format using magic signatures"""
        if len(file_data) < 4:
            return False
        head = file_data[:12]

        # PNG: \x89 P N G \r \n \x1a \n
        if head[:8] == b'\x89PNG\r\n\x1a\n':
            return True
        # JPEG: \xff\xd8\xff
        if head[:3] == b'\xff\xd8\xff':
            return True
        # GIF: GIF87a or GIF89a
        if head[:6] in (b'GIF87a', b'GIF89a'):
            return True
        # WebP: RIFF....WEBP
        if head[:4] == b'RIFF' and len(file_data) > 12 and file_data[8:12] == b'WEBP':
            return True
        # SVG: text-based, check for <svg or <?xml
        try:
            text = file_data[:256].decode('utf-8', errors='ignore').lower().strip()
            if text.startswith('<?xml') or text.startswith('<svg') or '<svg' in text[:80]:
                return True
        except Exception:
            pass

        return False
