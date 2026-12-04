"""Predictor contract tests.

``check_predictor_contract`` is the reusable contract ANY Predictor must
pass (mock now, the trained model later). It is run here against
MockPredictor; RealPredictor is only checked to raise NotImplementedError.
"""

import pytest

from app.config import band_for_score
from app.predictor import get_predictor
from app.predictor.mock import MockPredictor
from app.predictor.real import RealPredictor


def check_predictor_contract(predictor):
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
        # Band must follow the configured thresholds exactly.
        assert result["risk_band"] == band_for_score(result["score"])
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
    assert isinstance(get_predictor(), MockPredictor)  # default
    with pytest.raises(ValueError):
        get_predictor("bogus")


def test_real_predictor_stub_raises():
    predictor = RealPredictor()
    with pytest.raises(NotImplementedError):
        predictor.predict([{"TransactionAmt": 10}])
