# FraudShield architecture

FraudShield is a single-service full-stack app: a React SPA served by FastAPI, which also serves the JSON API. One Docker image, one port.

```mermaid
flowchart LR
    User[User / browser] -->|HTTP| SPA[React SPA<br/>served by FastAPI]
    SPA -->|fetch /api/*| API[FastAPI<br/>/api/health, /predict/batch, /predict/batch/json, /model/info]
    API -->|Predictor protocol| Real[RealPredictor<br/>trained LightGBM model]
    API --> Data[(Static JSON<br/>model_info.json)]
```

A batch upload flows through the app like this:

```mermaid
flowchart TD
    A[CSV row] --> B[Validate with TransactionInput<br/>bad rows get an error, not a crash]
    B --> C[Fill missing columns from defaults.json<br/>then clean_and_create_features]
    C --> D[Preprocessor.transform<br/>then LightGBM predict_proba]
    D --> E[Score 0-1 + risk band<br/>Low &lt;0.048, Medium &lt;0.161, High &gt;=0.161]
    E --> F[Top 3 reasons<br/>+ model_version + is_mock]
```

## The predictor seam

Everything except the predictor depends only on the `Predictor` interface in `backend/app/predictor/base.py`:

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

- `RealPredictor` (`predictor/real.py`) loads `preprocessor.joblib` / `model.joblib` / `columns.json` / `thresholds.json` / `defaults.json` once at startup, merges each supplied row over typical default values for missing columns, runs `clean_and_create_features` → `Preprocessor.transform` → `predict_proba`, and derives the top reasons from LightGBM feature contributions (`pred_contrib`, no `shap` package).
- `get_predictor()` (`predictor/__init__.py`) returns the trained-model predictor; it accepts only `PREDICTOR=real` (the default) and raises `ValueError` for anything else.
- The API layer, the UI and the tests never import a concrete predictor class; they use the `Predictor` protocol only. The contract test (`backend/tests/test_predictor.py`, `check_predictor_contract`) is written against the protocol.

## Backend

- `backend/app/main.py` — FastAPI app; 422 handler returns `{"errors": [{"field", "message"}]}`; global handler returns `{"error", "message"}` with no stack traces; CORS for localhost dev; serves `frontend/dist` at `/` with an SPA fallback that never shadows `/api` or `/docs`.
- `backend/app/schemas.py` — Pydantic v2 `TransactionInput`: `TransactionAmt` (>0, ≤1,000,000, required), `ProductCD` (W/C/H/R/S), `card4` (visa/mastercard/american express/discover), `card6` (debit/credit/charge card), optional `P_emaildomain`, `R_emaildomain`, `DeviceType` (desktop/mobile), `hour` (0–23), `day_of_week` (0–6). Values are normalised case-insensitively; `extra="allow"` lets batch CSVs carry the other IEEE-CIS columns.
- `backend/app/routers/predict.py` — the four `/api` endpoints. CSV batch upload parses CSV with pandas (max 5 MB / 1,000 rows, field `file`); JSON batch scoring (`/api/predict/batch/json`) accepts `{"records": [...]}` up to 1,000 rows for re-scoring saved batches. Per-row validation failures return `score: null` plus an `error` string and do not fail the batch; whole-request failures return 400 with `{"error", "message"}`.
- `backend/app/config.py` — risk thresholds (env-overridable), `PREDICTOR`, `PORT`, batch limits, and the shared `band_for_score()`.

## Frontend

- React 18 + Vite 6 + React Router 6 + Tailwind 3 + Recharts 2.
- `src/lib/api.js` calls relative `/api` (Vite proxies `/api` to `localhost:8000` in dev). No hardcoded API URL.
- Shared `Layout` (nav + footer) and 10 pages: Home, Batch Upload, Results, Model Performance, How It Works, Market, Limitations, API Docs, About, Transaction Detail.
- Results are stored in the browser (IndexedDB, last 10 batches), not on the server. Users can mark a row fraud or legitimate; marks are saved with the row and included in the CSV and JSON exports.
- Model Performance is fetched from the API, not hardcoded.
- Wording rule: "risk level" / "risk score", never "probability of fraud".

## Validation

The notebook used forward-chaining monthly folds (train on past months, test on the next) so no future information leaks into training. Precision and recall are measured at the ~3.5% review budget, and the shipped LightGBM is the unweighted variant — class weighting helped the Decision Tree but hurt LightGBM, so it was not used.

## Deployment

One multi-stage `Dockerfile`: Node 20 builds the React app; Python 3.12-slim runs uvicorn, serving the SPA + API on `$PORT` as a non-root user, with a `HEALTHCHECK` on `/api/health`. `docker-compose.yml` runs it locally on port 8000.
