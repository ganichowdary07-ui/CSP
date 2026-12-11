import httpx


class UpstreamServiceError(Exception):
    """Raised when an external agriculture data provider fails or returns invalid data."""

    def __init__(self, service: str, message: str, status_code: int = 502) -> None:
        self.service = service
        self.message = message
        self.status_code = status_code
        super().__init__(f"{service}: {message}")


WMO_WEATHER_CODES: dict[int, tuple[str, str]] = {
    0: ("Clear sky", "sun"),
    1: ("Mainly clear", "sun"),
    2: ("Partly cloudy", "cloud-sun"),
    3: ("Overcast", "cloud"),
    45: ("Fog", "cloud-fog"),
    48: ("Depositing rime fog", "cloud-fog"),
    51: ("Light drizzle", "cloud-drizzle"),
    53: ("Moderate drizzle", "cloud-drizzle"),
    55: ("Dense drizzle", "cloud-drizzle"),
    56: ("Freezing light drizzle", "cloud-drizzle"),
    57: ("Freezing dense drizzle", "cloud-drizzle"),
    61: ("Slight rain", "cloud-rain"),
    63: ("Moderate rain", "cloud-rain"),
    65: ("Heavy rain", "cloud-rain"),
    66: ("Freezing light rain", "cloud-rain"),
    67: ("Freezing heavy rain", "cloud-rain"),
    71: ("Slight snow fall", "snowflake"),
    73: ("Moderate snow fall", "snowflake"),
    75: ("Heavy snow fall", "snowflake"),
    77: ("Snow grains", "snowflake"),
    80: ("Slight rain showers", "cloud-rain"),
    81: ("Moderate rain showers", "cloud-rain"),
    82: ("Violent rain showers", "cloud-rain"),
    85: ("Slight snow showers", "snowflake"),
    86: ("Heavy snow showers", "snowflake"),
    95: ("Thunderstorm", "cloud-lightning"),
    96: ("Thunderstorm with slight hail", "cloud-lightning"),
    99: ("Thunderstorm with heavy hail", "cloud-lightning"),
}


def decode_weather_code(code: int | None) -> tuple[str, str]:
    if code is None:
        return ("Unknown", "cloud")
    return WMO_WEATHER_CODES.get(code, (f"Weather code {code}", "cloud"))


async def search_locations(query: str, count: int = 8) -> list[dict]:
    """Search global cities, towns, and agricultural regions via Open-Meteo Geocoding API."""
    url = "https://geocoding-api.open-meteo.com/v1/search"
    params = {
        "name": query.strip(),
        "count": count,
        "language": "en",
        "format": "json",
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()
    except httpx.TimeoutException as exc:
        raise UpstreamServiceError("Open-Meteo Geocoding", "Request timed out.", 504) from exc
    except httpx.HTTPError as exc:
        raise UpstreamServiceError("Open-Meteo Geocoding", f"HTTP error: {exc}", 502) from exc

    results = payload.get("results") or []
    return [
        {
            "id": item.get("id"),
            "name": item.get("name"),
            "latitude": item.get("latitude"),
            "longitude": item.get("longitude"),
            "country": item.get("country"),
            "admin1": item.get("admin1"),
            "admin2": item.get("admin2"),
            "timezone": item.get("timezone"),
            "elevation": item.get("elevation"),
        }
        for item in results
    ]


async def get_weather_forecast(lat: float, lon: float) -> dict:
    """Fetch current agricultural weather, 24h hourly trend, and 7-day forecast from Open-Meteo."""
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": ",".join(
            [
                "temperature_2m",
                "relative_humidity_2m",
                "apparent_temperature",
                "precipitation",
                "rain",
                "weather_code",
                "wind_speed_10m",
                "wind_direction_10m",
                "soil_temperature_0cm",
                "soil_moisture_0_to_1cm",
            ]
        ),
        "hourly": ",".join(
            [
                "temperature_2m",
                "relative_humidity_2m",
                "precipitation_probability",
                "precipitation",
                "et0_fao_evapotranspiration",
                "soil_moisture_0_to_1cm",
            ]
        ),
        "daily": ",".join(
            [
                "weather_code",
                "temperature_2m_max",
                "temperature_2m_min",
                "precipitation_sum",
                "precipitation_probability_max",
                "et0_fao_evapotranspiration",
                "uv_index_max",
                "wind_speed_10m_max",
            ]
        ),
        "timezone": "auto",
        "forecast_days": 7,
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
    except httpx.TimeoutException as exc:
        raise UpstreamServiceError("Open-Meteo Weather", "Request timed out.", 504) from exc
    except httpx.HTTPError as exc:
        raise UpstreamServiceError("Open-Meteo Weather", f"HTTP error: {exc}", 502) from exc

    current_raw = data.get("current") or {}
    condition_label, condition_icon = decode_weather_code(current_raw.get("weather_code"))

    current = {
        "time": current_raw.get("time"),
        "temperature_c": current_raw.get("temperature_2m"),
        "apparent_temperature_c": current_raw.get("apparent_temperature"),
        "relative_humidity_pct": current_raw.get("relative_humidity_2m"),
        "precipitation_mm": current_raw.get("precipitation"),
        "rain_mm": current_raw.get("rain"),
        "wind_speed_kmh": current_raw.get("wind_speed_10m"),
        "wind_direction_deg": current_raw.get("wind_direction_10m"),
        "soil_temperature_0cm_c": current_raw.get("soil_temperature_0cm"),
        "soil_moisture_0_1cm": current_raw.get("soil_moisture_0_to_1cm"),
        "weather_code": current_raw.get("weather_code"),
        "condition": condition_label,
        "icon": condition_icon,
    }

    hourly_raw = data.get("hourly") or {}
    h_times = hourly_raw.get("time") or []
    hourly = []
    for idx in range(min(24, len(h_times))):
        hourly.append(
            {
                "time": h_times[idx],
                "temperature_c": (hourly_raw.get("temperature_2m") or [None])[idx]
                if idx < len(hourly_raw.get("temperature_2m") or [])
                else None,
                "humidity_pct": (hourly_raw.get("relative_humidity_2m") or [None])[idx]
                if idx < len(hourly_raw.get("relative_humidity_2m") or [])
                else None,
                "precipitation_probability_pct": (
                    hourly_raw.get("precipitation_probability") or [None]
                )[idx]
                if idx < len(hourly_raw.get("precipitation_probability") or [])
                else None,
                "precipitation_mm": (hourly_raw.get("precipitation") or [None])[idx]
                if idx < len(hourly_raw.get("precipitation") or [])
                else None,
                "et0_mm": (hourly_raw.get("et0_fao_evapotranspiration") or [None])[idx]
                if idx < len(hourly_raw.get("et0_fao_evapotranspiration") or [])
                else None,
                "soil_moisture": (hourly_raw.get("soil_moisture_0_to_1cm") or [None])[idx]
                if idx < len(hourly_raw.get("soil_moisture_0_to_1cm") or [])
                else None,
            }
        )

    daily_raw = data.get("daily") or {}
    d_dates = daily_raw.get("time") or []
    daily = []
    for idx, day_str in enumerate(d_dates):
        code = (daily_raw.get("weather_code") or [])[idx] if idx < len(daily_raw.get("weather_code") or []) else None
        label, icon = decode_weather_code(code)
        daily.append(
            {
                "date": day_str,
                "weather_code": code,
                "condition": label,
                "icon": icon,
                "temp_max_c": (daily_raw.get("temperature_2m_max") or [None])[idx]
                if idx < len(daily_raw.get("temperature_2m_max") or [])
                else None,
                "temp_min_c": (daily_raw.get("temperature_2m_min") or [None])[idx]
                if idx < len(daily_raw.get("temperature_2m_min") or [])
                else None,
                "precipitation_sum_mm": (daily_raw.get("precipitation_sum") or [None])[idx]
                if idx < len(daily_raw.get("precipitation_sum") or [])
                else None,
                "precipitation_probability_max_pct": (
                    daily_raw.get("precipitation_probability_max") or [None]
                )[idx]
                if idx < len(daily_raw.get("precipitation_probability_max") or [])
                else None,
                "et0_mm": (daily_raw.get("et0_fao_evapotranspiration") or [None])[idx]
                if idx < len(daily_raw.get("et0_fao_evapotranspiration") or [])
                else None,
                "uv_index_max": (daily_raw.get("uv_index_max") or [None])[idx]
                if idx < len(daily_raw.get("uv_index_max") or [])
                else None,
                "wind_speed_max_kmh": (daily_raw.get("wind_speed_10m_max") or [None])[idx]
                if idx < len(daily_raw.get("wind_speed_10m_max") or [])
                else None,
            }
        )

    return {
        "source": "Open-Meteo",
        "latitude": data.get("latitude", lat),
        "longitude": data.get("longitude", lon),
        "timezone": data.get("timezone"),
        "elevation_m": data.get("elevation"),
        "current": current,
        "hourly_24h": hourly,
        "daily_7d": daily,
    }

