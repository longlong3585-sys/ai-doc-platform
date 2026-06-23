from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas.user import UserCreate, UserLogin, UserResponse
from ..schemas.token import Token, TokenRefresh
from ..services.auth_service import AuthService
from ..core.security import create_access_token, create_refresh_token
from jose import jwt
from ..config import settings

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    try:
        user = AuthService.register(db, user_data)
        return user
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/login", response_model=Token)
def login(user_data: UserLogin, db: Session = Depends(get_db)):
    try:
        result = AuthService.login(db, user_data.email, user_data.password)
        user = result["user"]
        return {
            "access_token": result["access_token"],
            "refresh_token": result["refresh_token"],
            "is_admin": user.is_admin
        }
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

@router.post("/refresh", response_model=Token)
def refresh_token(refresh_data: TokenRefresh):
    try:
        payload = jwt.decode(refresh_data.refresh_token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        new_access_token = create_access_token(data={"sub": user_id})
        new_refresh_token = create_refresh_token(data={"sub": user_id})
        return {
            "access_token": new_access_token,
            "refresh_token": new_refresh_token
        }
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
