# FraudShield API

Base URL: relative `/api` (same origin as the app). Interactive docs:
`/docs` (Swagger UI) and `/redoc`. Every response includes
`model_version` and `is_mock` (`false` for the exported LightGBM model,
which is the default; `true` only when the app runs the rule-based demo
model with `PREDICTOR=mock`, which also shows the "Demo model" banner in
the UI).

Scores are **risk scores from 0 to 1, not probabilities of fraud**.
Risk bands: Low < 0.35, Medium 0.35–< 0.70, High ≥ 0.70.

## `GET /api/health`

```json
// Response 200
{"status": "ok", "model_version": "real-1.0.0", "is_mock": false, "predictor": "real"}
```

## `GET /api/samples`

Six demo transactions (clearly labelled demo data, from
`backend/app/data/samples.json`).

```json
// Response 200 (abbreviated)
{
  "model_version": "real-1.0.0", "is_mock": false, "count": 2,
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
{"TransactionAmt": 500, "ProductCD": "C", "card4": "discover",
 "card6": "charge card", "P_emaildomain": "protonmail.com",
 "DeviceType": "mobile", "hour": 9, "day_of_week": 3}

// Response 200 (real response from the exported model)
{"model_version": "real-1.0.0", "is_mock": false, "score": 0.7116,
 "risk_band": "high",
 "top_reasons": [
   {"feature": "P_emaildomain", "label": "Purchaser email domain",
    "direction": "increases", "impact": 1.0085},
   {"feature": "TransactionAmt", "label": "Transaction amount",
    "direction": "increases", "impact": 0.8434},
   {"feature": "card6", "label": "Card type",
    "direction": "increases", "impact": 0.5482}],
 "transaction": {"TransactionAmt": 500.0, "ProductCD": "C",
   "card4": "discover", "card6": "charge card",
   "P_emaildomain": "protonmail.com", "DeviceType": "mobile",
   "hour": 9, "day_of_week": 3}}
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
{"model_version": "real-1.0.0", "is_mock": false,
 "summary": {"total": 3, "low": 1, "medium": 0, "high": 1, "mean_score": 0.359},
 "results": [
   {"row_index": 0, "score": 0.0062, "risk_band": "low",
    "top_reasons": [...], "transaction": {...}, "error": null},
   {"row_index": 1, "score": null, "risk_band": null,
    "top_reasons": [], "transaction": {...},
    "error": "TransactionAmt: Input should be greater than 0"},
   {"row_index": 2, "score": 0.7116, "risk_band": "high",
    "top_reasons": [...], "transaction": {...}, "error": null}]}
```

Per-row errors do **not** fail the batch (score `null` + error string).
Whole-file failures — empty file, missing `TransactionAmt` column,
>1,000 rows, >5 MB, unparsable CSV — return **400**
`{"error": "...", "message": "..."}`.

## `GET /api/model/info`

Returns the contents of `backend/app/data/model_info.json` plus
`model_version` / `is_mock`. Includes: `model_type`
("LightGBM (unweighted, real)"), `training_period`, `validation`
(forward-chaining monthly folds), `metrics` (LightGBM mean ROC-AUC
0.9175, PR-AUC 0.6056, precision 0.6337, recall 0.5286, F1 0.5714,
measured at the ~3.5% review budget; Decision Tree
0.8007/0.3789/0.4606/0.3812/0.4135; `per_fold` ROC-AUC/PR-AUC for
months 1–5 for both models), `variant_metrics` (unweighted/weighted
variants with mean and standard deviation), `weighted_vs_unweighted`
(real means — weighting helped the Decision Tree but hurt LightGBM),
`top_features`, and `limitations`.
