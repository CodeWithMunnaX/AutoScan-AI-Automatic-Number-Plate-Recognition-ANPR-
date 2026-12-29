import json
import logging
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.detection import DetectionRecord
from app.schemas.detection import DetectionResponse, HistoryResponse, PlateResult, PlateUpdateRequest, StatsResponse
from app.services import anpr, india, visitor
from app.services.cloudinary_service import upload_image_bytes
from app.services.gemini_service import describe_vehicle

logger = logging.getLogger("anpr.routes.detection")
router = APIRouter(tags=["Detection"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp"}
MAX_SIDE = 1920  # larger photos are downscaled before inference; plates stay readable


def _visible(request: Request, response: Response):
    """Condition for the scans this browser may see: its own and the samples."""
    response.headers["Cache-Control"] = "private, no-store"
    owner = visitor.current(request)
    sample = DetectionRecord.owner == visitor.SAMPLE
    return or_(sample, DetectionRecord.owner == owner) if owner else sample


def _own_record(record_id: int, request: Request, db: Session) -> DetectionRecord:
    record = db.get(DetectionRecord, record_id)
    if record and record.owner == visitor.SAMPLE:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This is a sample scan. Scan your own photo to try this.")
    # Someone else's scan gets the same answer as one that does not exist
    if not record or not record.owner or record.owner != visitor.current(request):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Scan not found")
    return record


def _decode(file_bytes: bytes) -> np.ndarray:
    image = cv2.imdecode(np.frombuffer(file_bytes, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Could not read the image. Try a JPG or PNG file.")
    h, w = image.shape[:2]
    scale = MAX_SIDE / max(h, w)
    if scale < 1:
        image = cv2.resize(image, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return image


@router.post("/api/detect-plate", response_model=DetectionResponse)
async def detect_plate(
    request: Request,
    response: Response,
    file: UploadFile = File(...),
    save: bool = Query(True, description="Store the result in scan history"),
    describe: bool = Query(False, description="Ask Gemini to describe the vehicle (needs GEMINI_API_KEY)"),
    db: Session = Depends(get_db),
):
    started = time.perf_counter()
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Upload a JPG, PNG, WEBP or BMP image.")

    file_bytes = await file.read()
    if len(file_bytes) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"Image is larger than {settings.MAX_UPLOAD_MB} MB.")

    image = _decode(file_bytes)
    plates = await run_in_threadpool(anpr.read_plates, image)
    annotated = anpr.annotate(image, plates) if plates else image

    insights = None
    original_url = None
    if plates and describe:
        ok, jpg = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 80])
        insights = await run_in_threadpool(describe_vehicle, jpg.tobytes() if ok else b"")
    if plates and save and settings.cloudinary_enabled:
        original_url = await run_in_threadpool(upload_image_bytes, file_bytes, "autoscan/originals")

    elapsed = round((time.perf_counter() - started) * 1000, 1)
    results: list[PlateResult] = []
    owner = visitor.current_or_new(request, response) if plates and save else None
    for p in plates:
        record_id = None
        if save:
            try:
                rec = DetectionRecord(
                    owner=owner,
                    plate_number=p.text,
                    formatted_plate=p.formatted,
                    state=p.state,
                    is_valid_format=p.valid_indian,
                    confidence=p.confidence,
                    bbox_coordinates=json.dumps(p.bbox),
                    original_image_url=original_url,
                    cropped_image_url=p.crop_jpeg_b64 if len(p.crop_jpeg_b64) < 60_000 else None,
                    ai_insights=json.dumps(insights) if insights else None,
                    processing_time_ms=elapsed,
                )
                db.add(rec)
                db.commit()
                record_id = rec.id
            except Exception as exc:  # history is best-effort; the read itself still succeeds
                db.rollback()
                logger.warning("Could not save detection: %s", exc)
        results.append(
            PlateResult(
                plate_number=p.text,
                formatted_plate=p.formatted,
                is_valid_format=p.valid_indian,
                series=p.series,
                state_code=p.state_code,
                state=p.state,
                region=p.region,
                confidence=p.confidence,
                detection_confidence=p.detection_confidence,
                ocr_confidence=p.ocr_confidence,
                char_confidences=p.char_confidences,
                bbox_coordinates=p.bbox,
                cropped_image=p.crop_jpeg_b64,
                record_id=record_id,
            )
        )

    best = results[0] if results else None
    return DetectionResponse(
        success=bool(results),
        plates_found=len(results),
        plates=results,
        plate_number=best.plate_number if best else "",
        confidence=best.confidence if best else 0.0,
        bbox_coordinates=best.bbox_coordinates if best else [],
        cropped_image=best.cropped_image if best else None,
        record_id=best.record_id if best else None,
        annotated_image=anpr._encode_jpeg(annotated, 80),
        original_image_url=original_url,
        ai_insights=insights,
        image_size=[int(image.shape[1]), int(image.shape[0])],
        processing_time_ms=round((time.perf_counter() - started) * 1000, 1),
        message=f"Found {len(results)} plate(s)" if results else "No number plate found. Try a closer, straighter photo.",
    )


@router.get("/api/history", response_model=HistoryResponse)
def history(
    request: Request,
    response: Response,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    q: str | None = Query(None, description="Search by plate text"),
    state: str | None = None,
    verified: bool | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(DetectionRecord).filter(_visible(request, response))
    if q:
        query = query.filter(DetectionRecord.plate_number.ilike(f"%{''.join(c for c in q.upper() if c.isalnum())}%"))
    if state:
        query = query.filter(DetectionRecord.state == state)
    if verified is not None:
        query = query.filter(DetectionRecord.is_verified == verified)
    total = query.count()
    rows = query.order_by(DetectionRecord.created_at.desc()).offset(offset).limit(limit).all()
    return HistoryResponse(total=total, records=[r.to_dict() for r in rows])


@router.get("/api/stats", response_model=StatsResponse)
def stats(request: Request, response: Response, db: Session = Depends(get_db)):
    visible = _visible(request, response)
    total = db.query(func.count(DetectionRecord.id)).filter(visible).scalar() or 0
    verified = db.query(func.count(DetectionRecord.id)).filter(visible, DetectionRecord.is_verified.is_(True)).scalar() or 0
    valid = db.query(func.count(DetectionRecord.id)).filter(visible, DetectionRecord.is_valid_format.is_(True)).scalar() or 0
    avg = db.query(func.avg(DetectionRecord.confidence)).filter(visible).scalar() or 0.0
    top = (
        db.query(DetectionRecord.state, func.count(DetectionRecord.id))
        .filter(visible, DetectionRecord.state.isnot(None))
        .group_by(DetectionRecord.state)
        .order_by(func.count(DetectionRecord.id).desc())
        .limit(5)
        .all()
    )
    since = datetime.now(timezone.utc) - timedelta(days=6)
    recent = db.query(DetectionRecord.created_at).filter(visible, DetectionRecord.created_at >= since.replace(hour=0, minute=0, second=0, microsecond=0)).all()
    per_day = Counter(r[0].date().isoformat() for r in recent if r[0])
    days = [(since + timedelta(days=i)).date().isoformat() for i in range(7)]
    return StatsResponse(
        total_scans=total,
        verified=verified,
        valid_format=valid,
        average_confidence=round(float(avg), 1),
        top_states=[{"state": s, "count": c} for s, c in top],
        last_7_days=[{"date": d, "count": per_day.get(d, 0)} for d in days],
    )


@router.put("/api/plates/{record_id}")
def update_plate(record_id: int, payload: PlateUpdateRequest, request: Request, db: Session = Depends(get_db)):
    record = _own_record(record_id, request, db)
    parsed = india.parse(payload.plate_number)
    record.plate_number = parsed.normalized
    record.formatted_plate = parsed.formatted
    record.state = parsed.state
    record.is_valid_format = parsed.valid
    record.is_verified = True
    db.commit()
    db.refresh(record)
    return {"success": True, "record": record.to_dict()}


@router.delete("/api/plates/{record_id}")
def delete_plate(record_id: int, request: Request, db: Session = Depends(get_db)):
    record = _own_record(record_id, request, db)
    db.delete(record)
    db.commit()
    return {"success": True}
