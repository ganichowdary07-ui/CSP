import asyncio
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query

from app.db import db_manager
from app.models import ChatRequest, CropRecommendationRequest
from app.services.gemini_advisor import generate_chat_reply, generate_crop_recommendations
from app.services.nasa_power import get_climate_monitoring
from app.services.open_meteo import UpstreamServiceError, get_weather_forecast
from app.services.soilgrids import get_soil_analysis

router = APIRouter(prefix="/api", tags=["ai"])


@router.post("/recommendations")
async def create_crop_recommendations(payload: CropRecommendationRequest) -> dict:
    weather_data = payload.weather_summary
    soil_data = payload.soil_summary
    climate_data = payload.climate_summary

    # Fetch live data from any missing upstream source so Gemini always uses real telemetry
    tasks = []
    keys = []
    if weather_data is None:
        tasks.append(get_weather_forecast(payload.latitude, payload.longitude))
        keys.append("weather")
    if soil_data is None:
        tasks.append(get_soil_analysis(payload.latitude, payload.longitude))
        keys.append("soil")
    if climate_data is None:
        tasks.append(get_climate_monitoring(payload.latitude, payload.longitude, days=30))
        keys.append("climate")

    if tasks:
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for key, res in zip(keys, results):
            if not isinstance(res, Exception):
                if key == "weather":
                    weather_data = res
                elif key == "soil":
                    soil_data = res
                elif key == "climate":
                    climate_data = res

    try:
        recommendation = await generate_crop_recommendations(
            payload=payload,
            weather_data=weather_data,
            soil_data=soil_data,
            climate_data=climate_data,
        )
    except UpstreamServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"service": exc.service, "message": exc.message},
        ) from exc

    persisted = False
    created_at = datetime.now(timezone.utc)
    if await db_manager.ping() and db_manager.db is not None:
        doc = {
            "location_name": payload.location_name,
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "water_source": payload.water_source,
            "farm_size_ha": payload.farm_size_ha,
            "farming_goal": payload.farming_goal,
            "recommendation": recommendation,
            "created_at": created_at,
        }
        await db_manager.db["crop_recommendations"].insert_one(doc)
        persisted = True

    return {
        "recommendation": recommendation,
        "persisted": persisted,
        "created_at": created_at.isoformat(),
    }


@router.get("/recommendations/history")
async def list_recommendation_history(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
) -> dict:
    if not await db_manager.ping() or db_manager.db is None:
        return {"history": [], "mongodb_connected": False}

    query: dict = {}
    if lat is not None and lon is not None:
        query = {
            "latitude": {"$gte": lat - 0.1, "$lte": lat + 0.1},
            "longitude": {"$gte": lon - 0.1, "$lte": lon + 0.1},
        }
    docs = (
        await db_manager.db["crop_recommendations"]
        .find(query)
        .sort("created_at", -1)
        .limit(10)
        .to_list(length=10)
    )
    history = [
        {
            "id": str(doc["_id"]),
            "location_name": doc.get("location_name"),
            "latitude": doc.get("latitude"),
            "longitude": doc.get("longitude"),
            "water_source": doc.get("water_source"),
            "farm_size_ha": doc.get("farm_size_ha"),
            "recommendation": doc.get("recommendation"),
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
        }
        for doc in docs
    ]
    return {"history": history, "mongodb_connected": True}


@router.post("/chat")
async def ai_farming_chat(payload: ChatRequest) -> dict:
    history: list[dict[str, str]] = []
    mongo_ok = await db_manager.ping() and db_manager.db is not None

    if mongo_ok and db_manager.db is not None:
        past_docs = (
            await db_manager.db["chat_messages"]
            .find({"session_id": payload.session_id})
            .sort("created_at", 1)
            .limit(20)
            .to_list(length=20)
        )
        history = [{"role": d["role"], "content": d["content"]} for d in past_docs]

    try:
        reply = await generate_chat_reply(
            user_message=payload.message,
            history=history,
            location_name=payload.location_name,
            latitude=payload.latitude,
            longitude=payload.longitude,
            context_snapshot=payload.context_snapshot,
        )
    except UpstreamServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"service": exc.service, "message": exc.message},
        ) from exc

    now = datetime.now(timezone.utc)
    persisted = False
    if mongo_ok and db_manager.db is not None:
        await db_manager.db["chat_messages"].insert_many(
            [
                {
                    "session_id": payload.session_id,
                    "role": "user",
                    "content": payload.message,
                    "location_name": payload.location_name,
                    "created_at": now,
                },
                {
                    "session_id": payload.session_id,
                    "role": "assistant",
                    "content": reply,
                    "location_name": payload.location_name,
                    "created_at": now,
                },
            ]
        )
        persisted = True

    return {
        "reply": reply,
        "persisted": persisted,
        "timestamp": now.isoformat(),
    }


@router.get("/chat/history")
async def get_chat_history(session_id: str = Query(..., min_length=1, max_length=100)) -> dict:
    if not await db_manager.ping() or db_manager.db is None:
        return {"messages": [], "mongodb_connected": False}
    docs = (
        await db_manager.db["chat_messages"]
        .find({"session_id": session_id})
        .sort("created_at", 1)
        .limit(100)
        .to_list(length=100)
    )
    messages = [
        {
            "id": str(doc["_id"]),
            "role": doc["role"],
            "content": doc["content"],
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
        }
        for doc in docs
    ]
    return {"messages": messages, "mongodb_connected": True}


@router.delete("/chat/history")
async def clear_chat_history(session_id: str = Query(..., min_length=1, max_length=100)) -> dict:
    if not await db_manager.ping() or db_manager.db is None:
        return {"cleared": True, "mongodb_connected": False}
    res = await db_manager.db["chat_messages"].delete_many({"session_id": session_id})
    return {"cleared": True, "deleted_count": res.deleted_count, "mongodb_connected": True}

