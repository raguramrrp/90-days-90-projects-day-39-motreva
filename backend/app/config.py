from __future__ import annotations

from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "MOTRÉVA"
    APP_TAGLINE: str = "The Art of Personal Motion"
    APP_ENV: str = "development"
    APP_HOST: str = "127.0.0.1"
    APP_PORT: int = 8000
    DEBUG: bool = False

    DATABASE_URL: str = f"sqlite:///{(ROOT_DIR / 'data' / 'motreva.db').as_posix()}"

    SECRET_KEY: str = "motreva-dev-secret-change-in-production-9f8e7d6c5b4a"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    ADMIN_EMAIL: str = "curator@motreva.local"
    ADMIN_PASSWORD: str = "MotrevaAdmin!2026"
    DEMO_USER_EMAIL: str = "collector@motreva.local"
    DEMO_USER_PASSWORD: str = "MotrevaUser!2026"

    DEFAULT_CURRENCY: str = "INR"
    TAX_RATE_PERCENT: float = 18.0

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    CORS_ORIGINS: str = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000,http://localhost:8000"
    MAX_ASSET_UPLOAD_MB: int = 50

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def assets_dir(self) -> Path:
        return ROOT_DIR / "assets"

    @property
    def models_dir(self) -> Path:
        return ROOT_DIR / "assets" / "models"


@lru_cache
def get_settings() -> Settings:
    return Settings()
