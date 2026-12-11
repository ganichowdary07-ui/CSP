from fastapi import APIRouter

from app.config import get_settings
from app.db import db_manager

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check() -> dict:
    settings = get_settings()
    mongo_ok = await db_manager.ping()
    return {
        "status": "ok",
        "services": {
            "open_meteo": "ready",
            "soilgrids": "ready",
            "nasa_power": "ready",
            "gemini": "configured" if bool(settings.gemini_api_key.strip()) else "missing_api_key",
            "mongodb": "connected" if mongo_ok else "disconnected",
        },
        "mongodb_error": None if mongo_ok else db_manager.last_error,
    }

