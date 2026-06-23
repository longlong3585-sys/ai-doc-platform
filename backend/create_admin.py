"""
创建初始管理员账号
使用方法: python create_admin.py
管理员邮箱/密码从 .env 读取：ADMIN_EMAIL / ADMIN_PASSWORD
"""
import sys, os
sys.path.insert(0, '.')
from app.database import SessionLocal
from app.models.user import User
from app.core.security import get_password_hash

ADMIN_EMAIL = os.getenv('ADMIN_EMAIL', 'admin@admin.com')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', 'admin123')

db = SessionLocal()
try:
    existing = db.query(User).filter(User.email == ADMIN_EMAIL).first()
    if existing:
        existing.is_admin = True
        existing.is_active = True
        db.commit()
        print(f'[OK] 已设置 {existing.email} 为管理员 (is_admin=True)')
    else:
        admin = User(
            email=ADMIN_EMAIL,
            password_hash=get_password_hash(ADMIN_PASSWORD),
            name='系统管理员',
            is_active=True,
            is_verified=True,
            is_admin=True,
        )
        db.add(admin)
        db.commit()
        print(f'[OK] 已创建管理员: {ADMIN_EMAIL}')
finally:
    db.close()
