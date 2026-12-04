"""API tests: health, samples, single predict, model info, root, validation shape."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, raise_server_exceptions=False)

SAMPLE = {
    "TransactionAmt": 45.99,
    "ProductCD": "W",
    "card4": "visa",
    "card6": "debit",
    "P_emaildomain": "gmail.com",
    "DeviceType": "desktop",
    "hour": 14,
    "day_of_week": 2,
}


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body == {
        "status": "ok",
        "model_version": "mock-1.0.0",
        "is_mock": True,
        "predictor": "mock",
    }


def test_samples():
    r = client.get("/api/samples")
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "mock-1.0.0"
    assert body["is_mock"] is True
    assert body["count"] == 6
    assert len(body["samples"]) == 6
    assert all("id" in s and "label" in s and "TransactionAmt" in s for s in body["samples"])
    # Samples file on disk agrees with the endpoint.
    on_disk = json.loads(
        (Path(__file__).resolve().parent.parent / "app" / "data" / "samples.json").read_text()
    )
    assert body["samples"] == on_disk


def test_predict_low_risk_sample():
    r = client.post("/api/predict", json=SAMPLE)
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "mock-1.0.0"
    assert body["is_mock"] is True
    assert 0 <= body["score"] <= 1
    assert body["risk_band"] == "low"
    assert body["transaction"]["ProductCD"] == "W"
    assert body["transaction"]["card4"] == "visa"
    assert len(body["top_reasons"]) <= 3


def test_predict_high_risk_sample():
    r = client.post(
        "/api/predict",
        json={
            "TransactionAmt": 12000,
            "ProductCD": "H",
            "card4": "american express",
            "card6": "credit",
            "P_emaildomain": "rare-mail.example",
            "DeviceType": "mobile",
            "hour": 3,
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["risk_band"] == "high"
    assert body["score"] >= 0.70


def test_predict_normalises_case():
    r = client.post("/api/predict", json={**SAMPLE, "ProductCD": "w", "card4": "VISA"})
    assert r.status_code == 200
    assert r.json()["transaction"]["ProductCD"] == "W"
    assert r.json()["transaction"]["card4"] == "visa"


def test_predict_validation_error_shape():
    r = client.post("/api/predict", json={"TransactionAmt": -1, "ProductCD": "X"})
    assert r.status_code == 422
    body = r.json()
    assert "errors" in body
    assert isinstance(body["errors"], list) and body["errors"]
    assert all("field" in e and "message" in e for e in body["errors"])


def test_predict_missing_fields_422():
    r = client.post("/api/predict", json={"TransactionAmt": 10})
    assert r.status_code == 422


def test_model_info_notebook_numbers():
    r = client.get("/api/model/info")
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "mock-1.0.0"
    assert body["is_mock"] is True
    assert body["model_type"] == "LightGBM (mock)"
    m = body["metrics"]
    assert m["lightgbm"]["mean_roc_auc"] == 0.9175
    assert m["lightgbm"]["mean_pr_auc"] == 0.6056
    assert m["lightgbm"]["mean_recall_at_1pct"] == 0.2495
    assert m["decision_tree"]["mean_roc_auc"] == 0.8007
    assert m["decision_tree"]["mean_pr_auc"] == 0.3789
    assert m["decision_tree"]["mean_recall_at_1pct"] == 0.2153
    assert [f["roc_auc"] for f in m["lightgbm"]["per_fold"]] == [
        0.9091, 0.9170, 0.9127, 0.9257, 0.9228,
    ]
    assert [f["pr_auc"] for f in m["lightgbm"]["per_fold"]] == [
        0.6012, 0.6470, 0.5875, 0.6064, 0.5800,
    ]
    # Weighted numbers must be flagged as mock, never presented as fact.
    assert body["weighted_vs_unweighted"]["weighted"]["is_mock"] is True
    assert body["weighted_vs_unweighted"]["unweighted"]["is_mock"] is False


def test_model_info_is_mock_follows_selected_predictor(monkeypatch):
    """The static model_info.json must not override the live is_mock flag."""
    from app.predictor.real import RealPredictor
    from app.routers import predict as predict_router

    monkeypatch.setattr(predict_router, "predictor", RealPredictor())
    r = client.get("/api/model/info")
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False


def test_root_json_when_no_frontend_build():
    dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist" / "index.html"
    if dist.is_file():
        pytest.skip("frontend dist exists; SPA root is served instead")
    r = client.get("/")
    assert r.status_code == 200
    assert "FraudShield API" in r.json()["message"]


def test_docs_available_and_api_not_shadowed():
    assert client.get("/docs").status_code == 200
    assert client.get("/api/health").status_code == 200


def test_spa_fallback_serves_api_docs_page_but_not_api(monkeypatch, tmp_path):
    """'/api-docs' is a frontend page, not an /api path."""
    dist = tmp_path / "dist"
    dist.mkdir()
    index = dist / "index.html"
    index.write_text("<html><body>FraudShield SPA</body></html>", encoding="utf-8")

    from app import main

    monkeypatch.setattr(main, "_DIST_DIR", dist)
    monkeypatch.setattr(main, "_INDEX", index)

    for path in ("/api-docs", "/performance"):
        r = client.get(path)
        assert r.status_code == 200
        assert "FraudShield SPA" in r.text

    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")
