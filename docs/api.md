# FraudShield API

Base URL: relative `/api` (same origin as the app). Every response includes `model_version` and `is_mock` (always `false`).

Scores are **risk scores from 0 to 1, not probabilities of fraud**. Risk bands (from `backend/model/thresholds.json`): Low < 0.048, Medium 0.048–< 0.161, High ≥ 0.161.

## `GET /api/health`

```json
// Response 200
{"status": "ok", "model_version": "real-1.0.0", "is_mock": false, "predictor": "real"}
```

## `POST /api/predict/batch`

Multipart upload, field name `file`, CSV, max 5 MB / 1,000 rows. The CSV must contain a `TransactionAmt` column (case-insensitive); other IEEE-CIS columns are accepted as extras. Missing columns are filled with typical values from `backend/model/defaults.json`.

```json
// Response 200
{"model_version": "real-1.0.0", "is_mock": false,
 "summary": {"total": 3, "low": 1, "medium": 0, "high": 1, "mean_score": 0.367},
 "results": [
   {"row_index": 0, "score": 0.0226, "risk_band": "low",
    "top_reasons": [...], "transaction": {...}, "error": null},
   {"row_index": 1, "score": null, "risk_band": null,
    "top_reasons": [], "transaction": {...},
    "error": "TransactionAmt: Input should be greater than 0"},
   {"row_index": 2, "score": 0.7116, "risk_band": "high",
    "top_reasons": [...], "transaction": {...}, "error": null}]}
```

Per-row errors do **not** fail the batch (score `null` + error string). Whole-file failures — empty file, missing `TransactionAmt` column, >1,000 rows, >5 MB, unparsable CSV — return **400** `{"error": "...", "message": "..."}`.

## `POST /api/predict/batch/json`

JSON request body `{"records": [...]}` (up to 1,000 transaction objects). Used by the Results page **Re-score batch** action. Returns the same response schema and per-row error handling as `POST /api/predict/batch`. Empty `records` (`empty_records`) or >1,000 records (`too_many_rows`) return **400** `{"error": "...", "message": "..."}`.

## `GET /api/model/info`

Returns the contents of `backend/model/model_info.json` plus `model_version` / `is_mock`. Includes: `model_type` ("LightGBM (unweighted, real)"), `training_period`, `validation` (forward-chaining monthly folds), `metrics` (LightGBM mean ROC-AUC 0.9175, PR-AUC 0.6056, precision 0.6337, recall 0.5286, F1 0.5714 at the ~3.5% review budget; Decision Tree 0.8007 / 0.3789 / 0.4606 / 0.3812 / 0.4135; `per_fold` ROC-AUC / PR-AUC for months 1–5), `variant_metrics` (unweighted vs weighted, mean and standard deviation), `weighted_vs_unweighted` (weighting helped the Decision Tree but hurt LightGBM), `top_features`, and `limitations`.
