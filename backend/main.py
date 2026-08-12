"""Vercel's zero-config Python/FastAPI detection expects an ASGI `app`
in a root-level main.py. The real app lives in app/main.py (kept as a
package so local dev via `uvicorn app.main:app` still works); this just
re-exports it."""
from app.main import app  # noqa: F401
