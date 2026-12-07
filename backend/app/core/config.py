from typing import List

import warnings

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "NavinMed"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    DATABASE_URL: str = ""
    SECRET_KEY: str = "change-this-secret-key"
    ALGORITHM: str = "HS256"

    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    ADMIN_EMAIL: str = "admin@navinmed.com"
    ADMIN_PASSWORD_HASH: str = ""
    ADMIN_NOM: str = "Admin"
    ADMIN_PRENOM: str = "NavinMed"

    LOGIN_RATE_LIMIT: str = "5/minute"
    FORGOT_PASSWORD_RATE_LIMIT: str = "3/minute"
    RESET_PASSWORD_RATE_LIMIT: str = "5/minute"

    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_FROM: str = ""
    MAIL_PORT: int = 587
    MAIL_SERVER: str = "smtp.gmail.com"
    MAIL_FROM_NAME: str = "NavinMed"

    FRONTEND_URL: str = "http://localhost:3000"

    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_KEY: str = ""
    SUPABASE_BUCKET: str = "medical-documents"
    SUPABASE_VERIFICATION_BUCKET: str = "documents-verification"
    
    TESSERACT_CMD: str = ""
    TESSERACT_PATH: str = ""

    OPENROUTER_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    DEEPSEEK_API_KEY: str = ""
    NVIDIA_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    SMS_ENABLED: bool = False
    SMS_PROVIDER: str = "mock"

    TWILIO_ACCOUNT_SID: str | None = None
    TWILIO_AUTH_TOKEN: str | None = None
    TWILIO_PHONE_NUMBER: str | None = None

    INFOBIP_API_KEY: str = ""
    INFOBIP_BASE_URL: str = ""

    @model_validator(mode="after")
    def check_secret_key(self):
        """Refuse to start in production with a weak/default JWT secret."""
        weak = (
            not self.SECRET_KEY
            or self.SECRET_KEY.startswith("change-this-secret-key")
            or len(self.SECRET_KEY) < 32
        )
        if weak:
            if self.DEBUG:
                warnings.warn(
                    "SECRET_KEY is weak or default - OK for local DEBUG only.",
                    stacklevel=2,
                )
            else:
                raise ValueError(
                    "SECRET_KEY is missing/weak. Set a random value of 32+ chars in backend/.env "
                    "(e.g. python -c \"import secrets; print(secrets.token_urlsafe(48))\")."
                )
        return self

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                return []

            if value.startswith("["):
                import json
                return json.loads(value)

            return [item.strip() for item in value.split(",") if item.strip()]

        return value

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
