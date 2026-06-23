from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .config import settings
from .database import engine
from .models import Base
from .routers import auth, workspaces, documents, blocks, permissions, shares, search, upload, ai, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时创建表
    Base.metadata.create_all(engine)
    yield
    # 关闭时清理
    engine.dispose()


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# CORS 中间件
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://127.0.0.1:5175"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(auth.router)
app.include_router(workspaces.router)
app.include_router(documents.router)
app.include_router(blocks.router)
app.include_router(permissions.router)
app.include_router(shares.router)
app.include_router(shares.public_router)
app.include_router(search.router)

# Mount uploads for static file serving
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Register upload router AFTER mount to avoid route conflicts
app.include_router(upload.router)
app.include_router(ai.router)
app.include_router(admin.router)

@app.get("/")
def root():
    return {"message": f"Hello from {settings.DEBUG}"}

@app.get("/health/db")
def test_db():
    from sqlalchemy import text
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        return {"status": "error", "database": str(e)}

@app.get("/health/redis")
def test_redis():
    import redis
    try:
        r = redis.Redis.from_url(settings.REDIS_URL)
        r.ping()
        return {"status": "ok", "redis": "connected"}
    except Exception as e:
        return {"status": "error", "redis": str(e)}
