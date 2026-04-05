from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[3]
PEST_KB_PATH = ROOT_DIR / "data" / "pest_knowledge_base.json"

PEST_CLASSES = ["aphids", "beetles", "caterpillars", "none"]


@dataclass
class PestResult:
    pest_name: str
    confidence: float
    inference_mode: str


class PestService:
    def __init__(self) -> None:
        self.knowledge_base = self._load_kb()

    def _load_kb(self) -> dict[str, Any]:
        if not PEST_KB_PATH.exists():
            return {}
        with PEST_KB_PATH.open("r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}

    def _demo_predict(self, image_bytes: bytes) -> tuple[str, float]:
        digest = hashlib.md5(image_bytes).digest()
        bucket = digest[0] % 10
        if bucket < 2:
            name = "aphids"
            confidence = 0.55 + (digest[1] / 255) * 0.25
        elif bucket < 4:
            name = "beetles"
            confidence = 0.52 + (digest[2] / 255) * 0.28
        elif bucket < 5:
            name = "caterpillars"
            confidence = 0.5 + (digest[3] / 255) * 0.3
        else:
            name = "none"
            confidence = 0.7 + (digest[1] / 255) * 0.25
        return name, round(float(confidence), 4)

    def predict(self, image_bytes: bytes) -> PestResult:
        name, confidence = self._demo_predict(image_bytes)
        return PestResult(
            pest_name=name,
            confidence=confidence,
            inference_mode="demo",
        )

    def get_recommendation(self, pest_name: str) -> dict[str, Any]:
        key = pest_name.lower().strip()
        entry = self.knowledge_base.get(key) or self.knowledge_base.get("none", {})
        if not entry:
            return {
                "treatment": {
                    "en": "Monitor leaves regularly. Consult an extension officer if damage spreads.",
                },
                "pesticide": {
                    "en": "Use integrated pest management; apply labeled products only after identification.",
                },
            }
        return entry
