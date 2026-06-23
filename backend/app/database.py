from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from .config import settings

# 同步引擎（不再异步）
engine = create_engine(settings.DATABASE_URL, echo=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# 同步依赖注入（FastAPI 直接返回 session）
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
