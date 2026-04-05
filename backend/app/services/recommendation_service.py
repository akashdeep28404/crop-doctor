from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[3]
KNOWLEDGE_BASE_PATH = ROOT_DIR / "data" / "knowledge_base.json"

DEFAULT_RECOMMENDATION = {
    "treatment": {
        "en": "Inspect the crop manually and consult a local agriculture expert.",
        "hi": "फसल की मैन्युअल जांच करें और स्थानीय कृषि विशेषज्ञ से सलाह लें।",
        "pa": "ਫਸਲ ਦੀ ਹੱਥੋਂ ਜਾਂਚ ਕਰੋ ਅਤੇ ਸਥਾਨਕ ਖੇਤੀ ਮਾਹਿਰ ਨਾਲ ਸਲਾਹ ਕਰੋ।",
    },
    "pesticide": {
        "en": "Use a broad-spectrum fungicide/insecticide only after expert validation.",
        "hi": "विशेषज्ञ की सलाह के बाद ही उपयुक्त फफूंदनाशी/कीटनाशी का प्रयोग करें।",
        "pa": "ਮਾਹਿਰ ਦੀ ਸਲਾਹ ਤੋਂ ਬਾਅਦ ਹੀ ਉਚਿਤ ਫਫੂੰਦਨਾਸ਼ਕ/ਕੀਟਨਾਸ਼ਕ ਵਰਤੋ।",
    },
    "prevention": {
        "en": "Maintain field hygiene, crop rotation, and balanced irrigation.",
        "hi": "खेत की स्वच्छता, फसल चक्र और संतुलित सिंचाई बनाए रखें।",
        "pa": "ਖੇਤ ਦੀ ਸਫ਼ਾਈ, ਫਸਲ ਚੱਕਰ ਅਤੇ ਸੰਤੁਲਿਤ ਸਿੰਚਾਈ ਬਣਾਈ ਰੱਖੋ।",
    },
}


class RecommendationService:
    def __init__(self, kb_path: Path = KNOWLEDGE_BASE_PATH) -> None:
        self.kb_path = kb_path
        self.knowledge_base = self._load_knowledge_base()
        self.normalized_index = {
            self._normalize_key(key): value
            for key, value in self.knowledge_base.items()
        }

    def _load_knowledge_base(self) -> dict[str, Any]:
        if not self.kb_path.exists():
            return {}
        with self.kb_path.open("r", encoding="utf-8") as file:
            data = json.load(file)
            return data if isinstance(data, dict) else {}

    @staticmethod
    def _normalize_key(value: str) -> str:
        return " ".join(value.lower().replace("_", " ").split())

    def get_recommendation(self, disease_name: str, crop_name: str) -> dict[str, Any]:
        candidate_keys = [
            f"{crop_name} {disease_name}",
            disease_name,
        ]

        for key in candidate_keys:
            normalized = self._normalize_key(key)
            if normalized in self.normalized_index:
                return self.normalized_index[normalized]

        if "healthy" in disease_name.lower() and "healthy" in self.normalized_index:
            return self.normalized_index["healthy"]

        return DEFAULT_RECOMMENDATION
