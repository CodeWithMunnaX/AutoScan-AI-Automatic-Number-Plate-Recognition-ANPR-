"""Keeps each visitor's scans private without a login.

The first saved scan gives the browser a random key in a cookie. Scans are stored under a hash of that key, and only
the browser that holds the key can see, correct or delete them. Clearing the cookie loses access to those scans.
"""
import hashlib
import secrets

from fastapi import Request, Response

COOKIE = "autoscan_visitor"
MAX_AGE = 365 * 24 * 3600
SAMPLE = "sample"  # owner of the sample scans, which everyone may see and nobody may change


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def current(request: Request) -> str | None:
    """Owner id of this browser, or None when it has not saved a scan yet."""
    key = request.cookies.get(COOKIE)
    return _hash(key) if key else None


def current_or_new(request: Request, response: Response) -> str:
    key = request.cookies.get(COOKIE) or secrets.token_urlsafe(32)
    https = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip() == "https"
    response.set_cookie(COOKIE, key, max_age=MAX_AGE, httponly=True, samesite="lax", secure=https)
    return _hash(key)
