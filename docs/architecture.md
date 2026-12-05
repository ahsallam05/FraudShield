# FraudShield architecture

## Overview

FraudShield is a single-service full-stack app: a React SPA served by
FastAPI, which also serves the JSON API. One Docker image, one port.

```mermaid
flowchart LR
    User[User / browser] -->|HTTP| SPA[React SPA<br/>served by FastAPI]
    SPA -->|fetch /api/*| API[FastAPI<br/>/api/health, /samples,<br/>/predict, /predict/batch,<br/>/model/info]
    API -->|Predictor protocol| Pred[Predictor]
    Pred -->|PREDICTOR=mock| Mock[MockPredictor<br/>deterministic rules]
    Pred -->|PREDICTOR=real| Real[RealPredictor<br/>stub — TODO]
    API --> Data[(Static JSON<br/>samples.json<br/>model_info.json)]
```

```mermaid
flowchart TD
    A[Transaction JSON / CSV row] --> B[Pydantic TransactionInput<br/>strict validation, normalisation]
    B --> C[Predictor.predict rows]
    C --> D[score 0-1 + risk band<br/>Low &lt;0.35, Medium &lt;0.70, High &gt;=0.70]
    D --> E[top 3 reasons<br/>label + direction + impact]
    E --> F[API response<br/>+ model_version + is_mock]
```

## The predictor seam (the key design rule)

Everything except the predictor implementations depends only on the
`Predictor` interface in `backend/app/predictor/base.py`:

```python
class Predictor(Protocol):
    version: str
    def predict(self, rows: list[dict]) -> list[PredictionResult]
    def model_info(self) -> dict

# PredictionResult = {
#   "score": float,                      # 0..1, a risk score — NOT a probability
#   "risk_band": "low" | "medium" | "high",
#   "top_reasons": [{"feature", "label",
#                    "direction": "increases" | "decreases",
#                    "impact": float}],  # max 3, sorted by |impact| desc
# }
```

- `MockPredictor` (`predictor/mock.py`) is deterministic and rule-based:
  amount, product type, email domain, hour and device type contribute
  fixed impacts; the result is clamped to [0.01, 0.99] and the band is
  derived from `config.band_for_score()`, so the band can never drift
  from the configured thresholds.
- `RealPredictor` (`predictor/real.py`) loads the exported
  `preprocessor.pkl` / `model.pkl` / `columns.json` / `defaults.json` /
  `thresholds.json` once at startup, merges each row over the defaults,
  runs `clean_and_create_features` → `Preprocessor.transform` →
  `predict_proba`, and derives the top reasons from LightGBM feature
  contributions (`pred_contrib`, no `shap` package).
- `get_predictor()` (`predictor/__init__.py`) selects the implementation
  from the `PREDICTOR` env var (`mock` | `real`, default `real`) and
  raises `ValueError` for anything else — a typo can never silently fall
  back to the mock.
- The API layer, the UI and the tests never import a concrete predictor
  class; they use the `Predictor` protocol only. The contract test
  (`backend/tests/test_predictor.py`, `check_predictor_contract`) is
  written against the protocol and is reused for `RealPredictor`.

## Backend

- `backend/app/main.py` — FastAPI app; 422 handler returns
  `{"errors": [{"field", "message"}]}`; global handler returns
  `{"error", "message"}` with no stack traces; CORS for localhost dev;
  serves `frontend/dist` at `/` with an SPA fallback that never shadows
  `/api` or `/docs` (returns JSON when no build exists).
- `backend/app/schemas.py` — Pydantic v2 `TransactionInput`:
  `TransactionAmt` (>0, ≤1,000,000, required), `ProductCD` (W/C/H/R/S),
  `card4` (visa/mastercard/american express/discover), `card6`
  (debit/credit), optional `P_emaildomain`, `R_emaildomain`,
  `DeviceType` (desktop/mobile), `hour` (0–23), `day_of_week` (0–6).
  Values are normalised case-insensitively; `extra="allow"` lets batch
  CSVs carry the other IEEE-CIS columns.
- `backend/app/routers/predict.py` — the five `/api` endpoints.
  Batch upload parses CSV with pandas (max 5 MB / 1,000 rows, field
  `file`); per-row validation failures return `score: null` plus an
  `error` string and do not fail the batch; whole-file failures
  (empty, missing `TransactionAmt`, too many rows/bytes) return 400
  with `{"error", "message"}`.
- `backend/app/config.py` — risk thresholds (env-overridable),
  `PREDICTOR`, `PORT`, batch limits, and the shared `band_for_score()`.
- `backend/app/data/` — `samples.json` (6 labelled demo transactions),
  `model_info.json` (real model info from the notebook: LightGBM mean
  ROC-AUC 0.9175, PR-AUC 0.6056, precision 0.6337, recall 0.5286,
  F1 0.5714 at the ~3.5% review budget; Decision Tree
  0.8007/0.3789/0.4606/0.3812/0.4135; per-fold months 1–5).

## Frontend

- React 18 + Vite 6 + React Router 6 + Tailwind 3 + Recharts 2.
- `src/lib/api.js` calls relative `/api` (Vite proxies `/api` to
  `localhost:8000` in dev). No hardcoded API URL.
- Shared `Layout` (nav + "Demo model" banner whenever the running
  predictor reports `is_mock: true`) and 10 pages: Home, Check a Transaction, Result,
  Batch Upload, Model Performance, How It Works, Market & Competitors,
  Limitations, API Docs, About.
- Model Performance and samples are fetched from the API, not hardcoded.
- Wording rule enforced throughout: "risk level" / "risk score", never
  "probability of fraud".

## Validation

The notebook used forward-chaining monthly folds (6 × 30-day blocks,
train on past months, test on the next) so no future information leaks
into training. The app's Model Performance page shows those per-fold
numbers. Precision and recall are measured at the ~3.5% review budget,
and the shipped LightGBM is the unweighted variant — class weighting
helped the Decision Tree but hurt LightGBM, so it was not used.

## Deployment

One multi-stage `Dockerfile`: Node 20 builds the React app; Python
3.12-slim runs uvicorn, serving the SPA + API on `$PORT` as a non-root
user, with a `HEALTHCHECK` on `/api/health`. `docker-compose.yml`
runs it locally on port 8000.
