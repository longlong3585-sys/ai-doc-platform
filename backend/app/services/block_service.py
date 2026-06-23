from sqlalchemy.orm import Session
from sqlalchemy import select, and_, func
from ..models.block import Block
from ..models.document import Document
from ..schemas.block import BlockCreate, BlockUpdate, BlockMove
from .permission_service import PermissionService
from typing import Optional
import uuid

class BlockService:
    @staticmethod
    def _check_doc_access(db: Session, document_id: str, user_id: str, required: str = "viewer"):
        """验证用户对该文档的权限"""
        doc = db.execute(
            select(Document).where(
                and_(Document.id == document_id, Document.deleted_at.is_(None))
            )
        ).scalar_one_or_none()
        if not doc:
            raise ValueError("Document not found")
        if not PermissionService.has_access(db, user_id, document_id, required):
            raise PermissionError("Insufficient permissions")
        return doc

    @staticmethod
    def create(db: Session, document_id: str, user_id: str, data: BlockCreate):
        # 1. 权限校验（需要 editor）
        BlockService._check_doc_access(db, document_id, user_id, "editor")
        
        # 2. 计算 position（如果没传，自动追加到末尾）
        if data.position is None:
            max_pos = db.execute(
                select(func.max(Block.position))
                .where(and_(
                    Block.document_id == document_id,
                    Block.deleted_at.is_(None)
                ))
            ).scalar() or 0
            data.position = max_pos + 1.0
        else:
            # 检查 position 是否已被占用，如果是则整体后移
            existing = db.execute(
                select(Block).where(
                    and_(
                        Block.document_id == document_id,
                        Block.position == data.position,
                        Block.deleted_at.is_(None)
                    )
                )
            ).scalar_one_or_none()
            if existing:
                # 将 >= 该 position 的 Block 全部后移 1.0
                blocks_to_shift = db.execute(
                    select(Block).where(
                        and_(
                            Block.document_id == document_id,
                            Block.position >= data.position,
                            Block.deleted_at.is_(None)
                        )
                    )
                ).scalars().all()
                for b in blocks_to_shift:
                    b.position += 1.0
        
        # 3. 创建新 Block
        new_block = Block(
            document_id=document_id,
            parent_block_id=None,  # 第一版不支持嵌套
            block_type=data.block_type,
            content=data.content or {},
            style=data.style or {},
            position=data.position,
            created_by=user_id,
            updated_by=user_id
        )
        db.add(new_block)
        db.commit()
        db.refresh(new_block)
        return new_block

    @staticmethod
    def get_by_document(db: Session, document_id: str, user_id: str):
        """获取文档的所有 Block（需要至少 viewer 权限）"""
        BlockService._check_doc_access(db, document_id, user_id, "viewer")
        
        blocks = db.execute(
            select(Block)
            .where(
                and_(
                    Block.document_id == document_id,
                    Block.deleted_at.is_(None)
                )
            )
            .order_by(Block.position)
        ).scalars().all()
        return blocks

    @staticmethod
    def get_by_id(db: Session, block_id: str, user_id: str):
        """获取单个 Block（需要至少 viewer 权限）"""
        block = db.execute(
            select(Block).where(
                and_(Block.id == block_id, Block.deleted_at.is_(None))
            )
        ).scalar_one_or_none()
        if not block:
            return None
        # 验证文档归属
        BlockService._check_doc_access(db, str(block.document_id), user_id, "viewer")
        return block

    @staticmethod
    def update(db: Session, block_id: str, user_id: str, data: BlockUpdate):
        block = BlockService.get_by_id(db, block_id, user_id)
        if not block:
            raise ValueError("Block not found")
        # 编辑需要 editor 权限
        BlockService._check_doc_access(db, str(block.document_id), user_id, "editor")
        
        # 乐观锁：检查版本号
        if block.version != data.version:
            raise ValueError("Version conflict: Block has been modified by another user")
        
        if data.block_type is not None:
            block.block_type = data.block_type
        if data.content is not None:
            block.content = data.content
        if data.style is not None:
            block.style = data.style
        
        block.version += 1
        block.updated_by = user_id
        db.commit()
        db.refresh(block)
        return block

    @staticmethod
    def move(db: Session, block_id: str, user_id: str, data: BlockMove):
        block = BlockService.get_by_id(db, block_id, user_id)
        if not block:
            raise ValueError("Block not found")
        
        old_position = block.position
        new_position = data.new_position
        
        # 如果位置没变，直接返回
        if old_position == new_position:
            return block
        
        # 重新计算范围内的 position
        # 简单实现：如果新位置 > 旧位置，中间块左移；否则中间块右移
        if new_position > old_position:
            blocks_to_shift = db.execute(
                select(Block).where(
                    and_(
                        Block.document_id == block.document_id,
                        Block.position > old_position,
                        Block.position <= new_position,
                        Block.deleted_at.is_(None),
                        Block.id != block_id
                    )
                )
            ).scalars().all()
            for b in blocks_to_shift:
                b.position -= 1.0
        else:
            blocks_to_shift = db.execute(
                select(Block).where(
                    and_(
                        Block.document_id == block.document_id,
                        Block.position >= new_position,
                        Block.position < old_position,
                        Block.deleted_at.is_(None),
                        Block.id != block_id
                    )
                )
            ).scalars().all()
            for b in blocks_to_shift:
                b.position += 1.0
        
        block.position = new_position
        block.updated_by = user_id
        db.commit()
        db.refresh(block)
        return block

    @staticmethod
    def delete(db: Session, block_id: str, user_id: str):
        block = BlockService.get_by_id(db, block_id, user_id)
        if not block:
            raise ValueError("Block not found")
        
        from datetime import datetime
        block.deleted_at = datetime.utcnow()
        block.updated_by = user_id
        db.commit()
        return block

    @staticmethod
    def restore(db: Session, block_id: str, user_id: str):
        block = db.execute(
            select(Block).where(Block.id == block_id)
        ).scalar_one_or_none()
        if not block:
            raise ValueError("Block not found")
        
        if block.deleted_at is None:
            raise ValueError("Block is not deleted")
        
        # 验证文档归属
        doc = db.execute(
            select(Document).where(
                and_(
                    Document.id == block.document_id,
                    Document.deleted_at.is_(None),
                    Document.created_by == user_id
                )
            )
        ).scalar_one_or_none()
        if not doc:
            raise ValueError("You don't have permission to restore this block")
        
        block.deleted_at = None
        block.updated_by = user_id
        db.commit()
        db.refresh(block)
        return block