from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db import db_manager
from app.routes import agriculture, ai, farms, health

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await db_manager.connect()
    yield
    await db_manager.disconnect()


settings = get_settings()

app = FastAPI(
    title="AgriPulse Smart Agriculture API",
    description="FastAPI backend integrating Open-Meteo, ISRIC SoilGrids, NASA POWER, Gemini AI, and MongoDB.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(agriculture.router)
app.include_router(farms.router)
app.include_router(ai.router)

