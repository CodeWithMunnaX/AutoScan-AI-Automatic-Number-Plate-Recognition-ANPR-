import json
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text

from app.database import Base
from app.services.visitor import SAMPLE


def _now() -> datetime:
    return datetime.now(timezone.utc)


class DetectionRecord(Base):
    __tablename__ = "detection_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    # Who saved it (see services/visitor.py). Empty on scans from before this column: nobody sees those.
    owner = Column(String(64), nullable=True, index=True)
    plate_number = Column(String(64), index=True, nullable=False)
    formatted_plate = Column(String(64), nullable=True)
    state = Column(String(64), nullable=True, index=True)
    is_valid_format = Column(Boolean, default=False)
    confidence = Column(Float, default=0.0)
    bbox_coordinates = Column(String(256), nullable=True)  # JSON "[x1, y1, x2, y2]"
    original_image_url = Column(Text, nullable=True)
    cropped_image_url = Column(Text, nullable=True)  # Cloudinary URL or small base64 data URI
    ai_insights = Column(Text, nullable=True)  # JSON
    is_verified = Column(Boolean, default=False)  # True once a person confirmed/edited the text
    processing_time_ms = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, index=True)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    def to_dict(self) -> dict:
        insights = None
        if self.ai_insights:
            try:
                insights = json.loads(self.ai_insights)
            except ValueError:
                insights = None
        return {
            "id": self.id,
            "is_sample": self.owner == SAMPLE,
            "plate_number": self.plate_number,
            "formatted_plate": self.formatted_plate or self.plate_number,
            "state": self.state,
            "is_valid_format": bool(self.is_valid_format),
            "confidence": round(self.confidence or 0.0, 1),
            "bbox_coordinates": self.bbox_coordinates,
            "original_image_url": self.original_image_url,
            "cropped_image_url": self.cropped_image_url,
            "ai_insights": insights,
            "is_verified": bool(self.is_verified),
            "processing_time_ms": self.processing_time_ms,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
