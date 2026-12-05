"""API tests: health, samples, single predict, model info, root, validation shape."""

from fastapi.testclient import TestClient

from app.main import app

# Use the real predictor (default is real)
client = TestClient(app, raise_server_exceptions=False)

# Ordinary synthetic sample matching samples.json id 1
ORDINARY_SAMPLE = {
    "TransactionAmt": 249.99,
    "ProductCD": "W",
    "card4": "visa",
    "card6": "credit",
    "P_emaildomain": "gmail.com",
    "hour": 14,
}

# High-risk synthetic sample matching samples.json id 2
HIGH_RISK_SAMPLE = {
    "TransactionAmt": 500.0,
    "ProductCD": "C",
    "card4": "discover",
    "card6": "charge card",
    "P_emaildomain": "protonmail.com",
    "DeviceType": "mobile",
    "hour": 9,
    "day_of_week": 3,
}


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["predictor"] == "real"


def test_samples():
    r = client.get("/api/samples")
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["count"] == 2
    ids = {s["id"] for s in body["samples"]}
    assert ids == {1, 2}
    # Samples are labelled as synthetic, not Kaggle rows.
    for sample in body["samples"]:
        assert "SYNTHETIC" in sample["label"]
    # Ordinary row ~0.022, scored by the real model.
    s1 = next(s for s in body["samples"] if s["id"] == 1)
    assert s1["risk_band"] == "low"
    assert abs(s1["score"] - 0.022) < 0.01
    # High-risk row ~0.71.
    s2 = next(s for s in body["samples"] if s["id"] == 2)
    assert s2["risk_band"] == "high"
    assert abs(s2["score"] - 0.71) < 0.01


def test_predict_ordinary():
    r = client.post("/api/predict", json=ORDINARY_SAMPLE)
    assert r.status_code == 200
    body = r.json()
    assert body["risk_band"] == "low"
    assert abs(body["score"] - 0.022) < 0.01
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert len(body["top_reasons"]) <= 3


def test_predict_high_risk():
    r = client.post("/api/predict", json=HIGH_RISK_SAMPLE)
    assert r.status_code == 200
    body = r.json()
    assert body["risk_band"] == "high"
    assert abs(body["score"] - 0.71) < 0.01
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert len(body["top_reasons"]) <= 3


def test_predict_validation_shape():
    """Missing required fields -> 422 with field-level errors."""
    r = client.post("/api/predict", json={})
    assert r.status_code == 422
    body = r.json()
    assert "errors" in body
    fields = {err["field"] for err in body["errors"]}
    assert {"TransactionAmt", "ProductCD", "card4", "card6"} <= fields


def test_predict_accepts_extra_raw_columns():
    """Full IEEE-CIS columns may be posted without stripping fields first."""
    r = client.post(
        "/api/predict",
        json={
            **ORDINARY_SAMPLE,
            "card1": 12345,
            "id_31": "chrome 70",
            "DeviceInfo": "Windows",
        },
    )
    assert r.status_code == 200
    assert 0.0 <= r.json()["score"] <= 1.0


def test_model_info():
    r = client.get("/api/model/info")
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["model_type"] == "LightGBM (unweighted, real)"
    lgbm = body["metrics"]["lightgbm"]
    assert lgbm["mean_roc_auc"] == 0.9175
    assert lgbm["mean_pr_auc"] == 0.6056
    assert lgbm["mean_precision"] == 0.6337
    assert lgbm["mean_recall"] == 0.5286
    assert lgbm["mean_f1"] == 0.5714
    assert "weighted_vs_unweighted" in body
    # Recall@1% is legacy and must not appear anywhere in the payload.
    assert "legacy_" not in r.text
    assert "Recall@1" not in r.text


def test_root_and_spa_routes():
    r = client.get("/")
    assert r.status_code == 200
    assert "FraudShield" in r.text

    for path in ("/api-docs", "/performance"):
        r = client.get(path)
        assert r.status_code == 200
        assert "FraudShield" in r.text

    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")


def test_batch_predict():
    """Batch predict: valid rows score, an invalid row is reported, not fatal."""
    csv_content = """TransactionAmt,ProductCD,card4,card6,P_emaildomain,DeviceType,hour,day_of_week
249.99,W,visa,credit,gmail.com,,14,
500,C,discover,charge card,protonmail.com,mobile,9,3
invalid,W,visa,credit,gmail.com,desktop,14,2
"""
    files = {"file": ("test.csv", csv_content, "text/csv")}
    r = client.post("/api/predict/batch", files=files)
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["summary"]["total"] == 3
    assert body["summary"]["low"] == 1
    assert body["summary"]["high"] == 1
    assert body["summary"]["mean_score"] > 0
    results = body["results"]
    assert [x["row_index"] for x in results] == [0, 1, 2]
    assert results[0]["risk_band"] == "low"
    assert results[1]["risk_band"] == "high"
    assert results[2]["score"] is None
    assert "TransactionAmt" in results[2]["error"]
