"""Batch CSV tests: happy path, per-row errors, and rejection cases."""

import io

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, raise_server_exceptions=False)

HEADER = "TransactionAmt,ProductCD,card4,card6,P_emaildomain,DeviceType,hour\n"
GOOD_ROW = "45.99,W,visa,debit,gmail.com,desktop,14\n"
HIGH_ROW = "12000,H,american express,credit,rare-mail.example,mobile,3\n"
BAD_ROW = "-5,X,amex,prepaid,gmail.com,desktop,14\n"  # invalid amount/product/card


def _post(csv_text: str, filename: str = "test.csv"):
    return client.post(
        "/api/predict/batch",
        files={"file": (filename, io.BytesIO(csv_text.encode()), "text/csv")},
    )


def test_batch_mixed_valid_and_invalid():
    r = _post(HEADER + GOOD_ROW + BAD_ROW + HIGH_ROW)
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "mock-1.0.0"
    assert body["summary"]["total"] == 3
    assert body["summary"]["low"] == 1
    assert body["summary"]["high"] == 1
    assert 0 < body["summary"]["mean_score"] < 1
    results = body["results"]
    assert [x["row_index"] for x in results] == [0, 1, 2]
    # Valid rows have scores; the invalid row does not fail the batch.
    assert results[0]["score"] is not None and results[0]["error"] is None
    assert results[1]["score"] is None and results[1]["risk_band"] is None
    assert results[1]["error"], "invalid row must carry an error string"
    assert results[2]["risk_band"] == "high"


def test_batch_case_insensitive_columns():
    csv_text = (
        "transactionamt,productcd,CARD4,card6,p_emaildomain,devicetype,HOUR\n"
        + GOOD_ROW
    )
    r = _post(csv_text)
    assert r.status_code == 200
    assert r.json()["results"][0]["score"] is not None


def test_batch_empty_file():
    r = _post("")
    assert r.status_code == 400
    assert r.json()["error"] == "empty_file"


def test_batch_missing_transactionamt_column():
    r = _post("ProductCD,card4,card6\nW,visa,debit\n")
    assert r.status_code == 400
    assert r.json()["error"] == "missing_column"


def test_batch_too_many_rows():
    csv_text = HEADER + GOOD_ROW * 5001
    r = _post(csv_text)
    assert r.status_code == 400
    assert r.json()["error"] == "too_many_rows"


def test_batch_exactly_5000_rows_ok():
    csv_text = HEADER + GOOD_ROW * 5000
    r = _post(csv_text)
    assert r.status_code == 200
    assert r.json()["summary"]["total"] == 5000


def test_batch_all_rows_invalid_still_200_with_mean_zero():
    r = _post(HEADER + BAD_ROW)
    assert r.status_code == 200
    body = r.json()
    assert body["summary"]["total"] == 1
    assert body["summary"]["mean_score"] == 0.0
    assert body["results"][0]["error"] is not None
