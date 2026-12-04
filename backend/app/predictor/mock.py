"""Deterministic rule-based mock predictor.

Used for development and demo until the teammate's trained model is
integrated. The score is a transparent, hand-tuned sum of contributions
from a few interpretable signals — it is NOT a probability and must never
be presented as one. Same input always yields the same output.
"""

from app.config import band_for_score
from app.predictor.base import PredictionResult, Reason

_COMMON_DOMAINS = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com"}


def _lookup(row: dict, name: str):
    """Case-insensitive key lookup so CSV / JSON casing does not matter."""
    if name in row:
        return row[name]
    lowered = name.lower()
    for key, value in row.items():
        if str(key).lower() == lowered:
            return value
    return None


def _to_float(value, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_int(value):
    try:
        if value is None:
            return None
        return int(float(value))
    except (TypeError, ValueError):
        return None


class MockPredictor:
    """Deterministic rule-based predictor (version ``mock-1.0.0``)."""

    version: str = "mock-1.0.0"

    def predict(self, rows: list[dict]) -> list[PredictionResult]:
        return [self._predict_one(row) for row in rows]

    def _predict_one(self, row: dict) -> PredictionResult:
        reasons: list[Reason] = []
        score = 0.05  # base rate-ish prior, well below the low threshold

        # --- Transaction amount -------------------------------------------------
        amount = _to_float(_lookup(row, "TransactionAmt"), 0.0)
        if amount >= 10_000:
            impact = 0.35
        elif amount >= 5_000:
            impact = 0.25
        elif amount >= 1_000:
            impact = 0.15
        elif amount >= 500:
            impact = 0.08
        elif amount >= 200:
            impact = 0.03
        else:
            impact = -0.03
        score += impact
        reasons.append(
            Reason(
                feature="TransactionAmt",
                label="High transaction amount"
                if impact > 0
                else "Low transaction amount",
                direction="increases" if impact > 0 else "decreases",
                impact=round(impact, 4),
            )
        )

        # --- Product type -------------------------------------------------------
        product = _lookup(row, "ProductCD")
        product = str(product).strip().upper() if product is not None else ""
        product_impact = {"H": 0.18, "C": 0.08, "R": 0.05, "S": 0.02, "W": 0.0}.get(
            product, 0.0
        )
        if product_impact:
            score += product_impact
            reasons.append(
                Reason(
                    feature="ProductCD",
                    label="Product type H"
                    if product == "H"
                    else f"Product type {product}",
                    direction="increases",
                    impact=round(product_impact, 4),
                )
            )

        # --- Email domain -------------------------------------------------------
        domain = _lookup(row, "P_emaildomain")
        domain = str(domain).strip().lower() if domain not in (None, "") else ""
        if not domain:
            impact = 0.05
            label = "Missing email domain"
        elif domain in _COMMON_DOMAINS:
            impact = -0.03
            label = "Common email domain"
        else:
            impact = 0.12
            label = "Uncommon email domain"
        score += impact
        reasons.append(
            Reason(
                feature="P_emaildomain",
                label=label,
                direction="increases" if impact > 0 else "decreases",
                impact=round(impact, 4),
            )
        )

        # --- Hour of day --------------------------------------------------------
        hour = _to_int(_lookup(row, "hour"))
        if hour is not None and 0 <= hour <= 5:
            impact = 0.15
            label = "Late-night transaction"
        elif hour is not None and hour >= 22:
            impact = 0.07
            label = "Late-night transaction"
        else:
            impact = 0.0
            label = ""
        if impact:
            score += impact
            reasons.append(
                Reason(
                    feature="hour",
                    label=label,
                    direction="increases",
                    impact=round(impact, 4),
                )
            )

        # --- Device type --------------------------------------------------------
        device = _lookup(row, "DeviceType")
        device = str(device).strip().lower() if device is not None else ""
        if device == "mobile":
            impact = 0.06
            score += impact
            reasons.append(
                Reason(
                    feature="DeviceType",
                    label="Mobile device",
                    direction="increases",
                    impact=round(impact, 4),
                )
            )

        score = round(min(0.99, max(0.01, score)), 4)
        top_reasons = sorted(reasons, key=lambda r: abs(r["impact"]), reverse=True)[:3]
        return PredictionResult(
            score=score,
            risk_band=band_for_score(score),
            top_reasons=top_reasons,
        )

    def model_info(self) -> dict:
        return {
            "model_version": self.version,
            "is_mock": True,
            "model_type": "LightGBM (mock)",
            "predictor": "mock",
            "note": (
                "Deterministic rule-based mock predictor for development/demo. "
                "Scores are heuristic risk scores, not probabilities. "
                "Replace with the trained model via PREDICTOR=real."
            ),
        }
