# FraudShield API

Base URL: relative `/api` (same origin as the app). Interactive docs:
`/docs` (Swagger UI) and `/redoc`. Every response includes
`model_version` and `is_mock` (currently `true` — the app runs a
rule-based demo model; see the "Demo model" banner in the UI).

Scores are **risk scores from 0 to 1, not probabilities of fraud**.
Risk bands: Low < 0.35, Medium 0.35–< 0.70, High ≥ 0.70.

## `GET /api/health`

```json
// Response 200
{"status": "ok", "model_version": "mock-1.0.0", "is_mock": true, "predictor": "mock"}
```

## `GET /api/samples`

Six demo transactions (clearly labelled demo data, from
`backend/app/data/samples.json`).

```json
// Response 200 (abbreviated)
{
  "model_version": "mock-1.0.0", "is_mock": true, "count": 6,
  "samples": [
    {"id": 1, "label": "Everyday low-value desktop purchase",
     "TransactionAmt": 45.99, "ProductCD": "W", "card4": "visa",
     "card6": "debit", "P_emaildomain": "gmail.com",
     "R_emaildomain": "gmail.com", "DeviceType": "desktop",
     "hour": 14, "day_of_week": 2}
  ]
}
```

## `POST /api/predict`

Request — one transaction (JSON). Required: `TransactionAmt` (>0,
≤1,000,000), `ProductCD` (`W`/`C`/`H`/`R`/`S`), `card4`
(`visa`/`mastercard`/`american express`/`discover`), `card6`
(`debit`/`credit`). Optional: `P_emaildomain`, `R_emaildomain`,
`DeviceType` (`desktop`/`mobile`), `hour` (0–23), `day_of_week` (0–6).
Other fields are allowed as extras. Values are case-insensitive.

```json
// Request
{"TransactionAmt": 12000, "ProductCD": "H", "card4": "american express",
 "card6": "credit", "P_emaildomain": "rare-mail.example",
 "DeviceType": "mobile", "hour": 3, "day_of_week": 0}

// Response 200
{"model_version": "mock-1.0.0", "is_mock": true, "score": 0.91,
 "risk_band": "high",
 "top_reasons": [
   {"feature": "TransactionAmt", "label": "High transaction amount",
    "direction": "increases", "impact": 0.35},
   {"feature": "ProductCD", "label": "Product type H",
    "direction": "increases", "impact": 0.18},
   {"feature": "hour", "label": "Late-night transaction",
    "direction": "increases", "impact": 0.15}],
 "transaction": {"TransactionAmt": 12000.0, "ProductCD": "H",
   "card4": "american express", "card6": "credit",
   "P_emaildomain": "rare-mail.example", "DeviceType": "mobile",
   "hour": 3, "day_of_week": 0}}
```

Invalid input returns **422** with a consistent shape (no stack traces):

```json
// Response 422
{"errors": [{"field": "TransactionAmt", "message": "Input should be greater than 0"},
           {"field": "ProductCD", "message": "Field required"}]}
```

## `POST /api/predict/batch`

Multipart upload, field name `file`, CSV, max 5 MB / 1,000 rows.
The CSV must contain a `TransactionAmt` column (case-insensitive);
other IEEE-CIS columns are accepted as extras.

```json
// Response 200
{"model_version": "mock-1.0.0", "is_mock": true,
 "summary": {"total": 3, "low": 1, "medium": 0, "high": 1, "mean_score": 0.46},
 "results": [
   {"row_index": 0, "score": 0.01, "risk_band": "low",
    "top_reasons": [...], "transaction": {...}, "error": null},
   {"row_index": 2, "score": null, "risk_band": null,
    "top_reasons": [], "transaction": {...},
    "error": "TransactionAmt: Input should be greater than 0"}]}
```

Per-row errors do **not** fail the batch (score `null` + error string).
Whole-file failures — empty file, missing `TransactionAmt` column,
>1,000 rows, >5 MB, unparsable CSV — return **400**
`{"error": "...", "message": "..."}`.

## `GET /api/model/info`

Returns the contents of `backend/app/data/model_info.json` plus
`model_version` / `is_mock`. Includes: `model_type`
("LightGBM (mock)"), `training_period`, `validation`
(forward-chaining monthly folds), `metrics` (LightGBM mean ROC-AUC
0.9175, PR-AUC 0.6056, Recall@1% 0.2495; Decision Tree 0.8007/0.3789/
0.2153; `per_fold` for months 1–5 for both models), `top_features`,
`weighted_vs_unweighted` (unweighted = the real notebook baseline;
weighted = clearly labelled mock placeholder estimate, `is_mock: true`,
not measured — do not cite as a result), and `limitations`.
