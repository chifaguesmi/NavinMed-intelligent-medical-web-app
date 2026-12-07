"""
NavinMed - Application Web Intelligente d'Aide à la Pratique Médicale
Backend FastAPI pour médecins et dentistes.
"""
import logging
import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from app.ai.rag import router as ai_router
from app.core.config import settings
from app.core.limiter import limiter
from app.api.router import api_router
from app.scheduler.rdv_scheduler import start_scheduler

# Import models so Alembic and SQLAlchemy relationships can discover them.
# Schema creation/migration is handled by Alembic; do not run create_all() at app import.
import app.models  # noqa: F401


# ── Setup Logging ──────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.DEBUG if settings.DEBUG else logging.INFO)
logger = logging.getLogger("navinmed")
logger.setLevel(logging.INFO)

class JSONFormatter(logging.Formatter):
    def format(self, record):
        log_data = {
            "timestamp": self.formatTime(record),
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
        }
        return json.dumps(log_data)

handler = logging.StreamHandler()
handler.setFormatter(JSONFormatter())
logger.addHandler(handler)


# ── FastAPI App ────────────────────────────────────────────────────────────────
app = FastAPI(
    title="NavinMed API",
    description="API de l'application d'aide à la pratique médicale pour médecins et dentistes",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ───────────────────────────────────────────────────────────────────────
logger.info("CORS allowed origins: %s", settings.CORS_ORIGINS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=3600,
)

# ── Rate Limiting ──────────────────────────────────────────────────────────────
app.state.limiter = limiter

# ── Static Files ───────────────────────────────────────────────────────────────
Path("uploads/assistants").mkdir(parents=True, exist_ok=True)
Path("uploads/docteurs").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# ── Routes API ─────────────────────────────────────────────────────────────────
app.include_router(api_router, prefix=settings.API_V1_PREFIX)
app.include_router(ai_router, prefix=settings.API_V1_PREFIX)


# ── Scheduler ─────────────────────────────────────────────────────────────────
@app.on_event("startup")
def on_startup():
    start_scheduler()
    logger.info("✅ Scheduler RDV démarré — rappels non confirmés toutes les 15 min")


# ── Endpoints ─────────────────────────────────────────────────────────────────
@app.get("/health")
def health_check():
    return {"status": "ok", "service": "NavinMed API"}


@app.get("/")
def root():
    return {
        "message": "Bienvenue sur NavinMed API",
        "docs": "/docs",
        "health": "/health",
    }

# from app.ai.rag import router as ai_router
