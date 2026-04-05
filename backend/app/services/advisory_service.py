from __future__ import annotations

from datetime import datetime
from typing import Any


def get_market_and_advisory(crop_filter: str | None = None) -> dict[str, Any]:
    month = datetime.utcnow().strftime("%B")
    prices = [
        {"crop": "Tomato", "unit": "quintal", "price_inr": 4200, "market": "Azadpur (indicative)", "trend": "+3%"},
        {"crop": "Potato", "unit": "quintal", "price_inr": 1100, "market": "APMC average (mock)", "trend": "-1%"},
        {"crop": "Wheat", "unit": "quintal", "price_inr": 2400, "market": "MSP reference", "trend": "stable"},
        {"crop": "Onion", "unit": "quintal", "price_inr": 2800, "market": "Lasalgaon (indicative)", "trend": "+5%"},
    ]
    if crop_filter:
        cf = crop_filter.strip().lower()
        prices = [p for p in prices if cf in p["crop"].lower()]

    tips = [
        "Harvest tomatoes when color is uniform and fruits are firm — avoid bruising during transport.",
        "For potatoes, cure tubers in a dark, ventilated space before storage to reduce rot risk.",
        "Morning irrigation reduces leaf wetness duration compared to late evening watering.",
    ]

    seasonal = (
        f"{month}: Watch for humidity-driven foliar diseases after monsoon showers; "
        "improve row spacing for airflow."
    )

    return {
        "generated_at_utc": datetime.utcnow().isoformat() + "Z",
        "disclaimer": "Prices are illustrative demo data for hackathon presentation.",
        "market_prices": prices,
        "harvesting_tips": tips,
        "seasonal_advice": seasonal,
    }
