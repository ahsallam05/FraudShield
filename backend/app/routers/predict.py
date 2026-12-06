"""Prediction API routes: health, batch predict, model info."""

import io
import json
import math
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, File, UploadFile, Body
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Dict, Any, Optional

from app import config
from app.predictor import get_predictor
from app.schemas import TransactionInput

router = APIRouter()

_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "model"


class BatchJsonRequest(BaseModel):
    records: List[Dict[str, Any]]

# Predictor is resolved once at import (from PREDICTOR env, default real).
predictor = get_predictor()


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


def _row_error(row_index: int, raw: dict, message: str) -> dict:
    """One failed row in a batch response (never fails the whole batch)."""
    return {
        "row_index": row_index,
        "score": None,
        "risk_band": None,
        "top_reasons": [],
        "transaction": raw,
        "error": message,
    }


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model_version": predictor.version,
        # is_mock is always false: the app ships only the trained model.
        "is_mock": False,
        "predictor": "real",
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

    results: list[dict | None] = [None] * len(df)
    counts = {"low": 0, "medium": 0, "high": 0}
    scores: list[float] = []

    # Validate every row first, then score the valid ones in a single pass.
    valid: list[tuple[int, dict, dict]] = []  # (row_index, raw row, transaction)
    for row_index, record in enumerate(df.to_dict(orient="records")):
        raw = {k: _clean_value(v) for k, v in record.items()}
        # Drop nulls so Pydantic reports genuinely missing required fields.
        candidate = {k: v for k, v in raw.items() if v is not None}
        try:
            txn = TransactionInput(**candidate)
        except Exception as exc:
            results[row_index] = _row_error(row_index, raw, str(exc))
            continue
        valid.append((row_index, raw, txn.model_dump()))

    if valid:
        try:
            predictions = predictor.predict([txn for _, _, txn in valid])
        except Exception:  # a batch-level failure must not sink every row
            predictions = []
            for _, _, txn in valid:
                try:
                    predictions.append(predictor.predict([txn])[0])
                except Exception as exc:
                    predictions.append(exc)

        for (row_index, raw, txn), prediction in zip(valid, predictions):
            if isinstance(prediction, Exception):
                results[row_index] = _row_error(row_index, raw, str(prediction))
                continue
            counts[prediction["risk_band"]] += 1
            scores.append(prediction["score"])
            results[row_index] = {
                "row_index": row_index,
                "score": prediction["score"],
                "risk_band": prediction["risk_band"],
                "top_reasons": prediction["top_reasons"],
                "transaction": txn,
                "error": None,
            }
    return {
        "model_version": predictor.version,
        # is_mock is always false: the app ships only the trained model.
        "is_mock": False,
        "summary": {
            "total": len(results),
            "low": counts["low"],
            "medium": counts["medium"],
            "high": counts["high"],
            "mean_score": round(sum(scores) / len(scores), 4) if scores else 0.0,
        },
        "results": [
            result
            if result is not None
            else _row_error(i, {}, "Row could not be scored.")
            for i, result in enumerate(results)
        ],
    }


@router.post("/predict/batch/json")
async def predict_batch_json(body: BatchJsonRequest):
    if not body.records or not isinstance(body.records, list):
        return JSONResponse(
            status_code=400,
            content={"error": "empty_records", "message": "No records provided."},
        )
    if len(body.records) > config.MAX_BATCH_ROWS:
        return JSONResponse(
            status_code=400,
            content={
                "error": "too_many_rows",
                "message": f"Request has {len(body.records)} records, exceeding the limit of {config.MAX_BATCH_ROWS}.",
            },
        )

    results: list[dict | None] = [None] * len(body.records)
    counts = {"low": 0, "medium": 0, "high": 0}
    scores: list[float] = []

    valid: list[tuple[int, dict, dict]] = []
    for row_index, record in enumerate(body.records):
        raw = {k: _clean_value(v) for k, v in record.items()}
        candidate = {k: v for k, v in raw.items() if v is not None}
        try:
            txn = TransactionInput(**candidate)
        except Exception as exc:
            results[row_index] = _row_error(row_index, raw, str(exc))
            continue
        valid.append((row_index, raw, txn.model_dump()))

    if valid:
        try:
            predictions = predictor.predict([txn for _, _, txn in valid])
        except Exception:
            predictions = []
            for _, _, txn in valid:
                try:
                    predictions.append(predictor.predict([txn])[0])
                except Exception as exc:
                    predictions.append(exc)

        for (row_index, raw, txn), prediction in zip(valid, predictions):
            if isinstance(prediction, Exception):
                results[row_index] = _row_error(row_index, raw, str(prediction))
                continue
            counts[prediction["risk_band"]] += 1
            scores.append(prediction["score"])
            results[row_index] = {
                "row_index": row_index,
                "score": prediction["score"],
                "risk_band": prediction["risk_band"],
                "top_reasons": prediction["top_reasons"],
                "transaction": txn,
                "error": None,
            }
    return {
        "model_version": predictor.version,
        "is_mock": False,
        "summary": {
            "total": len(results),
            "low": counts["low"],
            "medium": counts["medium"],
            "high": counts["high"],
            "mean_score": round(sum(scores) / len(scores), 4) if scores else 0.0,
        },
        "results": [
            result
            if result is not None
            else _row_error(i, {}, "Row could not be scored.")
            for i, result in enumerate(results)
        ],
    }


@router.get("/model/info")
def model_info() -> dict:
    info = _load_json("model_info.json")
    # Computed fields must win over the static JSON.
    return {
        **info,
        "model_version": predictor.version,
        # is_mock is always false: the app ships only the trained model.
        "is_mock": False,
    }
