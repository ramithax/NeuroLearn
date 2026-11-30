from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "NeuroLearn AI API"
    app_version: str = "0.1.0"
    database_url: str | None = Field(default=None, repr=False)
    knowledge_api_token: str | None = Field(default=None, repr=False)
    tesseract_cmd: str | None = Field(default=None, repr=False)
    supabase_url: str | None = Field(default=None, repr=False)
    supabase_service_role_key: str | None = Field(default=None, repr=False)
    knowledge_storage_bucket: str = "knowledge-sources"
    auto_process_uploads: bool = True
    default_provider: str = "mock"
    fast_provider: str = "mock"
    complex_provider: str = "openai"
    marking_provider: str = "openai"
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    openai_api_key: str | None = Field(default=None, repr=False)
    openai_model: str = "gpt-4.1-mini"
    openai_realtime_model: str = "gpt-realtime-2.1"
    openai_base_url: str = "https://api.openai.com/v1"
    openai_realtime_base_url: str = "https://api.openai.com/v1"
    groq_asr_model: str = "whisper-large-v3"
    openai_api_mode: Literal["responses", "chat_completions"] = "responses"
    groq_api_key: str | None = Field(default=None, repr=False)
    groq_model: str = "llama-3.3-70b-versatile"
    openrouter_api_key: str | None = Field(default=None, repr=False)
    openrouter_model: str = "meta-llama/llama-3.3-70b-instruct"

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
