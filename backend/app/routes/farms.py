from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, HTTPException, status

from app.db import db_manager
from app.models import SavedFarmCreate

router = APIRouter(prefix="/api/farms", tags=["farms"])


def _require_db():
    if db_manager.db is None or not db_manager.connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "service": "MongoDB",
                "message": "MongoDB is not connected. Start MongoDB or verify MONGODB_URI in backend/.env.",
            },
        )
    return db_manager.db


def _serialize_farm(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "location_label": doc["location_label"],
        "latitude": doc["latitude"],
        "longitude": doc["longitude"],
        "area_hectares": doc.get("area_hectares"),
        "notes": doc.get("notes"),
        "created_at": doc["created_at"],
    }


@router.get("")
async def list_saved_farms() -> dict:
    if not await db_manager.ping():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "service": "MongoDB",
                "message": "MongoDB is not connected. Start MongoDB to view and manage saved farms.",
            },
        )
    db = _require_db()
    cursor = db["saved_locations"].find().sort("created_at", -1).limit(50)
    docs = await cursor.to_list(length=50)
    return {"farms": [_serialize_farm(doc) for doc in docs]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_saved_farm(payload: SavedFarmCreate) -> dict:
    if not await db_manager.ping():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "service": "MongoDB",
                "message": "MongoDB is not connected. Start MongoDB to save farm locations.",
            },
        )
    db = _require_db()
    doc = {
        "name": payload.name.strip(),
        "location_label": payload.location_label.strip(),
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "area_hectares": payload.area_hectares,
        "notes": payload.notes.strip() if payload.notes else None,
        "created_at": datetime.now(timezone.utc),
    }
    result = await db["saved_locations"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return {"farm": _serialize_farm(doc)}


@router.delete("/{farm_id}")
async def delete_saved_farm(farm_id: str) -> dict:
    if not await db_manager.ping():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "service": "MongoDB",
                "message": "MongoDB is not connected. Start MongoDB to delete saved farms.",
            },
        )
    db = _require_db()
    if not ObjectId.is_valid(farm_id):
        raise HTTPException(status_code=400, detail="Invalid farm ID.")
    res = await db["saved_locations"].delete_one({"_id": ObjectId(farm_id)})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Saved farm not found.")
    return {"deleted": True, "id": farm_id}

