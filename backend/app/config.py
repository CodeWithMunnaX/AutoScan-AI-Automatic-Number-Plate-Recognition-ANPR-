import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env")


def _csv(name: str, default: str) -> list[str]:
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    DB_POOL_SIZE: int = int(os.getenv("DB_POOL_SIZE", "3"))

    # Optional integrations. The app works fully without them.
    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Models (see app/services/anpr.py)
    DETECTOR_MODEL: str = os.getenv("DETECTOR_MODEL", "yolo-v9-t-640-license-plate-end2end")
    OCR_MODEL: str = os.getenv("OCR_MODEL", "cct-s-v2-global-model")
    DETECTION_THRESHOLD: float = float(os.getenv("DETECTION_THRESHOLD", "0.4"))

    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "8"))
    ALLOWED_ORIGINS: list[str] = _csv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    PORT: int = int(os.getenv("PORT", "8000"))
    HOST: str = os.getenv("HOST", "0.0.0.0")

    @property
    def cloudinary_enabled(self) -> bool:
        return bool(self.CLOUDINARY_CLOUD_NAME and self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET)

    @property
    def gemini_enabled(self) -> bool:
        return bool(self.GEMINI_API_KEY) and not self.GEMINI_API_KEY.startswith("YOUR_")


settings = Settings()
