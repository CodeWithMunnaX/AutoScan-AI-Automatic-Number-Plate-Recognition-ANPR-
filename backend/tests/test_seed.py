from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import seed
from app.database import Base
from app.models.detection import DetectionRecord


def test_fills_an_empty_database_once():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        added = seed.fill_if_empty(db)
        assert added == db.query(DetectionRecord).count() > 40
        assert 0 < db.query(DetectionRecord).filter(DetectionRecord.is_valid_format.is_(False)).count() < 5
        assert db.query(DetectionRecord).filter(DetectionRecord.is_verified.is_(True)).count()
        assert seed.fill_if_empty(db) == 0


def test_leaves_existing_scans_alone():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(DetectionRecord(plate_number="BR01AB1234"))
        db.commit()
        assert seed.fill_if_empty(db) == 0
        assert db.query(DetectionRecord).count() == 1


def test_not_on_the_live_server(monkeypatch):
    monkeypatch.delenv("SEED_DEMO", raising=False)
    monkeypatch.delenv("RENDER", raising=False)
    assert seed.wanted()
    monkeypatch.setenv("RENDER", "true")
    assert not seed.wanted()
    monkeypatch.setenv("SEED_DEMO", "true")
    assert seed.wanted()
