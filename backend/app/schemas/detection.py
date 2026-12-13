from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator


class PlateResult(BaseModel):
    plate_number: str
    formatted_plate: str
    is_valid_format: bool
    series: Optional[str] = None
    state_code: Optional[str] = None
    state: Optional[str] = None
    region: Optional[str] = None
    confidence: float
    detection_confidence: float
    ocr_confidence: float
    char_confidences: list[float]
    bbox_coordinates: list[int]
    cropped_image: str
    record_id: Optional[int] = None


class DetectionResponse(BaseModel):
    success: bool
    plates_found: int
    plates: list[PlateResult]
    # Fields for the best plate, kept for older clients.
    plate_number: str = ""
    confidence: float = 0.0
    bbox_coordinates: list[int] = Field(default_factory=list)
    cropped_image: Optional[str] = None
    record_id: Optional[int] = None
    annotated_image: Optional[str] = None
    original_image_url: Optional[str] = None
    ai_insights: Optional[dict[str, Any]] = None
    image_size: list[int]
    processing_time_ms: float
    message: str


class PlateUpdateRequest(BaseModel):
    plate_number: str

    @field_validator("plate_number")
    @classmethod
    def clean(cls, v: str) -> str:
        v = "".join(ch for ch in v.upper() if ch.isalnum())
        if not 3 <= len(v) <= 15:
            raise ValueError("Plate number must be 3-15 letters or digits")
        return v


class HistoryResponse(BaseModel):
    total: int
    records: list[dict[str, Any]]


class StatsResponse(BaseModel):
    total_scans: int
    verified: int
    valid_format: int
    average_confidence: float
    top_states: list[dict[str, Any]]
    last_7_days: list[dict[str, Any]]
