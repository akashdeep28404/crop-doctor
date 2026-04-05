from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[3]
METRICS_PATH = ROOT_DIR / "model" / "artifacts" / "evaluation_metrics.json"


def load_evaluation_metrics() -> dict[str, Any]:
    if not METRICS_PATH.exists():
        return {
            "error": "No evaluation_metrics.json found. Train the model to generate metrics.",
            "accuracy": None,
            "confusion_matrix": [],
            "class_names": [],
        }
    with METRICS_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)
