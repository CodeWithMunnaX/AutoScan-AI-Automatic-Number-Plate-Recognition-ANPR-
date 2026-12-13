"""Indian number plate rules: normalisation, format check and state lookup.

Works fully offline, so plate validation never depends on an LLM.

Formats handled
- Standard (MV Act):  SS DD L{0,3} NNNN   e.g. MH 12 AB 1234, DL 3C AB 1234, KA 01 1234
- Bharat series (BH): YY BH NNNN L{1,2}    e.g. 22 BH 1234 AA
"""
from __future__ import annotations

import re
from dataclasses import dataclass

STATE_CODES: dict[str, str] = {
    "AN": "Andaman and Nicobar Islands", "AP": "Andhra Pradesh", "AR": "Arunachal Pradesh",
    "AS": "Assam", "BR": "Bihar", "CG": "Chhattisgarh", "CH": "Chandigarh",
    "DD": "Dadra and Nagar Haveli and Daman and Diu", "DL": "Delhi", "GA": "Goa", "GJ": "Gujarat",
    "HP": "Himachal Pradesh", "HR": "Haryana", "JH": "Jharkhand", "JK": "Jammu and Kashmir",
    "KA": "Karnataka", "KL": "Kerala", "LA": "Ladakh", "LD": "Lakshadweep", "MH": "Maharashtra",
    "ML": "Meghalaya", "MN": "Manipur", "MP": "Madhya Pradesh", "MZ": "Mizoram", "NL": "Nagaland",
    "OD": "Odisha", "OR": "Odisha", "PB": "Punjab", "PY": "Puducherry", "RJ": "Rajasthan",
    "SK": "Sikkim", "TN": "Tamil Nadu", "TR": "Tripura", "TS": "Telangana", "TG": "Telangana",
    "UK": "Uttarakhand", "UA": "Uttarakhand", "UP": "Uttar Pradesh", "WB": "West Bengal",
}

# OCR confusions, applied only where the format says a letter or a digit must be.
TO_DIGIT = {"O": "0", "Q": "0", "D": "0", "I": "1", "L": "1", "T": "1", "Z": "2", "S": "5", "B": "8", "G": "6", "A": "4"}
TO_LETTER = {"0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G", "4": "A"}

STANDARD_RE = re.compile(r"^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$")
BH_RE = re.compile(r"^(\d{2})(BH)(\d{4})([A-Z]{1,2})$")


@dataclass(frozen=True)
class IndianPlate:
    raw: str
    normalized: str
    formatted: str
    valid: bool
    series: str | None  # "standard" | "bharat" | None
    state_code: str | None
    state: str | None


def _clean(text: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (text or "").upper())


def _force(chars: list[str], idx: int, kind: str) -> None:
    c = chars[idx]
    if kind == "digit" and not c.isdigit():
        chars[idx] = TO_DIGIT.get(c, c)
    elif kind == "letter" and not c.isalpha():
        chars[idx] = TO_LETTER.get(c, c)


def _fix_standard(text: str) -> str:
    """Repair a likely-standard plate: 2 letters, 1-2 digits, 0-3 letters, 4 digits."""
    if len(text) < 6:
        return text
    chars = list(text)
    for i in (0, 1):
        _force(chars, i, "letter")
    for i in range(len(chars) - 4, len(chars)):
        _force(chars, i, "digit")
    if len(chars) > 6:
        _force(chars, 2, "digit")
    return "".join(chars)


def _fix_bh(text: str) -> str:
    chars = list(text)
    for i in (0, 1, 4, 5, 6, 7):
        if i < len(chars):
            _force(chars, i, "digit")
    for i in range(8, len(chars)):
        _force(chars, i, "letter")
    return "".join(chars)


def parse(text: str) -> IndianPlate:
    raw = text or ""
    cleaned = _clean(raw)

    looks_bh = len(cleaned) in (9, 10) and cleaned[2:4] in ("BH", "8H", "B4")
    candidate = _fix_bh(cleaned[:2] + "BH" + cleaned[4:]) if looks_bh else _fix_standard(cleaned)

    m = BH_RE.match(candidate)
    if m:
        yy, _, num, letters = m.groups()
        return IndianPlate(raw, candidate, f"{yy} BH {num} {letters}", True, "bharat", None, None)

    m = STANDARD_RE.match(candidate)
    if m and m.group(1) in STATE_CODES:
        state, district, series, num = m.groups()
        if state == "DL" and len(district) == 1 and series:
            # Delhi plates carry a vehicle-class letter after a one-digit district: DL 3C AB 1234
            district, series = district + series[0], series[1:]
        formatted = " ".join(p for p in (state, district, series, num) if p)
        return IndianPlate(raw, candidate, formatted, True, "standard", state, STATE_CODES[state])

    return IndianPlate(raw, cleaned, cleaned, False, None, None, None)
