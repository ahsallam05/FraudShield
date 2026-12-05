"""Batch CSV tests: happy path, per-row errors, and rejection cases."""

import io

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, raise_server_exceptions=False)

HEADER = "TransactionAmt,ProductCD,card4,card6,P_emaildomain,DeviceType,hour,day_of_week\n"
GOOD_ROW = "45.99,W,visa,debit,gmail.com,desktop,14,2\n"  # ordinary -> low
HIGH_ROW = "500,C,discover,charge card,protonmail.com,mobile,9,3\n"  # -> high
BAD_ROW = "-5,X,amex,prepaid,gmail.com,desktop,14,2\n"  # invalid amount/product/card


def _post(csv_text: str, filename: str = "test.csv"):
    return client.post(
        "/api/predict/batch",
        files={"file": (filename, io.BytesIO(csv_text.encode()), "text/csv")},
    )


def test_batch_mixed_valid_and_invalid():
    r = _post(HEADER + GOOD_ROW + BAD_ROW + HIGH_ROW)
    assert r.status_code == 200
    body = r.json()
    assert body["model_version"] == "real-1.0.0"
    assert body["is_mock"] is False
    assert body["summary"]["total"] == 3
    assert body["summary"]["low"] == 1
    assert body["summary"]["high"] == 1
    assert 0 < body["summary"]["mean_score"] < 1
    results = body["results"]
    assert [x["row_index"] for x in results] == [0, 1, 2]
    # Valid rows have scores; the invalid row does not fail the batch.
    assert results[0]["score"] is not None and results[0]["error"] is None
    assert results[0]["risk_band"] == "low"
    assert results[1]["score"] is None and results[1]["risk_band"] is None
    assert results[1]["error"], "invalid row must carry an error string"
    assert results[2]["risk_band"] == "high"
    assert abs(results[2]["score"] - 0.71) < 0.01


def test_batch_case_insensitive_columns():
    csv_text = (
        "transactionamt,productcd,CARD4,card6,p_emaildomain,devicetype,HOUR,DAY_OF_WEEK\n"
        + GOOD_ROW
    )
    r = _post(csv_text)
    assert r.status_code == 200
    assert r.json()["results"][0]["score"] is not None


def test_batch_missing_most_columns_uses_defaults():
    """A CSV with only the required columns still scores (others default)."""
    csv_text = "TransactionAmt,ProductCD,card4,card6\n100,W,visa,credit\n"
    r = _post(csv_text)
    assert r.status_code == 200
    body = r.json()
    assert body["summary"]["total"] == 1
    assert body["summary"]["low"] == 1
    assert body["results"][0]["error"] is None
    assert body["results"][0]["risk_band"] == "low"


def test_batch_unknown_columns_ignored():
    csv_text = "TransactionAmt,ProductCD,card4,card6,not_a_real_column\n100,W,visa,credit,x\n"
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
    r = _post(HEADER + GOOD_ROW * 1001)
    assert r.status_code == 400
    assert r.json()["error"] == "too_many_rows"


def test_batch_exactly_1000_rows_ok():
    r = _post(HEADER + GOOD_ROW * 1000)
    assert r.status_code == 200
    assert r.json()["summary"]["total"] == 1000


def test_batch_all_rows_invalid_still_200_with_mean_zero():
    r = _post(HEADER + BAD_ROW)
    assert r.status_code == 200
    body = r.json()
    assert body["summary"]["total"] == 1
    assert body["summary"]["mean_score"] == 0.0
    assert body["results"][0]["error"] is not None


def test_batch_scores_match_single_predict():
    """Rows scored in one batch pass match the same row scored through /api/predict."""
    csv_text = HEADER + GOOD_ROW + BAD_ROW + HIGH_ROW
    results = _post(csv_text).json()["results"]
    for result, row in zip(results, [GOOD_ROW, BAD_ROW, HIGH_ROW]):
        if row is BAD_ROW:
            continue
        fields = dict(zip(HEADER.strip().split(","), row.strip().split(",")))
        payload = {
            key: (float(val) if key == "TransactionAmt" else int(val) if key in ("hour", "day_of_week") else val)
            for key, val in fields.items()
        }
        single = client.post("/api/predict", json=payload).json()
        assert result["score"] == single["score"]
        assert result["risk_band"] == single["risk_band"]
        assert result["top_reasons"] == single["top_reasons"]
