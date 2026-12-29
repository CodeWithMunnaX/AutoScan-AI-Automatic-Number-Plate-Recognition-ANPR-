"""Sample scans for an empty database, so the dashboard and the history have something to show.

They are added once, on the first start. A database that already has scans is left alone. The plates are made up and
the small pictures are drawn here, so no real vehicle is shown.
SEED_DEMO=true or false decides; without it every start outside Render counts as a first try-out.
"""
import base64
import logging
import os
import random
from datetime import datetime, timedelta, timezone

import cv2
import numpy as np
from sqlalchemy.orm import Session

from app.models.detection import DetectionRecord
from app.services import india
from app.services.visitor import SAMPLE

logger = logging.getLogger("anpr.seed")

# (state code, how many scans)
STATES = (("BR", 9), ("DL", 8), ("MH", 7), ("KA", 5), ("UP", 5), ("WB", 3), ("TN", 3), ("GJ", 2), ("RJ", 2))
BHARAT = 3
UNREADABLE = ("5AU5341", "KL7X", "TEMP2291")  # not in the Indian format
LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ"


def wanted() -> bool:
    choice = os.getenv("SEED_DEMO", "").strip().lower()
    return choice in ("true", "1") if choice else not os.getenv("RENDER")


def _picture(text: str) -> str:
    plate = np.full((60, 260, 3), 245, np.uint8)
    cv2.rectangle(plate, (2, 2), (257, 57), (40, 40, 40), 2)
    width = cv2.getTextSize(text, cv2.FONT_HERSHEY_DUPLEX, 0.9, 2)[0][0]
    cv2.putText(plate, text, ((260 - width) // 2, 41), cv2.FONT_HERSHEY_DUPLEX, 0.9, (25, 25, 25), 2, cv2.LINE_AA)
    jpg = cv2.imencode(".jpg", plate, [cv2.IMWRITE_JPEG_QUALITY, 80])[1]
    return "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode()


def fill_if_empty(db: Session) -> int:
    if db.query(DetectionRecord.id).first():
        return 0
    dice = random.Random(26)
    letters = lambda n: "".join(dice.choices(LETTERS, k=n))  # noqa: E731
    plates = [f"{code}{dice.randint(1, 20):02}{letters(2)}{dice.randint(1, 9999):04}" for code, n in STATES for _ in range(n)]
    plates += [f"{dice.randint(21, 26)}BH{dice.randint(1, 9999):04}{letters(2)}" for _ in range(BHARAT)]
    plates += UNREADABLE
    dice.shuffle(plates)

    now = datetime.now(timezone.utc)
    for text in plates:
        plate = india.parse(text)
        when = now - timedelta(days=dice.triangular(0, 13, 1), minutes=dice.randint(5, 300))
        x, y = dice.randint(80, 700), dice.randint(200, 500)
        db.add(DetectionRecord(
            owner=SAMPLE,
            plate_number=plate.normalized, formatted_plate=plate.formatted, state=plate.state, is_valid_format=plate.valid,
            confidence=round(dice.uniform(84, 99) if plate.valid else dice.uniform(52, 75), 1),
            bbox_coordinates=f"[{x}, {y}, {x + 260}, {y + 60}]", cropped_image_url=_picture(plate.formatted),
            is_verified=plate.valid and dice.random() < 0.35, processing_time_ms=round(dice.uniform(80, 160), 1),
            created_at=when, updated_at=when,
        ))
    db.commit()
    logger.info("Empty database: %d sample scans added.", len(plates))
    return len(plates)
