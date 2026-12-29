import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import StaticPool

from app.database import SessionLocal, prepare
from app.main import app
from app.models.detection import DetectionRecord
from app.services.visitor import COOKIE, SAMPLE
from tests.conftest import ASSETS


def scan(browser, **params):
    with open(ASSETS / "czech_plate.png", "rb") as f:
        r = browser.post("/api/detect-plate", files={"file": ("car.png", f, "image/png")}, params=params)
    assert r.status_code == 200
    return r


@pytest.fixture
def browsers(client):
    return TestClient(app), TestClient(app)


def test_a_visitor_cannot_see_change_or_delete_scans_of_another(browsers):
    anna, ben = browsers
    record_id = scan(anna).json()["record_id"]
    scan(ben)

    assert record_id in [r["id"] for r in anna.get("/api/history").json()["records"]]
    assert record_id not in [r["id"] for r in ben.get("/api/history").json()["records"]]
    assert anna.get("/api/stats").json()["total_scans"] == ben.get("/api/stats").json()["total_scans"] == 1
    for stranger in (ben, TestClient(app)):
        assert stranger.put(f"/api/plates/{record_id}", json={"plate_number": "MH12AB1234"}).status_code == 404
        assert stranger.delete(f"/api/plates/{record_id}").status_code == 404

    assert anna.put(f"/api/plates/{record_id}", json={"plate_number": "MH12AB1234"}).status_code == 200
    assert anna.delete(f"/api/plates/{record_id}").status_code == 200


def test_cookie_is_hidden_from_scripts_and_the_key_is_not_stored(browsers):
    browser, _ = browsers
    header = scan(browser).headers["set-cookie"].lower()
    assert "httponly" in header and "samesite=lax" in header and "secure" not in header
    with open(ASSETS / "czech_plate.png", "rb") as f:
        live = browser.post("/api/detect-plate", files={"file": ("a.png", f, "image/png")}, headers={"x-forwarded-proto": "https"})
    assert "secure" in live.headers["set-cookie"].lower()
    with SessionLocal() as db:
        assert not db.query(DetectionRecord).filter(DetectionRecord.owner == browser.cookies[COOKIE]).count()


def test_an_unsaved_scan_sets_no_cookie(browsers):
    assert "set-cookie" not in scan(browsers[0], save="false").headers


def test_samples_are_for_everyone_and_old_scans_for_nobody(browsers):
    browser, _ = browsers
    with SessionLocal() as db:
        sample, old = DetectionRecord(plate_number="DL01AB1234", owner=SAMPLE), DetectionRecord(plate_number="DL01AB9999")
        db.add_all([sample, old])
        db.commit()
        sample_id, old_id = sample.id, old.id
    try:
        records = browser.get("/api/history").json()["records"]
        assert [(r["id"], r["is_sample"]) for r in records] == [(sample_id, True)]
        assert browser.delete(f"/api/plates/{sample_id}").status_code == 403
        assert browser.delete(f"/api/plates/{old_id}").status_code == 404
        browser.cookies.set(COOKIE, SAMPLE)
        assert browser.delete(f"/api/plates/{sample_id}").status_code == 403
    finally:
        with SessionLocal() as db:
            db.query(DetectionRecord).filter(DetectionRecord.id.in_([sample_id, old_id])).delete()
            db.commit()


def test_a_database_from_an_older_version_gets_the_owner_column():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    prepare(engine)
    with engine.begin() as conn:
        conn.execute(text("DROP INDEX ix_detection_records_owner"))
        conn.execute(text("ALTER TABLE detection_records DROP COLUMN owner"))
        conn.execute(text("INSERT INTO detection_records (plate_number) VALUES ('BR01AB1234')"))
    prepare(engine)
    prepare(engine)
    assert "owner" in {c["name"] for c in inspect(engine).get_columns("detection_records")}
    with engine.connect() as conn:
        assert conn.execute(text("SELECT plate_number, owner FROM detection_records")).all() == [("BR01AB1234", None)]
