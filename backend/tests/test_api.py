"""API tests: health, batch predict, model info, root."""

from fastapi.testclient import TestClient

from app.main import app

# Use the real predictor (default is real)
client = TestClient(app, raise_server_exceptions=False)


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["predictor"] == "real"


def test_removed_endpoints_are_gone():
    """GET /api/samples and POST /api/predict were removed with the form."""
    assert client.get("/api/samples").status_code == 404
    # POST /api/predict returns 405 (the /predict/batch route exists under the same path prefix), not 404 - either means the single-predict endpoint is gone.
    assert client.post("/api/predict", json={}).status_code in (404, 405)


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


def test_batch_predict_json():
    """JSON batch predict: valid records score, invalid record gets per-row error."""
    payload = {
        "records": [
            {"TransactionAmt": 249.99, "ProductCD": "W", "card4": "visa", "card6": "credit"},
            {"TransactionAmt": 500, "ProductCD": "C", "card4": "discover", "card6": "charge card", "P_emaildomain": "protonmail.com", "DeviceType": "mobile", "hour": 9, "day_of_week": 3},
            {"TransactionAmt": -5, "ProductCD": "W", "card4": "visa", "card6": "credit"},
        ]
    }
    r = client.post("/api/predict/batch/json", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["summary"]["total"] == 3
    assert body["summary"]["low"] == 1
    assert body["summary"]["high"] == 1
    assert body["results"][2]["score"] is None
    assert body["results"][2]["error"]

    empty_r = client.post("/api/predict/batch/json", json={"records": []})
    assert empty_r.status_code == 400
    assert empty_r.json()["error"] == "empty_records"
