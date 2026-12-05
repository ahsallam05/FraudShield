"""Configuration for the FraudShield backend.

Risk thresholds and predictor selection are configurable via environment
variables; all other values have safe defaults for local development.
"""

import os


def _float_env(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _int_env(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


# Risk bands: LOW < LOW_THRESHOLD, MEDIUM [LOW_THRESHOLD, HIGH_THRESHOLD),
# HIGH >= HIGH_THRESHOLD.
RISK_LOW_THRESHOLD: float = _float_env("RISK_LOW_THRESHOLD", 0.35)
RISK_MEDIUM_THRESHOLD: float = _float_env("RISK_MEDIUM_THRESHOLD", 0.70)
# Alias matching the spec wording (HIGH starts at this threshold).
RISK_HIGH_THRESHOLD: float = RISK_MEDIUM_THRESHOLD

PREDICTOR: str = os.environ.get("PREDICTOR", "real").strip().lower()
PORT: int = _int_env("PORT", 8000)

MAX_BATCH_ROWS: int = 1000
MAX_BATCH_BYTES: int = 5 * 1024 * 1024  # 5 MB


def band_for_score(score: float) -> str:
    """Return the risk band for a score in [0, 1].

    Shared helper used by every predictor and by the API layer so the
    band can never drift from the configured thresholds.
    """
    if score < RISK_LOW_THRESHOLD:
        return "low"
    if score < RISK_HIGH_THRESHOLD:
        return "medium"
    return "high"
