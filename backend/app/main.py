import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import seed
from app.config import settings
from app.database import SessionLocal, prepare
from app.routes.detection import router as detection_router
from app.routes.health import router as health_router
from app.services import anpr

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("anpr.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        prepare()
    except Exception as exc:
        logger.warning("Could not prepare the database: %s", exc)
    if seed.wanted():
        try:
            with SessionLocal() as db:
                seed.fill_if_empty(db)
        except Exception as exc:
            logger.warning("Could not add sample data: %s", exc)
    anpr.warm_up()  # load models before the first request instead of during it
    yield


app = FastAPI(
    title="AutoScan ANPR API",
    description="Number plate detection and recognition on CPU: YOLOv9-tiny plate detector + CCT plate OCR, "
    "with Indian plate validation and state lookup.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,  # the visitor cookie, when the web app calls the API directly
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

app.include_router(detection_router)
app.include_router(health_router)


@app.get("/")
def root():
    return {"service": "AutoScan ANPR API", "docs": "/docs", "health": "/api/health"}
