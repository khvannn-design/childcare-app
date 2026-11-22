from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Childcare API"
    DATABASE_URL: str = "sqlite:///./childcare.db"
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8"
    )
    GEMINI_API_KEY: str
    GEMINI_MODEL: str = "gemini-2.5-flash"


settings = Settings()