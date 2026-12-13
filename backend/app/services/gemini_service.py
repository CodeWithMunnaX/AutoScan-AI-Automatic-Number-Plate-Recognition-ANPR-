"""Optional vehicle description with Gemini (free tier is enough).

Plate text always comes from the local OCR model; Gemini is only asked to describe the
vehicle (type, colour, likely make) and is skipped entirely when GEMINI_API_KEY is unset.
Nothing here invents a fallback answer: on any failure it returns None.
"""
import base64
import json
import logging

import requests

from app.config import settings

logger = logging.getLogger("anpr.gemini")

MODELS = ["gemini-flash-latest", "gemini-2.5-flash-lite"]
URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

PROMPT = """Look at the vehicle in this photo. Reply with JSON only:
{"vehicle_type": "car | motorcycle | scooter | auto-rickshaw | bus | truck | other",
 "color": "main body colour",
 "make_guess": "manufacturer if clearly identifiable, else null",
 "plate_style": "e.g. white private, yellow commercial, green EV, black rental, red temporary, or null",
 "notes": "one short sentence, or null"}
Do not read or guess the registration number."""


def describe_vehicle(image_jpeg: bytes) -> dict | None:
    if not settings.gemini_enabled or not image_jpeg:
        return None
    body = {
        "contents": [{"parts": [
            {"text": PROMPT},
            {"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(image_jpeg).decode()}},
        ]}],
        "generationConfig": {"temperature": 0, "maxOutputTokens": 300, "responseMimeType": "application/json"},
    }
    headers = {"Content-Type": "application/json", "x-goog-api-key": settings.GEMINI_API_KEY}
    for model in MODELS:
        try:
            res = requests.post(URL.format(model=model), json=body, headers=headers, timeout=20)
        except requests.RequestException as exc:
            logger.warning("Gemini %s request failed: %s", model, exc)
            continue
        if res.status_code == 429:
            logger.info("Gemini %s rate-limited, trying next model", model)
            continue
        if res.status_code != 200:
            logger.warning("Gemini %s returned %s", model, res.status_code)
            continue
        try:
            text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            data = json.loads(text)
            return {k: data.get(k) for k in ("vehicle_type", "color", "make_guess", "plate_style", "notes")} | {"model": model}
        except (KeyError, IndexError, ValueError) as exc:
            logger.warning("Gemini %s gave an unreadable answer: %s", model, exc)
    return None
