from fastapi import APIRouter
from sqlalchemy import text

from app.config import settings
from app.database import engine

router = APIRouter(tags=["System"])


@router.get("/api/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db = "connected"
    except Exception:
        db = "unreachable"
    return {
        "status": "ok" if db == "connected" else "degraded",
        "database": db,
        "database_kind": engine.dialect.name,
        "detector_model": settings.DETECTOR_MODEL,
        "ocr_model": settings.OCR_MODEL,
        "cloudinary": settings.cloudinary_enabled,
        "gemini": settings.gemini_enabled,
    }
