"""Real (trained-model) predictor.

Loads the LightGBM model, preprocessor, and all artifacts at startup.
Scoring follows the exact pipeline from the notebook:
  defaults.json → override supplied fields → TransactionDT from hour/day_of_week
  → has_identity from device/identity fields → clean_and_create_features
  → preprocessor.transform → model.predict_proba → thresholds.json for bands.
"""

import json
import logging
import sys
from pathlib import Path
from typing import Any

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd

from app.config import band_for_score
from app.predictor.base import PredictionResult, Reason

logger = logging.getLogger(__name__)

# Path to model artifacts directory
MODEL_DIR = Path(__file__).resolve().parent.parent.parent / "model"

# Columns that indicate identity information (supplied -> has_identity = 1)
IDENTITY_FIELD_PREFIXES = ("id_", "DeviceInfo")
IDENTITY_FIELDS = {"DeviceType"}


class RealPredictor:
    """LightGBM predictor backed by the trained model artifacts."""

    version: str = "real-1.0.0"

    def __init__(self):
        self._load_artifacts()

    def _load_artifacts(self):
        """Load all model artifacts once at startup."""
        logger.info("Loading model artifacts from %s", MODEL_DIR)

        # Load model
        self._model = joblib.load(MODEL_DIR / "model.pkl")
        logger.info("Model loaded: %s", type(self._model).__name__)

        # Load preprocessor
        self._preprocessor = joblib.load(MODEL_DIR / "preprocessor.pkl")
        logger.info("Preprocessor loaded")

        # Load column order (model feature names)
        with open(MODEL_DIR / "columns.json", encoding="utf-8") as f:
            self._model_columns = json.load(f)
        logger.info("Model columns: %d", len(self._model_columns))

        # Load raw schema (dtypes for all raw input columns)
        with open(MODEL_DIR / "raw_schema.json", encoding="utf-8") as f:
            self._raw_schema = json.load(f)
        logger.info("Raw schema columns: %d", len(self._raw_schema))

        # Load defaults
        with open(MODEL_DIR / "defaults.json", encoding="utf-8") as f:
            self._defaults = json.load(f)
        logger.info("Defaults loaded: %d keys", len(self._defaults))

        # Load thresholds
        with open(MODEL_DIR / "thresholds.json", encoding="utf-8") as f:
            self._thresholds = json.load(f)
        logger.info("Thresholds: high=%.6f, medium=%.6f", self._thresholds["high"], self._thresholds["medium"])

        # Load model info
        with open(MODEL_DIR / "model_info.json", encoding="utf-8") as f:
            self._model_info = json.load(f)
        logger.info("Model info loaded: %s", self._model_info.get("model_type", "unknown"))

        # Identify text columns that must be object dtype
        self._text_columns = {
            col for col, dtype in self._raw_schema.items() if dtype == "object"
        }

        # Import feature engineering functions. The pickles resolve to
        # ``model.features.Preprocessor``, so the backend root (the parent of
        # this ``model`` package) must be importable.
        backend_root = str(MODEL_DIR.parent)
        if backend_root not in sys.path:
            sys.path.insert(0, backend_root)

        from model.features import clean_and_create_features

        self._clean_and_create_features = clean_and_create_features

        # Identify default hour/day from TransactionDT default
        default_dt = self._defaults.get("TransactionDT", 5889672)
        self._default_hour = (default_dt // 3600) % 24
        self._default_day_of_week = (default_dt // 86400) % 7

    def predict(self, rows: list[dict]) -> list[PredictionResult]:
        """Score all rows in one pass; one PredictionResult per row, in order."""
        if not rows:
            return []

        # Merge every row over the defaults (overrides, TransactionDT, has_identity)
        merged_rows = [self._merge_row(row) for row in rows]

        # One DataFrame for the whole batch: all raw columns, correct dtypes
        df = self._build_raw_dataframe(merged_rows)

        # Ensure id_30 and id_31 are string type for .str accessor in clean_and_create_features
        for col in ("id_30", "id_31"):
            if col in df.columns:
                df[col] = df[col].astype(object).where(df[col].notna(), None)

        # clean_and_create_features -> preprocessor.transform, once for the batch
        features_df = self._clean_and_create_features(df)
        processed = self._preprocessor.transform(features_df)

        # Ensure column order matches model's expected columns
        processed = processed.reindex(columns=self._model_columns, fill_value=np.nan)

        # Probability of positive class (fraud) for every row: shape (n_samples, 2)
        proba = self._model.predict_proba(processed, raw_score=False)
        scores = [float(p) for p in proba[:, 1]]

        # Feature contributions (SHAP-like) for the batch, once
        contributions = self._contribution_rows(processed)
        feature_names = processed.columns.tolist()

        results: list[PredictionResult] = []
        for score, row_contribs in zip(scores, contributions):
            results.append(
                PredictionResult(
                    score=round(score, 4),
                    risk_band=self._band_for_score(score),
                    top_reasons=self._top_reasons(row_contribs, feature_names),
                )
            )
        return results

    def _merge_row(self, row: dict) -> dict:
        """Merge one supplied row over the defaults and derive TransactionDT/has_identity."""
        # Start from defaults
        merged = self._defaults.copy()

        # Override ONLY the fields supplied in the row
        for key, value in row.items():
            if key in self._raw_schema:
                merged[key] = value

        # Handle hour/day_of_week -> TransactionDT
        # If hour and/or day_of_week supplied, compute TransactionDT
        # Use default's hour/day for the one not supplied
        hour = row.get("hour")
        day_of_week = row.get("day_of_week")
        if hour is not None or day_of_week is not None:
            h = hour if hour is not None else self._default_hour
            d = day_of_week if day_of_week is not None else self._default_day_of_week
            merged["TransactionDT"] = d * 86400 + h * 3600

        # has_identity = 1 only if DeviceType or any id_*/DeviceInfo field is supplied
        has_identity_supplied = False
        for key, value in row.items():
            if key == "DeviceType" and value is not None:
                has_identity_supplied = True
                break
            if key.startswith("id_") and value is not None:
                has_identity_supplied = True
                break
            if key == "DeviceInfo" and value is not None:
                has_identity_supplied = True
                break
        if has_identity_supplied:
            merged["has_identity"] = 1

        return merged

    def _build_raw_dataframe(self, merged_rows: list[dict]) -> pd.DataFrame:
        """Build a DataFrame with all raw columns and correct dtypes, one row per input."""
        data: dict[str, list] = {}
        for col, dtype in self._raw_schema.items():
            values: list = []
            for merged in merged_rows:
                value = merged.get(col)
                if value is None:
                    values.append(np.nan)
                elif dtype == "object":
                    # Text columns must be object dtype
                    values.append(str(value))
                elif dtype.startswith("int"):
                    values.append(int(value))
                elif dtype.startswith("float"):
                    values.append(float(value))
                else:
                    values.append(value)
            data[col] = values
        return pd.DataFrame(data)

    def _band_for_score(self, score: float) -> str:
        """Return risk band using model-specific thresholds from thresholds.json."""
        if score >= self._thresholds["high"]:
            return "high"
        if score >= self._thresholds["medium"]:
            return "medium"
        return "low"

    def _contribution_rows(self, processed: pd.DataFrame) -> list[np.ndarray]:
        """Per-row feature contributions (the trailing bias column is dropped)."""
        try:
            # pred_contrib returns (n_samples, n_features + 1); last column is bias
            contribs = self._model.predict(processed, pred_contrib=True)
        except Exception as e:
            logger.warning("Could not compute feature contributions: %s", e)
            return [np.empty(0) for _ in range(len(processed))]
        return [row[:-1] for row in contribs]

    def _top_reasons(
        self, feature_contribs: np.ndarray, feature_names: list[str]
    ) -> list[Reason]:
        """Top 3 features pushing the score UP for one row (bias excluded)."""
        positive = [
            (name, float(c)) for name, c in zip(feature_names, feature_contribs) if c > 0
        ]
        positive.sort(key=lambda pair: pair[1], reverse=True)
        return [
            Reason(
                feature=name,
                label=self._readable_label(name),
                direction="increases",
                impact=round(impact, 4),
            )
            for name, impact in positive[:3]
        ]

    def _readable_label(self, feature: str) -> str:
        """Map technical feature name to readable label."""
        # Known readable mappings
        readable_map = {
            "TransactionAmt": "Transaction amount",
            "TransactionDT": "Transaction time",
            "ProductCD": "Product type",
            "card1": "Card 1",
            "card2": "Card 2",
            "card3": "Card 3",
            "card4": "Card network",
            "card5": "Card 5",
            "card6": "Card type",
            "addr1": "Address 1",
            "addr2": "Address 2",
            "dist1": "Distance 1",
            "dist2": "Distance 2",
            "P_emaildomain": "Purchaser email domain",
            "R_emaildomain": "Recipient email domain",
            "DeviceType": "Device type",
            "DeviceInfo": "Device info",
            "has_identity": "Has identity info",
            "hour": "Hour of day",
            "day_of_week": "Day of week",
            "amt_log": "Log transaction amount",
            "amt_cents": "Cents part of amount",
            "email_match": "Email domains match",
            "n_missing": "Number of missing fields",
        }

        if feature in readable_map:
            return readable_map[feature]

        # V, C, D, id features -> "Anonymised feature <name>"
        if feature.startswith(("V", "C", "D", "id_", "M")):
            return f"Anonymised feature {feature}"

        # Fallback
        return feature

    def model_info(self) -> dict:
        """Return model info from the real model_info.json with is_mock=false."""
        info = self._model_info.copy()
        info["model_version"] = self.version
        info["is_mock"] = False
        # Remove legacy_* keys (Recall@1% etc.)
        if "metrics" in info:
            for model_name in ("decision_tree", "lightgbm"):
                if model_name in info["metrics"]:
                    info["metrics"][model_name] = {
                        k: v
                        for k, v in info["metrics"][model_name].items()
                        if not k.startswith("legacy_")
                    }
        if "weighted_vs_unweighted" in info:
            for wt in ("unweighted", "weighted"):
                if wt in info["weighted_vs_unweighted"]:
                    for model_name in ("decision_tree", "lightgbm"):
                        if model_name in info["weighted_vs_unweighted"][wt]:
                            info["weighted_vs_unweighted"][wt][model_name] = {
                                k: v
                                for k, v in info["weighted_vs_unweighted"][wt][model_name].items()
                                if not k.startswith("legacy_")
                            }
        return info