"""Predictor contract tests.

``check_predictor_contract`` is the reusable contract ANY Predictor must
pass. It is run here against MockPredictor and RealPredictor.
"""

import pytest

from app.config import band_for_score
from app.predictor import get_predictor
from app.predictor.mock import MockPredictor
from app.predictor.real import RealPredictor


def check_predictor_contract(predictor, band_func=None):
    """Contract that any predictor must satisfy.

    Args:
        predictor: The predictor instance to test.
        band_func: Optional function(score) -> band. If not provided, uses
            the config's band_for_score (for mock). RealPredictor uses its
            own thresholds internally.
    """
    if band_func is None:
        band_func = band_for_score

    rows = [
        {"TransactionAmt": 45.99, "ProductCD": "W", "card4": "visa",
         "card6": "debit", "P_emaildomain": "gmail.com",
         "DeviceType": "desktop", "hour": 14},
        {"TransactionAmt": 12000, "ProductCD": "H", "card4": "american express",
         "card6": "credit", "P_emaildomain": "rare-mail.example",
         "DeviceType": "mobile", "hour": 3},
        {"TransactionAmt": 500, "ProductCD": "C", "card4": "mastercard",
         "card6": "credit", "P_emaildomain": "yahoo.com",
         "DeviceType": "mobile", "hour": 23},
    ]
    results = predictor.predict(rows)
    assert len(results) == len(rows)
    for result in results:
        assert 0.0 <= result["score"] <= 1.0
        # Band must follow the predictor's thresholds exactly.
        assert result["risk_band"] == band_func(result["score"])
        assert result["risk_band"] in ("low", "medium", "high")
        # At most 3 reasons, sorted by |impact| descending.
        reasons = result["top_reasons"]
        assert len(reasons) <= 3
        impacts = [abs(r["impact"]) for r in reasons]
        assert impacts == sorted(impacts, reverse=True)
        for r in reasons:
            assert set(r) >= {"feature", "label", "direction", "impact"}
            assert r["direction"] in ("increases", "decreases")
    # Determinism: same input -> identical output.
    assert predictor.predict(rows) == results
    # Empty input -> empty output.
    assert predictor.predict([]) == []
    # model_info must expose the identifying keys.
    info = predictor.model_info()
    assert "model_version" in info and "is_mock" in info
    assert info["model_version"] == predictor.version


def test_mock_predictor_passes_contract():
    check_predictor_contract(MockPredictor())


def test_real_predictor_passes_contract():
    """RealPredictor must pass the same contract using its own thresholds."""
    predictor = RealPredictor()
    # Use the real predictor's internal band function
    check_predictor_contract(predictor, band_func=predictor._band_for_score)


def test_real_predictor_regression_ordinary_row():
    """Ordinary synthetic row must score ~0.022 and be Low."""
    predictor = RealPredictor()
    row = {
        "TransactionAmt": 249.99,
        "ProductCD": "W",
        "card4": "visa",
        "card6": "credit",
        "P_emaildomain": "gmail.com",
        "hour": 14,
    }
    result = predictor.predict([row])[0]
    assert result["risk_band"] == "low"
    assert abs(result["score"] - 0.022) < 0.01  # tolerance 0.01


def test_real_predictor_regression_high_risk_row():
    """High-risk synthetic row must score ~0.71 and be High."""
    predictor = RealPredictor()
    row = {
        "TransactionAmt": 500,
        "ProductCD": "C",
        "card4": "discover",
        "card6": "charge card",
        "P_emaildomain": "protonmail.com",
        "DeviceType": "mobile",
        "hour": 9,
        "day_of_week": 3,
    }
    result = predictor.predict([row])[0]
    assert result["risk_band"] == "high"
    assert abs(result["score"] - 0.71) < 0.01  # tolerance 0.01


def test_batch_predict_matches_single_row_predictions():
    """Scoring many rows in one pass gives each row the same result as scoring it alone."""
    predictor = RealPredictor()
    rows = [
        {"TransactionAmt": 249.99, "ProductCD": "W", "card4": "visa",
         "card6": "credit", "P_emaildomain": "gmail.com", "hour": 14},
        {"TransactionAmt": 500, "ProductCD": "C", "card4": "discover",
         "card6": "charge card", "P_emaildomain": "protonmail.com",
         "DeviceType": "mobile", "hour": 9, "day_of_week": 3},
        {"TransactionAmt": 100, "ProductCD": "W", "card4": "visa",
         "card6": "credit"},
    ]
    batch = predictor.predict(rows)
    # The two reference rows keep their step-1 scores and bands.
    assert abs(batch[0]["score"] - 0.0226) < 0.001
    assert batch[0]["risk_band"] == "low"
    assert abs(batch[1]["score"] - 0.7116) < 0.001
    assert batch[1]["risk_band"] == "high"
    # Each batch result equals the same row scored on its own.
    for row, result in zip(rows, batch):
        assert result == predictor.predict([row])[0]


def test_real_predictor_single_field():
    """A form row with only one field supplied works (uses defaults for rest)."""
    predictor = RealPredictor()
    row = {"TransactionAmt": 1000}  # only amount supplied
    result = predictor.predict([row])[0]
    assert 0.0 <= result["score"] <= 1.0
    assert result["risk_band"] in ("low", "medium", "high")
    assert len(result["top_reasons"]) <= 3


def test_real_predictor_invalid_row_does_not_crash():
    """Invalid row values (e.g. negative amount) are handled gracefully."""
    predictor = RealPredictor()
    # Negative amount becomes NaN after coercion, should not crash
    row = {"TransactionAmt": -100, "ProductCD": "W", "card4": "visa",
           "card6": "debit"}
    result = predictor.predict([row])[0]
    assert 0.0 <= result["score"] <= 1.0
    assert result["risk_band"] in ("low", "medium", "high")


def test_mock_scores_differ_low_vs_high():
    predictor = MockPredictor()
    low = predictor.predict([{"TransactionAmt": 20, "ProductCD": "W",
                              "card4": "visa", "card6": "debit",
                              "P_emaildomain": "gmail.com", "DeviceType": "desktop",
                              "hour": 12}])[0]
    high = predictor.predict([{"TransactionAmt": 15000, "ProductCD": "H",
                               "card4": "visa", "card6": "credit",
                               "P_emaildomain": "rare-mail.example",
                               "DeviceType": "mobile", "hour": 2}])[0]
    assert low["score"] < high["score"]
    assert low["risk_band"] == "low"
    assert high["risk_band"] == "high"


def test_get_predictor_selection():
    assert isinstance(get_predictor("mock"), MockPredictor)
    assert isinstance(get_predictor("real"), RealPredictor)
    assert isinstance(get_predictor(), RealPredictor)  # default is now real
    with pytest.raises(ValueError):
        get_predictor("bogus")