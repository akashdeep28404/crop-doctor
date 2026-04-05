from __future__ import annotations

import re
from typing import Any


KEYWORD_RULES: list[tuple[tuple[str, ...], str, str]] = [
    (("yellow spot", "yellow spots", "yellow leaf"), "Tomato", "Early Blight"),
    (("brown spot", "brown spots", "dark spot"), "Tomato", "Bacterial Spot"),
    (("mold", "fuzzy", "grey mold", "gray mold"), "Tomato", "Leaf Mold"),
    (("wilting", "wilt", "collapse"), "Potato", "Late Blight"),
    (("potato", "tubers"), "Potato", "Late Blight"),
    (("tomato",), "Tomato", "Early Blight"),
    (("healthy", "green", "no spot"), "Tomato", "Healthy"),
]


class VoiceSuggestService:
    @staticmethod
    def suggest_from_text(text: str) -> dict[str, Any]:
        normalized = re.sub(r"\s+", " ", (text or "").lower().strip())
        if not normalized:
            return {"matches": [], "message": "No speech text received."}

        matches: list[dict[str, Any]] = []
        for keywords, crop, disease in KEYWORD_RULES:
            if any(k in normalized for k in keywords):
                matches.append(
                    {
                        "crop_name": crop,
                        "likely_disease": disease,
                        "confidence_hint": 0.45,
                        "reason": f"Matched phrases related to {disease}.",
                    },
                )

        if not matches:
            return {
                "matches": [
                    {
                        "crop_name": "Unknown",
                        "likely_disease": "Early Blight",
                        "confidence_hint": 0.25,
                        "reason": "Generic leaf stress pattern — verify with image scan.",
                    },
                ],
                "message": "No strong keyword match — showing a cautious default suggestion.",
            }

        unique: list[dict[str, Any]] = []
        seen = set()
        for m in matches:
            key = (m["crop_name"], m["likely_disease"])
            if key not in seen:
                seen.add(key)
                unique.append(m)

        return {"matches": unique[:5], "message": "Possible conditions based on your description."}
