import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import text

from app.config import get_settings
from app.db import SessionLocal
from app.routers import auth as auth_router
from app.routers import career as career_router
from app.routers import chat as chat_router
from app.routers import coding as coding_router
from app.routers import dashboard as dashboard_router
from app.routers import learning as learning_router
from app.routers import opportunities as opportunities_router
from app.routers import placement as placement_router
from app.routers import planner as planner_router

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format='{"time": "%(asctime)s", "level": "%(levelname)s", "logger": "%(name)s", "message": "%(message)s"}',
)
logger = logging.getLogger("studentos")

limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.CHROMA_PATH, exist_ok=True)
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    logger.info("StudentOS AI backend starting up")
    yield
    logger.info("StudentOS AI backend shutting down")


app = FastAPI(
    title="StudentOS AI",
    version="1.0.0",
    description="Multi-agent student assistant powered by LangGraph and Google Gemini",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled exception on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred. Please try again."},
    )


@app.get("/")
def root() -> dict:
    return {"app": "StudentOS AI", "status": "running", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health_check() -> dict:
    db_status = "ok"
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception as exc:
        logger.warning("Database health check failed: %s", exc)
        db_status = "unavailable"
    return {"status": "ok", "database": db_status, "version": "1.0.0"}


app.include_router(auth_router.router)
app.include_router(chat_router.router)
app.include_router(dashboard_router.router)
app.include_router(learning_router.router)
app.include_router(planner_router.router)
app.include_router(placement_router.router)
app.include_router(coding_router.router)
app.include_router(career_router.router)
app.include_router(opportunities_router.router)
