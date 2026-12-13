"""Optional image storage on Cloudinary's free plan. Skipped when not configured."""
import logging

from app.config import settings

logger = logging.getLogger("anpr.cloudinary")


def upload_image_bytes(image_bytes: bytes, folder: str = "autoscan") -> str | None:
    if not settings.cloudinary_enabled:
        return None
    try:
        import cloudinary
        import cloudinary.uploader

        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )
        result = cloudinary.uploader.upload(image_bytes, folder=folder, resource_type="image")
        return result.get("secure_url")
    except Exception as exc:
        logger.warning("Cloudinary upload failed: %s", exc)
        return None
