"""Predictor protocol — the seam where the real model plugs in later.

Any predictor (mock now, the teammate's trained model later) must satisfy
this Protocol: a ``version`` string, a ``predict`` method over raw row
dicts, and a ``model_info`` method. The API layer only ever talks to a
``Predictor``; it never imports a concrete predictor class directly.
"""

from typing import Literal, Protocol, TypedDict

from app.config import band_for_score

RiskBand = Literal["low", "medium", "high"]
Direction = Literal["increases", "decreases"]


class Reason(TypedDict):
    feature: str
    label: str
    direction: Direction
    impact: float


class PredictionResult(TypedDict):
    score: float
    risk_band: RiskBand
    top_reasons: list[Reason]


class Predictor(Protocol):
    """Protocol every predictor must satisfy."""

    version: str

    def predict(self, rows: list[dict]) -> list[PredictionResult]:
        """Score each row dict; return one PredictionResult per row, in order."""
        ...

    def model_info(self) -> dict:
        """Return a JSON-serialisable dict describing the model."""
        ...


__all__ = [
    "Direction",
    "PredictionResult",
    "Predictor",
    "Reason",
    "RiskBand",
    "band_for_score",
]
