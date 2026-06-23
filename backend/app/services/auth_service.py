from sqlalchemy.orm import Session
from sqlalchemy import select
from ..models.user import User
from ..schemas.user import UserCreate
from ..core.security import get_password_hash, verify_password, create_access_token, create_refresh_token

class AuthService:
    @staticmethod
    def register(db: Session, user_data: UserCreate):
        # 检查用户是否已存在
        existing_user = db.execute(select(User).where(User.email == user_data.email)).scalar_one_or_none()
        if existing_user:
            raise ValueError("Email already registered")
        
        # 创建新用户
        hashed_password = get_password_hash(user_data.password)
        new_user = User(
            email=user_data.email,
            password_hash=hashed_password,
            name=user_data.name
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return new_user

    @staticmethod
    def login(db: Session, email: str, password: str):
        user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if not user:
            raise ValueError("Invalid email or password")
        if not verify_password(password, user.password_hash):
            raise ValueError("Invalid email or password")
        
        access_token = create_access_token(data={"sub": str(user.id)})
        refresh_token = create_refresh_token(data={"sub": str(user.id)})
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": user
        }
