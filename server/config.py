"""Environment-driven configuration for JanSetu AI."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(env_path: Path) -> None:
    """Load simple KEY=VALUE lines from .env if present without overriding env."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


_load_dotenv(BASE_DIR / ".env")


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    host: str
    port: int
    env: str
    database_url: str
    db_path: Path
    upload_dir: Path
    frontend_dir: Path
    session_secret: str
    session_ttl_seconds: int
    cookie_secure: bool
    use_https: bool
    cert_file: Path
    key_file: Path
    gemini_api_key: str
    gemini_model: str
    gemini_timeout_seconds: int
    openai_api_key: str
    whisper_model: str
    allow_demo_reset: bool
    max_upload_bytes: int


def get_settings() -> Settings:
    env = os.environ.get("JANSETU_ENV", "development").strip().lower()
    data_dir = Path(os.environ.get("JANSETU_DATA_DIR", str(BASE_DIR / "data")))
    db_path = Path(os.environ.get("JANSETU_DB_PATH", str(data_dir / "jansetu.db")))
    upload_dir = Path(os.environ.get("JANSETU_UPLOAD_DIR", str(data_dir / "uploads")))
    frontend_dir = Path(os.environ.get("JANSETU_FRONTEND_DIR", str(BASE_DIR / "frontend")))

    secret = os.environ.get("JANSETU_SESSION_SECRET", "").strip()
    if not secret:
        secret_file = data_dir / ".session_secret"
        data_dir.mkdir(parents=True, exist_ok=True)
        if secret_file.exists():
            secret = secret_file.read_text(encoding="utf-8").strip()
        else:
            secret = secrets.token_hex(32)
            secret_file.write_text(secret, encoding="utf-8")

    use_https = _as_bool(os.environ.get("JANSETU_HTTPS"), default=False)
    cookie_secure = _as_bool(os.environ.get("JANSETU_COOKIE_SECURE"), default=use_https)
    database_url = (
        os.environ.get("DATABASE_URL", "").strip()
        or os.environ.get("SUPABASE_DB_URL", "").strip()
    )

    return Settings(
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "8000")),
        env=env,
        database_url=database_url,
        db_path=db_path,
        upload_dir=upload_dir,
        frontend_dir=frontend_dir,
        session_secret=secret,
        session_ttl_seconds=int(os.environ.get("JANSETU_SESSION_TTL", str(7 * 24 * 3600))),
        cookie_secure=cookie_secure,
        use_https=use_https,
        cert_file=Path(os.environ.get("JANSETU_CERT_FILE", str(BASE_DIR / ".certs" / "jansetu-local.crt"))),
        key_file=Path(os.environ.get("JANSETU_KEY_FILE", str(BASE_DIR / ".certs" / "jansetu-local.key"))),
        gemini_api_key=os.environ.get("GEMINI_API_KEY", "").strip(),
        gemini_model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        gemini_timeout_seconds=int(os.environ.get("GEMINI_TIMEOUT_SECONDS", "12")),
        openai_api_key=os.environ.get("OPENAI_API_KEY", "").strip(),
        whisper_model=os.environ.get("WHISPER_MODEL", "whisper-1").strip(),
        allow_demo_reset=_as_bool(os.environ.get("ALLOW_DEMO_RESET"), default=(env != "production")),
        max_upload_bytes=int(os.environ.get("MAX_UPLOAD_BYTES", str(2 * 1024 * 1024))),
    )
