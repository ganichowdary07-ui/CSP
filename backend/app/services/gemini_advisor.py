import json
from typing import Any
from google import genai
from google.genai import types

from app.config import get_settings
from app.models import CropRecommendationOutput, CropRecommendationRequest
from app.services.open_meteo import UpstreamServiceError


def _get_genai_client() -> tuple[genai.Client, str]:
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise UpstreamServiceError(
            "Gemini API",
            "GEMINI_API_KEY is not configured in backend/.env. Add a valid Gemini API key to enable AI crop recommendations and chat.",
            status_code=503,
        )
    return genai.Client(api_key=settings.gemini_api_key.strip()), settings.gemini_model


async def generate_crop_recommendations(
    payload: CropRecommendationRequest,
    weather_data: dict[str, Any] | None,
    soil_data: dict[str, Any] | None,
    climate_data: dict[str, Any] | None,
) -> dict[str, Any]:
    """Generate structured agronomic crop recommendations via Gemini API."""
    client, model_name = _get_genai_client()

    context_blob = {
        "location": {
            "name": payload.location_name,
            "latitude": payload.latitude,
            "longitude": payload.longitude,
        },
        "farmer_inputs": {
            "farm_size_ha": payload.farm_size_ha,
            "water_source": payload.water_source,
            "farming_goal": payload.farming_goal,
        },
        "current_and_7d_weather": weather_data,
        "soil_analysis": soil_data,
        "nasa_power_climate_summary": (climate_data or {}).get("summary") if climate_data else None,
    }

    prompt = (
        "You are an expert agronomist and precision agriculture advisor. "
        "Analyze the real location-specific weather forecast (Open-Meteo), soil profile (ISRIC SoilGrids), "
        "and recent agroclimatic history (NASA POWER) provided below, and recommend the 4 most suitable crops "
        "for the farmer.\n\n"
        "Requirements:\n"
        "- Ground every recommendation directly in the numeric soil pH, organic carbon, nitrogen, texture, "
        "temperature, precipitation, ET0, and solar radiation values provided.\n"
        "- If soil data is unavailable (e.g., null/unmapped), explicitly mention that in soil_health_assessment "
        "and rely on climate/weather + general regional agronomy.\n"
        "- Provide practical, actionable irrigation and soil amendment guidance.\n\n"
        f"FARM DATA CONTEXT:\n{json.dumps(context_blob, default=str)}"
    )

    try:
        response = await client.aio.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.35,
                response_mime_type="application/json",
                response_schema=CropRecommendationOutput,
            ),
        )
        raw_text = response.text or ""
        parsed = CropRecommendationOutput.model_validate_json(raw_text)
        return parsed.model_dump()
    except UpstreamServiceError:
        raise
    except Exception as exc:
        raise UpstreamServiceError(
            "Gemini API",
            f"Failed to generate crop recommendations: {exc}",
            status_code=502,
        ) from exc


async def generate_chat_reply(
    user_message: str,
    history: list[dict[str, str]],
    location_name: str | None,
    latitude: float | None,
    longitude: float | None,
    context_snapshot: dict[str, Any] | None,
) -> str:
    """Answer a farmer's question using Gemini with live weather, soil, and climate context."""
    client, model_name = _get_genai_client()

    system_instruction = (
        "You are AgriPulse AI, a practical, concise, and scientifically accurate Smart Agriculture Assistant. "
        "Always base advice on the farmer's live location data (weather, soil pH/nutrients/texture, and NASA POWER climate metrics) "
        "when provided in context. Use clear headings or bullet points for action items (irrigation, fertilization, pest/disease scouting, planting timing). "
        "Never fabricate sensor readings that are missing from the context; clearly note if a metric is unavailable."
    )

    context_section = ""
    if latitude is not None and longitude is not None:
        context_section = (
            f"Active Farm Location: {location_name or 'Custom Coordinates'} "
            f"(lat={latitude}, lon={longitude})\n"
        )
    if context_snapshot:
        context_section += f"Live Agricultural Telemetry:\n{json.dumps(context_snapshot, default=str)}\n"

    contents: list[types.Content] = []
    if context_section:
        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=f"[CONTEXT]\n{context_section}")],
            )
        )
        contents.append(
            types.Content(
                role="model",
                parts=[types.Part.from_text(text="Understood. I have reviewed the live farm location and telemetry.")],
            )
        )

    for item in history[-10:]:
        role = "model" if item.get("role") == "assistant" else "user"
        text = (item.get("content") or "").strip()
        if text:
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=text)]))

    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=user_message)]))

    try:
        response = await client.aio.models.generate_content(
            model=model_name,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.5,
            ),
        )
        reply = (response.text or "").strip()
        if not reply:
            raise UpstreamServiceError("Gemini API", "Gemini returned an empty response.", 502)
        return reply
    except UpstreamServiceError:
        raise
    except Exception as exc:
        raise UpstreamServiceError("Gemini API", f"Chat generation failed: {exc}", 502) from exc

