"""Application settings, read from environment variables (or backend/.env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


# Database: SQLite file by default; set DATABASE_URL for PostgreSQL / MySQL, e.g.
#   postgresql+psycopg://user:pass@localhost:5432/resume_db
DATABASE_URL = _env("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'resume.db').as_posix()}")

# Used to hash anonymous analytics ids. Never hardcoded: set SECRET_KEY, or a random key is
# generated once and kept in backend/.secret_key (git-ignored, never sent to the browser).
def _secret_key() -> str:
    key = _env("SECRET_KEY")
    if key and key not in ("change-me", "please-change-this-secret"):
        return key
    path = BASE_DIR / ".secret_key"
    if path.exists():
        return path.read_text().strip()
    import secrets
    key = secrets.token_urlsafe(48)
    path.write_text(key)
    return key


SECRET_KEY = _secret_key()

# AI provider: "auto" picks Gemini, OpenAI or Anthropic (in that order) if a key is set,
# otherwise the built-in offline NLP engine. Force one with "gemini", "openai",
# "anthropic" or "offline". Gemini/Gemma runs through LangChain + LangGraph.
AI_PROVIDER = _env("AI_PROVIDER", "auto").lower()
GOOGLE_API_KEY = _env("GOOGLE_API_KEY") or _env("GEMINI_API_KEY")
GEMINI_MODEL = _env("GEMINI_MODEL", "gemma-4-31b-it")
OPENAI_API_KEY = _env("OPENAI_API_KEY")
OPENAI_BASE_URL = _env("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
OPENAI_MODEL = _env("OPENAI_MODEL", "gpt-4o-mini")
ANTHROPIC_API_KEY = _env("ANTHROPIC_API_KEY")
ANTHROPIC_MODEL = _env("ANTHROPIC_MODEL", "claude-haiku-5-5")
AI_TIMEOUT_SECONDS = float(_env("AI_TIMEOUT_SECONDS", "60"))
# Gemma 4 31B on the shared Gemini API can queue for a while when it is busy
GEMINI_TIMEOUT_SECONDS = float(_env("GEMINI_TIMEOUT_SECONDS", "90"))

# Public address of the site (used in sitemap.xml, robots.txt and canonical links)
SITE_URL = _env("SITE_URL", "http://localhost:8000").rstrip("/")
# Behind HTTPS (any real deployment): redirect http -> https and send HSTS.
# Defaults to on when SITE_URL starts with https://
FORCE_HTTPS = _env("FORCE_HTTPS", "true" if SITE_URL.startswith("https://") else "false").lower() in ("1", "true", "yes")
# Key for the /stats analytics page. Empty = it only opens on the computer running the server.
STATS_KEY = _env("STATS_KEY")

FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
CORS_ORIGINS = [o for o in _env("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o]
