"""Stub for the real (trained-model) predictor.

TODO (integration phase): implement this class to load the teammate's
trained model (e.g. a LightGBM model saved with joblib) and implement
``predict`` / ``model_info`` to satisfy the ``Predictor`` protocol in
``app.predictor.base`` — same return shapes, scores in [0, 1], risk bands
via ``app.config.band_for_score``, at most 3 reasons sorted by
|impact| descending. Until then every call raises NotImplementedError so
a half-wired model can never silently serve mock-looking scores.
"""

from app.predictor.base import PredictionResult


class RealPredictor:
    """Placeholder for the trained-model predictor — not yet implemented."""

    version: str = "real-1.0.0"

    def predict(self, rows: list[dict]) -> list[PredictionResult]:
        raise NotImplementedError(
            "RealPredictor is not implemented yet: load the trained model "
            "(see TODO in app/predictor/real.py) and set PREDICTOR=real "
            "only after the integration phase is complete."
        )

    def model_info(self) -> dict:
        raise NotImplementedError(
            "RealPredictor is not implemented yet: load the trained model "
            "(see TODO in app/predictor/real.py) and set PREDICTOR=real "
            "only after the integration phase is complete."
        )
