"""Predictor factory: returns the trained-model predictor."""

from app.config import PREDICTOR
from app.predictor.base import Predictor
from app.predictor.real import RealPredictor


def get_predictor(name: str | None = None) -> Predictor:
    """Return the trained-model predictor.

    Only ``"real"`` (the default) is accepted; any other value raises
    ValueError so a typo can never silently change the predictor.
    """
    selected = (name or PREDICTOR).strip().lower()
    if selected == "real":
        return RealPredictor()
    raise ValueError(
        f"Unknown PREDICTOR={selected!r}: expected 'real'."
    )


__all__ = ["Predictor", "RealPredictor", "get_predictor"]
