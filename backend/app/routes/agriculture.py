import asyncio
from fastapi import APIRouter, HTTPException, Query

from app.services.nasa_power import get_climate_monitoring
from app.services.open_meteo import UpstreamServiceError, get_weather_forecast, search_locations
from app.services.soilgrids import get_soil_analysis

router = APIRouter(prefix="/api", tags=["agriculture"])


def _handle_upstream_error(exc: UpstreamServiceError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail={"service": exc.service, "message": exc.message},
    )


@router.get("/locations/search")
async def locations_search(
    q: str = Query(..., min_length=2, max_length=120, description="City, region, or town name"),
    count: int = Query(default=8, ge=1, le=20),
) -> dict:
    try:
        results = await search_locations(q, count=count)
        return {"query": q, "results": results}
    except UpstreamServiceError as exc:
        raise _handle_upstream_error(exc) from exc


@router.get("/weather")
async def weather_endpoint(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
) -> dict:
    try:
        return await get_weather_forecast(lat, lon)
    except UpstreamServiceError as exc:
        raise _handle_upstream_error(exc) from exc


@router.get("/soil")
async def soil_endpoint(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
) -> dict:
    try:
        return await get_soil_analysis(lat, lon)
    except UpstreamServiceError as exc:
        raise _handle_upstream_error(exc) from exc


@router.get("/climate")
async def climate_endpoint(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    days: int = Query(default=30, ge=7, le=90),
) -> dict:
    try:
        return await get_climate_monitoring(lat, lon, days=days)
    except UpstreamServiceError as exc:
        raise _handle_upstream_error(exc) from exc


@router.get("/dashboard")
async def aggregated_dashboard(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    days: int = Query(default=30, ge=7, le=90),
) -> dict:
    """Concurrently fetch Open-Meteo weather, SoilGrids soil profile, and NASA POWER climate."""
    weather_res, soil_res, climate_res = await asyncio.gather(
        get_weather_forecast(lat, lon),
        get_soil_analysis(lat, lon),
        get_climate_monitoring(lat, lon, days=days),
        return_exceptions=True,
    )

    errors: dict[str, str] = {}
    weather_data = None
    soil_data = None
    climate_data = None

    if isinstance(weather_res, Exception):
        errors["weather"] = getattr(weather_res, "message", str(weather_res))
    else:
        weather_data = weather_res

    if isinstance(soil_res, Exception):
        errors["soil"] = getattr(soil_res, "message", str(soil_res))
    else:
        soil_data = soil_res

    if isinstance(climate_res, Exception):
        errors["climate"] = getattr(climate_res, "message", str(climate_res))
    else:
        climate_data = climate_res

    if weather_data is None and soil_data is None and climate_data is None:
        raise HTTPException(
            status_code=502,
            detail={"message": "All upstream agriculture providers failed.", "errors": errors},
        )

    return {
        "latitude": lat,
        "longitude": lon,
        "weather": weather_data,
        "soil": soil_data,
        "climate": climate_data,
        "errors": errors,
    }

