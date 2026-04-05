from __future__ import annotations

import os
from typing import Any

import httpx

OPENWEATHER_KEY = os.environ.get("OPENWEATHER_API_KEY", "").strip()


async def fetch_weather_context(
    latitude: float | None,
    longitude: float | None,
) -> dict[str, Any]:
    if latitude is None or longitude is None:
        return _mock_weather("location not provided")

    if not OPENWEATHER_KEY:
        return _mock_weather("demo (set OPENWEATHER_API_KEY for live data)")

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            current = await client.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={
                    "lat": latitude,
                    "lon": longitude,
                    "appid": OPENWEATHER_KEY,
                    "units": "metric",
                },
            )
            current.raise_for_status()
            cur = current.json()
            fc = await client.get(
                "https://api.openweathermap.org/data/2.5/forecast",
                params={
                    "lat": latitude,
                    "lon": longitude,
                    "appid": OPENWEATHER_KEY,
                    "units": "metric",
                    "cnt": 8,
                },
            )
            fc.raise_for_status()
            forecast = fc.json()
        return _parse_openweather(cur, forecast)
    except Exception as exc:  # pragma: no cover - network
        return _mock_weather(f"fallback ({exc.__class__.__name__})")


def _parse_openweather(current: dict[str, Any], forecast: dict[str, Any]) -> dict[str, Any]:
    main = current.get("main") or {}
    rain_next_24h = 0.0
    for item in (forecast.get("list") or [])[:8]:
        if "rain" in item and isinstance(item["rain"], dict):
            rain_next_24h += float(item["rain"].get("3h", 0) or 0)
    return {
        "source": "openweather",
        "temperature_c": float(main.get("temp", 22)),
        "humidity_pct": float(main.get("humidity", 60)),
        "description": (current.get("weather") or [{}])[0].get("description", ""),
        "rain_next_24h_mm": round(rain_next_24h, 2),
    }


def _mock_weather(note: str) -> dict[str, Any]:
    return {
        "source": "mock",
        "note": note,
        "temperature_c": 26.0,
        "humidity_pct": 78.0,
        "description": "partly cloudy",
        "rain_next_24h_mm": 4.5,
    }


def compute_disease_risk(
    disease_name: str,
    weather: dict[str, Any],
) -> dict[str, Any]:
    d = disease_name.lower()
    healthy = "healthy" in d
    fungal_hint = any(
        x in d
        for x in (
            "blight",
            "mold",
            "mildew",
            "rust",
            "spot",
            "rot",
        )
    )

    humidity = float(weather.get("humidity_pct", 60))
    rain = float(weather.get("rain_next_24h_mm", 0))
    temp = float(weather.get("temperature_c", 25))

    score = 20
    reasons: list[str] = []

    if healthy:
        score = min(score, 25)
        reasons.append("Model indicates healthy tissue — maintain routine scouting.")
    else:
        score += 25
        reasons.append("Disease signs detected — elevated baseline risk.")

    if humidity >= 80:
        score += 25
        reasons.append("High humidity supports fungal spore germination.")
    elif humidity >= 65:
        score += 12
        reasons.append("Moderate humidity — monitor leaf wetness periods.")

    if rain >= 5:
        score += 20
        reasons.append("Rain in the forecast increases splash dispersal and leaf wetness.")
    elif rain >= 1:
        score += 8

    if fungal_hint and humidity >= 70:
        score += 15
        reasons.append("Fungal-type disease pattern with moist conditions.")

    if 18 <= temp <= 28 and fungal_hint:
        score += 8
        reasons.append("Temperature is in a favorable range for many foliar pathogens.")

    score = max(0, min(100, int(score)))

    if score >= 70:
        level = "high"
        headline = "High disease pressure likely — prioritize protective action."
    elif score >= 40:
        level = "moderate"
        headline = "Moderate risk — schedule scouting and preventive measures."
    else:
        level = "low"
        headline = "Lower immediate risk — continue good cultural practices."

    summary = headline + " " + (reasons[0] if reasons else "")

    return {
        "risk_level": level,
        "risk_score": score,
        "summary": summary.strip(),
        "factors": reasons,
        "weather": weather,
    }
