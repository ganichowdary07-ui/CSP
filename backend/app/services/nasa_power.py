from datetime import date, timedelta
import httpx

from app.services.open_meteo import UpstreamServiceError

NASA_PARAMETERS = [
    "T2M",
    "T2M_MAX",
    "T2M_MIN",
    "PRECTOTCORR",
    "ALLSKY_SFC_SW_DWN",
    "RH2M",
    "WS2M",
]


def _clean_value(val: float | int | None) -> float | None:
    if val is None:
        return None
    fval = float(val)
    if fval <= -900:
        return None
    return round(fval, 2)


async def get_climate_monitoring(lat: float, lon: float, days: int = 30) -> dict:
    """Fetch agroclimatology daily time-series from NASA POWER (AG community)."""
    clamped_days = max(7, min(days, 90))
    # NASA POWER near-real-time data typically lags ~4-5 days behind current UTC date
    end_dt = date.today() - timedelta(days=5)
    start_dt = end_dt - timedelta(days=clamped_days - 1)

    url = "https://power.larc.nasa.gov/api/temporal/daily/point"
    params = {
        "parameters": ",".join(NASA_PARAMETERS),
        "community": "AG",
        "longitude": lon,
        "latitude": lat,
        "start": start_dt.strftime("%Y%m%d"),
        "end": end_dt.strftime("%Y%m%d"),
        "format": "JSON",
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()
    except httpx.TimeoutException as exc:
        raise UpstreamServiceError("NASA POWER", "NASA POWER request timed out.", 504) from exc
    except httpx.HTTPError as exc:
        raise UpstreamServiceError("NASA POWER", f"HTTP error: {exc}", 502) from exc

    param_map = (payload.get("properties") or {}).get("parameter") or {}
    t2m_map = param_map.get("T2M") or {}
    all_dates = sorted(t2m_map.keys())

    series: list[dict] = []
    temps: list[float] = []
    precip_values: list[float] = []
    solar_values: list[float] = []
    humidity_values: list[float] = []
    wind_values: list[float] = []
    gdd_sum = 0.0

    for yyyymmdd in all_dates:
        iso_date = f"{yyyymmdd[:4]}-{yyyymmdd[4:6]}-{yyyymmdd[6:8]}"
        t2m = _clean_value((param_map.get("T2M") or {}).get(yyyymmdd))
        t2m_max = _clean_value((param_map.get("T2M_MAX") or {}).get(yyyymmdd))
        t2m_min = _clean_value((param_map.get("T2M_MIN") or {}).get(yyyymmdd))
        precip = _clean_value((param_map.get("PRECTOTCORR") or {}).get(yyyymmdd))
        solar = _clean_value((param_map.get("ALLSKY_SFC_SW_DWN") or {}).get(yyyymmdd))
        rh = _clean_value((param_map.get("RH2M") or {}).get(yyyymmdd))
        ws = _clean_value((param_map.get("WS2M") or {}).get(yyyymmdd))

        if all(v is None for v in (t2m, precip, solar, rh)):
            continue

        if t2m is not None:
            temps.append(t2m)
        if t2m_max is not None and t2m_min is not None:
            avg_t = (t2m_max + t2m_min) / 2.0
            gdd_sum += max(0.0, avg_t - 10.0)
        if precip is not None:
            precip_values.append(precip)
        if solar is not None:
            solar_values.append(solar)
        if rh is not None:
            humidity_values.append(rh)
        if ws is not None:
            wind_values.append(ws)

        series.append(
            {
                "date": iso_date,
                "t2m_c": t2m,
                "t2m_max_c": t2m_max,
                "t2m_min_c": t2m_min,
                "precipitation_mm": precip,
                "solar_kwh_m2": solar,
                "humidity_pct": rh,
                "wind_ms": ws,
            }
        )

    summary = {
        "days_count": len(series),
        "start_date": series[0]["date"] if series else start_dt.isoformat(),
        "end_date": series[-1]["date"] if series else end_dt.isoformat(),
        "avg_temp_c": round(sum(temps) / len(temps), 2) if temps else None,
        "total_precipitation_mm": round(sum(precip_values), 2) if precip_values else None,
        "avg_solar_kwh_m2": round(sum(solar_values) / len(solar_values), 2) if solar_values else None,
        "avg_humidity_pct": round(sum(humidity_values) / len(humidity_values), 2) if humidity_values else None,
        "avg_wind_ms": round(sum(wind_values) / len(wind_values), 2) if wind_values else None,
        "growing_degree_days_base10": round(gdd_sum, 1),
    }

    return {
        "source": "NASA POWER (AG Community)",
        "latitude": lat,
        "longitude": lon,
        "summary": summary,
        "series": series,
    }

