from pathlib import Path
from pydantic_settings import BaseSettings

# 获取 backend 目录的绝对路径
BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    SECRET_KEY: str
    DATABASE_URL: str
    REDIS_URL: str
    DEBUG: bool = True
    APP_NAME: str = "Notion Clone API"
    JWT_ACCESS_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_EXPIRE_DAYS: int = 7

    # DeepSeek API 配置
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_BASE_URL: str = "https://api.deepseek.com"
    DEEPSEEK_MODEL: str = "deepseek-chat"
    DEEPSEEK_MAX_TOKENS: int = 4096
    DEEPSEEK_TIMEOUT: int = 60

    class Config:
        env_file = BASE_DIR / ".env"
        env_file_encoding = "utf-8"

print("Loading .env from:", BASE_DIR / ".env")
settings = Settings()
