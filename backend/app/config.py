from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'aftersignal.db').as_posix()}"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AfterSignal API"
    database_url: str = ""
    duplicate_radius_meters: float = 120.0
    confirmation_threshold: int = 2
    admin_passcode: str = "aftersignal-admin"
    upload_dir: Path = BASE_DIR / "uploads"

    @property
    def effective_database_url(self) -> str:
        url = (self.database_url or "").strip()
        return url if url else DEFAULT_SQLITE_URL


settings = Settings()
settings.upload_dir.mkdir(parents=True, exist_ok=True)
