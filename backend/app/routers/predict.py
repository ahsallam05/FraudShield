"""Prediction API routes: health, samples, single + batch predict, model info."""

import io
import json
import math
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, File, UploadFile
from fastapi.responses import JSONResponse

from app import config
from app.predictor import get_predictor
from app.schemas import TransactionInput

router = APIRouter()

_DATA_DIR = Path(__file__).resolve().parent.parent / "data"

# Predictor is resolved once at import (from PREDICTOR env, default real).
predictor = get_predictor()


def _is_mock() -> bool:
    return predictor.version.startswith("mock")


def _load_json(name: str) -> dict | list:
    with open(_DATA_DIR / name, encoding="utf-8") as f:
        return json.load(f)


# Canonical column names, matched case-insensitively for CSV uploads.
_COLUMN_MAP = {
    "transactionamt": "TransactionAmt",
    "productcd": "ProductCD",
    "card4": "card4",
    "card6": "card6",
    "p_emaildomain": "P_emaildomain",
    "r_emaildomain": "R_emaildomain",
    "devicetype": "DeviceType",
    "hour": "hour",
    "day_of_week": "day_of_week",
}


def _clean_value(value):
    """Convert pandas/numpy scalars to plain JSON-able Python values."""
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    # numpy scalars
    if hasattr(value, "item"):
        try:
            return value.item()
        except (ValueError, TypeError):
            pass
    return value


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model_version": predictor.version,
        "is_mock": _is_mock(),
        "predictor": "mock" if _is_mock() else "real",
    }


@router.get("/samples")
def samples() -> dict:
    data = _load_json("samples.json")
    # Score each sample using the predictor
    scored_samples = []
    for sample in data:
        # Extract fields that the predictor needs
        row = {k: v for k, v in sample.items() if k not in ("id", "label")}
        result = predictor.predict([row])[0]
        scored_samples.append({
            **sample,
            "score": result["score"],
            "risk_band": result["risk_band"],
            "top_reasons": result["top_reasons"],
        })
    return {
        "model_version": predictor.version,
        "is_mock": _is_mock(),
        "count": len(scored_samples),
        "samples": scored_samples,
    }


@router.post("/predict")
def predict(transaction: TransactionInput) -> dict:
    row = transaction.model_dump()
    result = predictor.predict([row])[0]
    return {
        "model_version": predictor.version,
        "is_mock": _is_mock(),
        "score": result["score"],
        "risk_band": result["risk_band"],
        "top_reasons": result["top_reasons"],
        "transaction": row,
    }


@router.post("/predict/batch")
async def predict_batch(file: UploadFile = File(...)):
    contents = await file.read()
    if not contents or not contents.strip():
        return JSONResponse(
            status_code=400,
            content={"error": "empty_file", "message": "Uploaded CSV file is empty."},
        )
    if len(contents) > config.MAX_BATCH_BYTES:
        return JSONResponse(
            status_code=400,
            content={
                "error": "file_too_large",
                "message": f"Uploaded file exceeds the {config.MAX_BATCH_BYTES // (1024 * 1024)} MB limit.",
            },
        )
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as exc:  # malformed CSV
        return JSONResponse(
            status_code=400,
            content={"error": "invalid_csv", "message": f"Could not parse CSV: {exc}"},
        )
    if df.empty or len(df.columns) == 0:
        return JSONResponse(
            status_code=400,
            content={"error": "empty_file", "message": "Uploaded CSV file is empty."},
        )
    # Normalise column names case-insensitively where sensible.
    df = df.rename(
        columns=lambda c: _COLUMN_MAP.get(str(c).strip().lower(), str(c).strip())
    )
    if "TransactionAmt" not in df.columns:
        return JSONResponse(
            status_code=400,
            content={
                "error": "missing_column",
                "message": "CSV is missing the required 'TransactionAmt' column.",
            },
        )
    if len(df) > config.MAX_BATCH_ROWS:
        return JSONResponse(
            status_code=400,
            content={
                "error": "too_many_rows",
                "message": f"CSV has {len(df)} rows, exceeding the limit of {config.MAX_BATCH_ROWS}.",
            },
        )
    # Coerce numeric columns; bad values become NaN -> per-row validation error.
    for col in ("TransactionAmt", "hour", "day_of_week"):
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    results: list[dict] = []
    counts = {"low": 0, "medium": 0, "high": 0}
    scores: list[float] = []
    for row_index, record in enumerate(df.to_dict(orient="records")):
        raw = {k: _clean_value(v) for k, v in record.items()}
        # Drop nulls so Pydantic reports genuinely missing required fields.
        candidate = {k: v for k, v in raw.items() if v is not None}
        try:
            txn = TransactionInput(**candidate)
            result = predictor.predict([txn.model_dump()])[0]
            counts[result["risk_band"]] += 1
            scores.append(result["score"])
            results.append(
                {
                    "row_index": row_index,
                    "score": result["score"],
                    "risk_band": result["risk_band"],
                    "top_reasons": result["top_reasons"],
                    "transaction": txn.model_dump(),
                    "error": None,
                }
            )
        except Exception as exc:
            results.append(
                {
                    "row_index": row_index,
                    "score": None,
                    "risk_band": None,
                    "top_reasons": [],
                    "transaction": raw,
                    "error": str(exc),
                }
            )
    return {
        "model_version": predictor.version,
        "is_mock": _is_mock(),
        "summary": {
            "total": len(results),
            "low": counts["low"],
            "medium": counts["medium"],
            "high": counts["high"],
            "mean_score": round(sum(scores) / len(scores), 4) if scores else 0.0,
        },
        "results": results,
    }


@router.get("/model/info")
def model_info() -> dict:
    info = _load_json("model_info.json")
    # Computed fields must win over the static JSON so PREDICTOR=real is
    # never reported as the mock model.
    return {
        **info,
        "model_version": predictor.version,
        "is_mock": _is_mock(),
    }
