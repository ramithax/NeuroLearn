from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "NeuroLearn"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./neurolearn.db"

    # JWT Security
    JWT_SECRET_KEY: str = "neurolearn-dev-secret-key-change-this-in-production-super-secure"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # File uploads
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 25

    # AI Service & Knowledge Integration
    AI_SERVICE_URL: str = "http://127.0.0.1:8001"
    KNOWLEDGE_API_TOKEN: str = "Ye0gzo5O5hIc6RJtTRqcBc0iTqCMdYFt63C3cRkJCI5yHmjRgrjcY1NyTdWtnrRg"

    # Hackathon demo accounts. Disable this outside demo environments.
    DEMO_ACCOUNTS_ENABLED: bool = True
    DEMO_STUDENT_EMAIL: str = "student2@neurolearn.demo"
    DEMO_STUDENT_PASSWORD: str = "DemoStudent123!"
    DEMO_TEACHER_EMAIL: str = "teacher2@neurolearn.demo"
    DEMO_TEACHER_PASSWORD: str = "DemoTeacher123!"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def async_database_url(self) -> str:
        """Ensure postgresql connection strings from Supabase use asyncpg driver"""
        url = self.DATABASE_URL
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+asyncpg://", 1)
        elif url.startswith("postgresql://") and not url.startswith("postgresql+asyncpg://"):
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return url

settings = Settings()
