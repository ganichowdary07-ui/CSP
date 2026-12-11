from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field


class LocationSearchItem(BaseModel):
    id: int
    name: str
    latitude: float
    longitude: float
    country: str | None = None
    admin1: str | None = None
    admin2: str | None = None
    timezone: str | None = None
    elevation: float | None = None


class SavedFarmCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    location_label: str = Field(..., min_length=1, max_length=200)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    area_hectares: float | None = Field(default=None, gt=0, le=1_000_000)
    notes: str | None = Field(default=None, max_length=500)


class SavedFarmResponse(SavedFarmCreate):
    id: str
    created_at: datetime


class CropRecommendationRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    location_name: str = Field(default="Selected Farm", max_length=200)
    farm_size_ha: float | None = Field(default=None, gt=0)
    water_source: Literal["rainfed", "irrigated", "drip", "mixed"] = "mixed"
    farming_goal: str | None = Field(default=None, max_length=300)
    weather_summary: dict[str, Any] | None = None
    soil_summary: dict[str, Any] | None = None
    climate_summary: dict[str, Any] | None = None


class CropOption(BaseModel):
    crop_name: str
    suitability_score: int = Field(..., ge=0, le=100)
    planting_window: str
    expected_yield_note: str
    water_requirement: str
    soil_amendment_advice: str
    rationale: str


class CropRecommendationOutput(BaseModel):
    agronomic_summary: str
    soil_health_assessment: str
    irrigation_strategy: str
    risk_alerts: list[str]
    recommended_crops: list[CropOption]


class ChatRequest(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=100)
    message: str = Field(..., min_length=1, max_length=2000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    location_name: str | None = Field(default=None, max_length=200)
    context_snapshot: dict[str, Any] | None = None

