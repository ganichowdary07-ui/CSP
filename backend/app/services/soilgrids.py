import httpx

from app.services.open_meteo import UpstreamServiceError

DEFAULT_CONVERSION_FACTORS: dict[str, float] = {
    "phh2o": 10.0,
    "soc": 10.0,
    "nitrogen": 100.0,
    "clay": 10.0,
    "sand": 10.0,
    "silt": 10.0,
    "cec": 10.0,
    "bdod": 100.0,
}

PROPERTY_META: dict[str, dict[str, str]] = {
    "phh2o": {"label": "Soil pH (H2O)", "unit": "pH"},
    "soc": {"label": "Soil Organic Carbon", "unit": "g/kg"},
    "nitrogen": {"label": "Total Nitrogen", "unit": "g/kg"},
    "clay": {"label": "Clay", "unit": "%"},
    "sand": {"label": "Sand", "unit": "%"},
    "silt": {"label": "Silt", "unit": "%"},
    "cec": {"label": "Cation Exchange Capacity (CEC)", "unit": "cmol(c)/kg"},
    "bdod": {"label": "Bulk Density", "unit": "kg/dm3"},
}

DEPTHS = ["0-5cm", "5-15cm", "15-30cm"]


def classify_usda_texture(sand: float | None, silt: float | None, clay: float | None) -> str | None:
    """Classify soil texture using the standard USDA textural triangle."""
    if sand is None or silt is None or clay is None:
        return None
    total = sand + silt + clay
    if total <= 0:
        return None
    sa = (sand / total) * 100.0
    si = (silt / total) * 100.0
    cl = (clay / total) * 100.0

    if si + 1.5 * cl < 15:
        return "Sand"
    if si + 1.5 * cl >= 15 and si + 2 * cl < 30:
        return "Loamy Sand"
    if (cl >= 7 and cl < 20 and sa > 52 and si + 2 * cl >= 30) or (
        cl < 7 and si < 50 and si + 2 * cl >= 30
    ):
        return "Sandy Loam"
    if cl >= 7 and cl < 27 and si >= 28 and si < 50 and sa <= 52:
        return "Loam"
    if (si >= 50 and cl >= 12 and cl < 27) or (si >= 50 and si < 80 and cl < 12):
        return "Silt Loam"
    if si >= 80 and cl < 12:
        return "Silt"
    if cl >= 20 and cl < 35 and si < 28 and sa > 45:
        return "Sandy Clay Loam"
    if cl >= 27 and cl < 40 and sa > 20 and sa <= 45:
        return "Clay Loam"
    if cl >= 27 and cl < 40 and sa <= 20:
        return "Silty Clay Loam"
    if cl >= 35 and sa > 45:
        return "Sandy Clay"
    if cl >= 40 and si >= 40:
        return "Silty Clay"
    if cl >= 40 and sa <= 45 and si < 40:
        return "Clay"
    return "Loam"


async def get_soil_analysis(lat: float, lon: float) -> dict:
    """Fetch soil properties across depths from ISRIC SoilGrids v2.0 REST API."""
    url = "https://rest.isric.org/soilgrids/v2.0/properties/query"
    params: list[tuple[str, str | float]] = [
        ("lon", lon),
        ("lat", lat),
        ("value", "mean"),
    ]
    for prop in PROPERTY_META:
        params.append(("property", prop))
    for depth in DEPTHS:
        params.append(("depth", depth))

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()
    except httpx.TimeoutException as exc:
        raise UpstreamServiceError("SoilGrids", "SoilGrids API request timed out.", 504) from exc
    except httpx.HTTPError as exc:
        raise UpstreamServiceError("SoilGrids", f"HTTP error: {exc}", 502) from exc

    layers = (payload.get("properties") or {}).get("layers") or []
    depths_map: dict[str, dict[str, float | None]] = {depth: {} for depth in DEPTHS}

    for layer in layers:
        prop_name = layer.get("name")
        if prop_name not in PROPERTY_META:
            continue
        unit_measure = layer.get("unit_measure") or {}
        d_factor = float(unit_measure.get("d_factor") or DEFAULT_CONVERSION_FACTORS.get(prop_name, 1.0))
        for depth_entry in layer.get("depths") or []:
            depth_label = depth_entry.get("label")
            if depth_label not in depths_map:
                continue
            mean_val = (depth_entry.get("values") or {}).get("mean")
            if mean_val is None:
                depths_map[depth_label][prop_name] = None
            else:
                depths_map[depth_label][prop_name] = round(float(mean_val) / d_factor, 2)

    surface = depths_map.get("0-5cm", {})
    has_any_data = any(
        val is not None
        for depth_values in depths_map.values()
        for val in depth_values.values()
    )

    texture_class = classify_usda_texture(
        surface.get("sand"),
        surface.get("silt"),
        surface.get("clay"),
    )

    return {
        "source": "ISRIC SoilGrids v2.0",
        "latitude": lat,
        "longitude": lon,
        "available": has_any_data,
        "message": (
            None
            if has_any_data
            else "No soil profile data is mapped at these exact coordinates (common over oceans, lakes, or dense urban surfaces). Try nearby agricultural land."
        ),
        "texture_class": texture_class,
        "surface_0_5cm": surface,
        "depths": depths_map,
        "units": {k: v["unit"] for k, v in PROPERTY_META.items()},
        "labels": {k: v["label"] for k, v in PROPERTY_META.items()},
    }

