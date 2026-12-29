import os
import sys
from pathlib import Path

import pytest

os.environ["DATABASE_URL"] = "sqlite:///./test_anpr.db"
os.environ["SEED_DEMO"] = "false"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

ASSETS = Path(__file__).parent / "assets"


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c
    Path("test_anpr.db").unlink(missing_ok=True)
