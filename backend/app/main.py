from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

from .database import UPLOADS_DIR, get_db, init_db
from .orm_models import ScanRecord
from .services.advisory_service import get_market_and_advisory
from .services.localization_service import LocalizationService
from .services.metrics_service import load_evaluation_metrics
from .services.model_service import ModelService
from .services.pest_service import PestService
from .services.recommendation_service import RecommendationService
from .services.voice_suggest_service import VoiceSuggestService
from .services.weather_service import compute_disease_risk, fetch_weather_context


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="CropDoctor AI API",
    version="2.0.0",
    description="Hackathon platform API: disease + pest prediction, maps, weather risk, history, Grad-CAM.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", include_in_schema=False)
def root() -> RedirectResponse:
    return RedirectResponse(url="/docs")


model_service = ModelService()
recommendation_service = RecommendationService()
localization_service = LocalizationService()
pest_service = PestService()
voice_suggest_service = VoiceSuggestService()


def _to_english(value: Any) -> str:
    if isinstance(value, dict):
        return str(value.get("en") or next(iter(value.values()), ""))
    return str(value)


def _pest_rec_to_response(rec: dict[str, Any]) -> dict[str, Any]:
    return {
        "treatment": _to_english(rec.get("treatment", "")),
        "pesticide": _to_english(rec.get("pesticide", "")),
    }


@app.get("/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "inference_mode": "demo" if model_service.using_demo_mode else "model",
        "api_version": "2.0.0",
    }


@app.post("/predict")
async def predict(
    image: UploadFile = File(...),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    session_id: str | None = Form(None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload a valid image file.")

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    sid = (session_id or "").strip() or f"anon-{uuid.uuid4().hex[:12]}"

    prediction = model_service.predict(image_bytes)
    pest = pest_service.predict(image_bytes)
    pest_kb = pest_service.get_recommendation(pest.pest_name)

    recommendation = recommendation_service.get_recommendation(
        disease_name=prediction.disease_name,
        crop_name=prediction.crop_name,
    )
    localized = localization_service.build_localized_payload(
        crop_name=prediction.crop_name,
        disease_name=prediction.disease_name,
        confidence=prediction.confidence,
        recommendation=recommendation,
    )

    weather_ctx = await fetch_weather_context(latitude, longitude)
    weather_risk = compute_disease_risk(prediction.disease_name, weather_ctx)

    gradcam = model_service.generate_gradcam_overlay(image_bytes, prediction.class_index)

    image_name = f"{uuid.uuid4().hex}.jpg"
    image_path = UPLOADS_DIR / image_name
    try:
        image_path.write_bytes(image_bytes)
        rel_image = f"uploads/{image_name}"
    except OSError:
        rel_image = None

    record = ScanRecord(
        session_id=sid,
        latitude=latitude,
        longitude=longitude,
        crop_name=prediction.crop_name,
        disease=prediction.disease_name,
        confidence=float(prediction.confidence),
        pest_name=pest.pest_name,
        pest_confidence=float(pest.confidence),
        image_path=rel_image,
        weather_json=json.dumps(weather_ctx),
        risk_level=weather_risk["risk_level"],
        risk_summary=weather_risk["summary"],
        status="detected",
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    disease_block = {
        "crop_name": prediction.crop_name,
        "disease_name": prediction.disease_name,
        "confidence": round(prediction.confidence, 4),
        "class_index": prediction.class_index,
        "class_label": prediction.class_label,
        "inference_mode": prediction.inference_mode,
    }

    pest_block = {
        "pest_name": pest.pest_name,
        "confidence": round(pest.confidence, 4),
        "inference_mode": pest.inference_mode,
        "recommendation": _pest_rec_to_response(pest_kb),
    }

    return {
        "record_id": record.id,
        "session_id": sid,
        "disease_prediction": disease_block,
        "pest_prediction": pest_block,
        "weather_risk": weather_risk,
        "gradcam": gradcam,
        "crop_name": prediction.crop_name,
        "detected_disease": prediction.disease_name,
        "confidence": round(prediction.confidence, 4),
        "inference_mode": prediction.inference_mode,
        "recommendation": {
            "treatment": _to_english(recommendation.get("treatment", "")),
            "pesticide": _to_english(recommendation.get("pesticide", "")),
            "prevention": _to_english(recommendation.get("prevention", "")),
        },
        "localized": localized,
    }


@app.get("/api/map/aggregates")
def map_aggregates(db: Session = Depends(get_db)) -> dict[str, Any]:
    rows = db.query(ScanRecord).filter(ScanRecord.latitude.isnot(None)).all()
    cells: dict[tuple[float, float], dict[str, Any]] = {}
    for r in rows:
        if r.longitude is None:
            continue
        key = (round(float(r.latitude), 2), round(float(r.longitude), 2))
        cell = cells.setdefault(
            key,
            {
                "lat": key[0],
                "lng": key[1],
                "total_scans": 0,
                "diseased_scans": 0,
                "by_disease": {},
            },
        )
        cell["total_scans"] += 1
        if "healthy" not in (r.disease or "").lower():
            cell["diseased_scans"] += 1
        dkey = r.disease or "Unknown"
        cell["by_disease"][dkey] = cell["by_disease"].get(dkey, 0) + 1

    out: list[dict[str, Any]] = []
    for c in cells.values():
        total = max(c["total_scans"], 1)
        ratio = c["diseased_scans"] / total
        if ratio >= 0.55:
            band = "high"
            color = "red"
        elif ratio >= 0.25:
            band = "moderate"
            color = "yellow"
        else:
            band = "low"
            color = "green"
        dominant = max(c["by_disease"].items(), key=lambda x: x[1])[0] if c["by_disease"] else ""
        c["disease_ratio"] = round(ratio, 3)
        c["risk_band"] = band
        c["color_hint"] = color
        c["dominant_disease"] = dominant
        out.append(c)

    return {"cells": out, "count": len(out)}


@app.get("/api/history")
def history_timeline(session_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    sid = (session_id or "").strip()
    if not sid:
        raise HTTPException(status_code=400, detail="session_id is required.")

    rows = (
        db.query(ScanRecord)
        .filter(ScanRecord.session_id == sid)
        .order_by(ScanRecord.created_at.asc())
        .all()
    )
    items = []
    for r in rows:
        items.append(
            {
                "id": r.id,
                "timestamp": r.created_at.isoformat() + "Z",
                "crop_name": r.crop_name,
                "disease": r.disease,
                "confidence": r.confidence,
                "pest_name": r.pest_name,
                "pest_confidence": r.pest_confidence,
                "status": r.status,
                "farmer_notes": r.farmer_notes,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "risk_level": r.risk_level,
                "image_url": f"/api/uploads/{r.image_path.split('/')[-1]}" if r.image_path else None,
            },
        )
    return {"session_id": sid, "events": items}


@app.patch("/api/history/{record_id}/status")
def update_history_status(
    record_id: int,
    payload: dict[str, Any],
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    record = db.query(ScanRecord).filter(ScanRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found.")

    status = str(payload.get("status", "")).strip()
    notes = payload.get("farmer_notes")
    if status:
        record.status = status[:64]
    if notes is not None:
        record.farmer_notes = str(notes)[:2000]
    db.commit()
    db.refresh(record)
    return {
        "id": record.id,
        "status": record.status,
        "farmer_notes": record.farmer_notes,
    }


@app.get("/api/metrics/evaluation")
def evaluation_metrics() -> dict[str, Any]:
    return load_evaluation_metrics()


@app.get("/api/advisory")
def advisory_panel(crop: str | None = None) -> dict[str, Any]:
    return get_market_and_advisory(crop_filter=crop)


@app.post("/api/voice/suggest")
def voice_suggest(payload: dict[str, Any]) -> dict[str, Any]:
    text = str(payload.get("text", ""))
    return voice_suggest_service.suggest_from_text(text)


@app.get("/api/stats/summary")
def stats_summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    total = db.query(func.count(ScanRecord.id)).scalar() or 0
    diseased = (
        db.query(func.count(ScanRecord.id))
        .filter(~func.lower(ScanRecord.disease).like("%healthy%"))
        .scalar()
        or 0
    )
    return {
        "total_predictions": int(total),
        "disease_detections": int(diseased),
    }


@app.get("/api/uploads/{filename}")
def serve_upload(filename: str):
    safe = Path(filename).name
    path = UPLOADS_DIR / safe
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(path)
