"""Predictor factory: selects the predictor from the PREDICTOR env var."""

from app.config import PREDICTOR
from app.predictor.base import Predictor
from app.predictor.mock import MockPredictor
from app.predictor.real import RealPredictor


def get_predictor(name: str | None = None) -> Predictor:
    """Return a predictor for ``PREDICTOR=mock|real`` (default from config).

    Raises ValueError for any other value so a typo can never silently
    fall back to the mock.
    """
    selected = (name or PREDICTOR).strip().lower()
    if selected == "mock":
        return MockPredictor()
    if selected == "real":
        return RealPredictor()
    raise ValueError(
        f"Unknown PREDICTOR={selected!r}: expected 'mock' or 'real'."
    )


__all__ = ["MockPredictor", "Predictor", "RealPredictor", "get_predictor"]
