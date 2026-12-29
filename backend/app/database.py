import logging
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

logger = logging.getLogger("anpr.database")

# Ensure the database URL is compatible with SQLAlchemy
db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)

if not db_url:
    logger.warning("DATABASE_URL is not set - using local SQLite (data is lost when the server restarts).")
    db_url = "sqlite:///./fallback_anpr.db"

try:
    if db_url.startswith("sqlite"):
        engine = create_engine(db_url, connect_args={"check_same_thread": False})
    else:
        engine = create_engine(
            db_url,
            pool_pre_ping=True,
            pool_size=settings.DB_POOL_SIZE,
            max_overflow=2,
        )
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
except Exception as e:
    logger.error(f"Failed to initialize SQLAlchemy engine: {e}")
    # Fallback to local SQLite if remote PostgreSQL is unreachable during offline dev
    engine = create_engine("sqlite:///./fallback_anpr.db", connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def prepare(bind=None):
    """Create the tables, and add the owner column to a database made by an older version."""
    bind = bind or engine
    Base.metadata.create_all(bind=bind)
    if "owner" not in {c["name"] for c in inspect(bind).get_columns("detection_records")}:
        with bind.begin() as conn:
            conn.execute(text("ALTER TABLE detection_records ADD COLUMN owner VARCHAR(64)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_detection_records_owner ON detection_records (owner)"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
