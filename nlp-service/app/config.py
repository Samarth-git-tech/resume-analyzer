import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator

class Settings(BaseSettings):
    NLP_SERVICE_KEY: str
    ENV: str = "development"
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    USE_EMBEDDINGS: bool = True

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(__file__), "..", ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @field_validator("NLP_SERVICE_KEY")
    @classmethod
    def validate_key(cls, v: str) -> str:
        key = v.strip()
        if not key or len(key) < 32:
            raise ValueError("NLP_SERVICE_KEY must be at least 32 characters long.")
        if key.lower().startswith(("replace_with", "placeholder", "local_nlp_service_internal_secret_key")):
            raise ValueError("NLP_SERVICE_KEY must be a real secure key, not a placeholder.")
        return key

settings = Settings()

