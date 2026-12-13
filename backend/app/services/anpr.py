"""Plate detection + recognition on CPU with small ONNX models.

- Detector: YOLOv9-tiny trained on licence plates (open-image-models), returns every plate box.
- Reader:   CCT plate OCR trained on plates from 65+ countries (fast-plate-ocr), with per-character
            confidence.

Both run on onnxruntime only (no PyTorch), load in well under a second and need ~150 MB RAM,
so the API fits a free 512 MB instance. Models are downloaded at image build time.
"""
from __future__ import annotations

import base64
import logging
import threading
import time
from dataclasses import dataclass

import cv2
import numpy as np

from app.config import settings
from app.services import india

logger = logging.getLogger("anpr.engine")

_lock = threading.Lock()
_detector = None
_reader = None


def _load() -> tuple[object, object]:
    global _detector, _reader
    if _detector is None or _reader is None:
        with _lock:
            if _detector is None:
                from open_image_models import create_detector

                _detector = create_detector(settings.DETECTOR_MODEL, conf_thresh=settings.DETECTION_THRESHOLD)
            if _reader is None:
                from fast_plate_ocr import LicensePlateRecognizer

                _reader = LicensePlateRecognizer(settings.OCR_MODEL, device="cpu")
    return _detector, _reader


def warm_up() -> None:
    t = time.perf_counter()
    _load()
    logger.info("ANPR models ready in %.0f ms", (time.perf_counter() - t) * 1000)


@dataclass
class PlateRead:
    text: str
    formatted: str
    valid_indian: bool
    series: str | None
    state_code: str | None
    state: str | None
    region: str | None
    detection_confidence: float
    ocr_confidence: float
    char_confidences: list[float]
    bbox: list[int]
    crop_jpeg_b64: str

    @property
    def confidence(self) -> float:
        """Overall score 0-100: OCR certainty weighted over detection certainty."""
        return round(100 * (0.35 * self.detection_confidence + 0.65 * self.ocr_confidence), 1)


def _pad_box(x1: int, y1: int, x2: int, y2: int, w: int, h: int, frac: float = 0.06) -> tuple[int, int, int, int]:
    px, py = int((x2 - x1) * frac), int((y2 - y1) * frac)
    return max(0, x1 - px), max(0, y1 - py), min(w, x2 + px), min(h, y2 + py)


def _encode_jpeg(img: np.ndarray, quality: int = 85) -> str:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode() if ok else ""


def read_plates(image_bgr: np.ndarray, max_plates: int = 5) -> list[PlateRead]:
    detector, reader = _load()
    h, w = image_bgr.shape[:2]
    detections = sorted(detector.predict(image_bgr), key=lambda d: d.confidence, reverse=True)[:max_plates]

    crops, boxes, det_confs = [], [], []
    for d in detections:
        b = d.bounding_box
        x1, y1, x2, y2 = _pad_box(int(b.x1), int(b.y1), int(b.x2), int(b.y2), w, h)
        if x2 - x1 < 8 or y2 - y1 < 4:
            continue
        crops.append(image_bgr[y1:y2, x1:x2])
        boxes.append([x1, y1, x2, y2])
        det_confs.append(float(d.confidence))

    if not crops:
        return []

    mode = getattr(reader.config, "image_color_mode", "grayscale")
    conv = cv2.COLOR_BGR2RGB if mode == "rgb" else cv2.COLOR_BGR2GRAY
    preds = reader.run([cv2.cvtColor(c, conv) for c in crops], return_confidence=True)

    results = []
    for crop, box, det_conf, pred in zip(crops, boxes, det_confs, preds):
        probs = [float(p) for p in (pred.char_probs if pred.char_probs is not None else [])][: len(pred.plate)]
        ocr_conf = float(np.mean(probs)) if probs else 0.0
        parsed = india.parse(pred.plate)
        results.append(
            PlateRead(
                text=parsed.normalized,
                formatted=parsed.formatted,
                valid_indian=parsed.valid,
                series=parsed.series,
                state_code=parsed.state_code,
                state=parsed.state,
                region=getattr(pred, "region", None),
                detection_confidence=round(det_conf, 4),
                ocr_confidence=round(ocr_conf, 4),
                char_confidences=[round(p, 3) for p in probs],
                bbox=box,
                crop_jpeg_b64=_encode_jpeg(crop),
            )
        )
    return results


def annotate(image_bgr: np.ndarray, plates: list[PlateRead]) -> np.ndarray:
    out = image_bgr.copy()
    for p in plates:
        x1, y1, x2, y2 = p.bbox
        cv2.rectangle(out, (x1, y1), (x2, y2), (0, 200, 255), max(2, out.shape[1] // 400))
        label = p.formatted or p.text
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
        cv2.rectangle(out, (x1, max(0, y1 - th - 10)), (x1 + tw + 8, y1), (0, 200, 255), -1)
        cv2.putText(out, label, (x1 + 4, y1 - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (20, 20, 20), 2, cv2.LINE_AA)
    return out
