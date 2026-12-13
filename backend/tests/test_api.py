from tests.conftest import ASSETS


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["database"] == "connected"


def test_rejects_non_image(client):
    r = client.post("/api/detect-plate", files={"file": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 400


def test_rejects_broken_image(client):
    r = client.post("/api/detect-plate", files={"file": ("a.png", b"not really a png", "image/png")})
    assert r.status_code == 400


def test_reads_sample_plate_and_saves_history(client):
    with open(ASSETS / "czech_plate.png", "rb") as f:
        r = client.post("/api/detect-plate", files={"file": ("car.png", f, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["success"] and body["plates_found"] >= 1
    plate = body["plates"][0]
    assert plate["plate_number"] == "5AU5341"
    assert plate["confidence"] > 60
    assert body["annotated_image"]

    history = client.get("/api/history", params={"q": "5AU"}).json()
    assert history["total"] >= 1
    record_id = history["records"][0]["id"]

    fixed = client.put(f"/api/plates/{record_id}", json={"plate_number": "MH12AB1234"}).json()
    assert fixed["record"]["is_verified"] is True
    assert fixed["record"]["state"] == "Maharashtra"

    stats = client.get("/api/stats").json()
    assert stats["total_scans"] >= 1 and stats["verified"] >= 1
    assert len(stats["last_7_days"]) == 7

    assert client.delete(f"/api/plates/{record_id}").json()["success"]
    assert client.delete(f"/api/plates/{record_id}").status_code == 404


def test_blank_image_has_no_plate(client):
    import cv2
    import numpy as np

    ok, png = cv2.imencode(".png", np.full((480, 640, 3), 200, np.uint8))
    r = client.post("/api/detect-plate", files={"file": ("blank.png", png.tobytes(), "image/png")})
    assert r.status_code == 200
    assert r.json()["plates_found"] == 0
