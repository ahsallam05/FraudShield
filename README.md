# FraudShield

Fraud-detection web app for a university ML course project, built on the
IEEE-CIS fraud dataset (590,540 transactions, 435 columns, 3.5% fraud).

**Current status: demo with a mock model.** The ML model is being finished
by a teammate, so the app runs against a deterministic, rule-based
`MockPredictor` behind a clean `Predictor` interface. Switching to the real
model later is a single integration step — see "Integration phase" below
and `docs/architecture.md`. The UI shows a visible **"Demo model"** banner
whenever the mock is active (`is_mock: true`).

Scores are **risk scores on a 0–1 scale, not probabilities of fraud**.
Risk bands: Low < 0.35, Medium 0.35–< 0.70, High ≥ 0.70 (configurable, see
`backend/app/config.py`).

## What it does

- **Check a Transaction** — enter amount, product, card, email domain,
  device, hour/day and get a risk level with plain-language reasons.
- **Batch Upload** — score a CSV (max 5 MB / 5,000 rows), filter/sort the
  results and download them as CSV.
- **Model Performance** — the teammate's notebook results: LightGBM
  ROC-AUC 0.918, PR-AUC 0.606, Recall@1% 0.250 vs Decision Tree
  0.801 / 0.379 / 0.215, per-fold charts and feature importances.
- **How It Works, Limitations, Market, API Docs, About** — 10 pages total.

## Screenshots

Captured from the running app at 1280 px wide (all pages are also checked at
375/768/1280 in `docs/screenshots/audit/`):

| Home | Check a Transaction |
|---|---|
| ![Home page](docs/screenshots/home.png) | ![Check a Transaction](docs/screenshots/check.png) |

| Result | Batch Upload |
|---|---|
| ![Result page](docs/screenshots/result.png) | ![Batch Upload](docs/screenshots/batch.png) |

![Model Performance](docs/screenshots/performance.png)

## Local run — without Docker

Prerequisites: [uv](https://docs.astral.sh/uv/) (it installs and manages
Python 3.12 for you), Node 20+.

```bash
# Backend (from the repo root) — uv downloads Python 3.12 and the locked deps
uv sync --project backend --python 3.12
uv run --project backend pytest backend/tests -q
PORT=8000 uv run --project backend uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000

# Frontend (separate terminal, dev mode with /api proxy to :8000)
cd frontend && npm ci && npm run dev   # http://localhost:5173
```

On Windows PowerShell, set `$env:PORT = "8000"` before the `uv run`
command instead of prefixing it. Dependencies live in
`backend/pyproject.toml`; `backend/uv.lock` pins the full resolved set.
Add a package with `uv add --project backend <package>` and refresh the
environment with `uv sync --project backend`.

For a production-style local run, build the frontend first
(`cd frontend && npm run build`) — FastAPI then serves the built SPA and
the API on the same port (http://localhost:8000).

## Local run — with Docker

```bash
docker compose up --build
# App at http://localhost:8000  (API docs at /docs, health at /api/health)
docker compose down
```

The Dockerfile is multi-stage (Node build → uv + Python 3.12-slim runtime),
runs as a non-root user, honours `PORT`, and health-checks `/api/health`.
The image was built and run locally (951 MB, healthy) and serves the SPA,
deep links and API from a single port. The runtime includes `libgomp1` for
LightGBM, and `.dockerignore` keeps `node_modules`, datasets and raw CSVs
out of the build context (~314 kB) while retaining `backend/model/` artifacts
for the real predictor.

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PREDICTOR` | `mock` | `mock` (rule-based demo) or `real` (trained model — integration phase only; currently raises `NotImplementedError`) |
| `PORT` | `8000` | Port FastAPI listens on |
| `RISK_LOW_THRESHOLD` | `0.35` | Below this = Low |
| `RISK_MEDIUM_THRESHOLD` | `0.70` | At/above this = High |

## Tests

```bash
uv run --project backend pytest backend/tests -q
# 51 passed, 1 skipped (verified 2026-12-04; the skip checks the
# "no frontend build" JSON root and is skipped once frontend/dist exists)
cd frontend && npm run build   # production build, must pass
```

Tests cover schema validation, every endpoint, batch CSV edge cases
(empty / bad columns / >5,000 rows / invalid rows), and a reusable
predictor-contract test (`backend/tests/test_predictor.py`,
`check_predictor_contract`) that any `Predictor` implementation must pass —
reuse it for `RealPredictor` in the integration phase.

## API

All endpoints under `/api`; interactive docs at `/docs`. Full contract in
[`docs/api.md`](docs/api.md).

- `GET /api/health`
- `GET /api/samples` — 6 demo transactions
- `POST /api/predict` — one transaction
- `POST /api/predict/batch` — CSV upload (field `file`)
- `GET /api/model/info` — model metrics, per-fold results, limitations

Every response carries `model_version` and `is_mock`.

## Project structure

```
backend/
  app/
    main.py            # FastAPI app, error handlers, SPA serving
    config.py          # risk thresholds, PREDICTOR, limits
    schemas.py         # Pydantic v2 TransactionInput
    predictor/
      base.py          # Predictor Protocol + PredictionResult (the seam)
      mock.py          # deterministic rule-based MockPredictor
      real.py          # RealPredictor stub (NotImplementedError)
      __init__.py      # get_predictor() via PREDICTOR env var
    routers/predict.py # /api endpoints
    data/
      samples.json     # 6 demo samples
      model_info.json  # mock model info + real notebook metrics
  tests/               # pytest: schemas, API, batch, predictor contract
  pyproject.toml       # dependencies (uv)
  uv.lock              # locked dependency resolution
  .python-version      # Python 3.12
frontend/
  src/
    pages/             # 10 pages (Home … About)
    components/        # Layout, Nav, RiskBadge, ReasonList, …
    api/ lib/          # API client (relative /api, Vite proxy in dev)
  vite.config.js       # /api -> localhost:8000 in dev
docs/
  architecture.md  user-guide.md  api.md  screenshots/
Dockerfile  docker-compose.yml  .dockerignore
```

## Deployment

The app is a single Docker image (FastAPI serves the SPA + API on one
port), so it deploys anywhere that runs a Docker image:

- **Render** — New → Web Service → "Deploy an existing image" / or connect
  the repo and pick Docker; `PORT` is set automatically, keep
  `PREDICTOR=mock`.
- **Railway** — New Project → Deploy from GitHub repo; Railway detects the
  Dockerfile; add `PREDICTOR=mock`.
- **Hugging Face Spaces** — New Space → SDK "Docker", push the repo. Spaces
  route traffic to port **7860** by default: either set the Space variable
  `PORT=7860` or add `app_port: 7860` to the Space README metadata. The
  Dockerfile honours `PORT`, so no rebuild is needed.

Free tiers sleep / cold-start: the first request after idle can take
30–60+ s while the container wakes and the model loads (with the real
model this will be longer). The health endpoint (`/api/health`) is the
wake-up check; the frontend shows a loading state while waiting.

## Integration phase (after the teammate delivers the model)

Teammate provides `backend/model/` (`preprocessor.pkl`, `model.pkl`,
`columns.json`, `model_info.json`, SHAP background sample) and
`features.py` (`Preprocessor`, `clean_and_create_features`), plus pinned
requirements.

1. Implement `RealPredictor` in `backend/app/predictor/real.py`: load
   artifacts once at startup; apply `clean_and_create_features` →
   `Preprocessor.transform` (reindex to saved columns, missing = NaN,
   unknown categories handled); score; map to risk band via thresholds
   from `model_info.json`; top 3 SHAP reasons via `TreeExplainer`,
   mapping technical names to readable labels (fallback: raw name).
2. Replace mock `model_info.json` with the real one; set `is_mock` false.
3. Run the predictor contract tests against `RealPredictor`; add a
   regression test using 3 saved sample rows with expected bands.
4. Pin dependency versions to the teammate's training environment in
   `backend/pyproject.toml` (`uv add`), refresh `backend/uv.lock` with
   `uv lock`, then rebuild the Docker image; check image size and
   cold-start time.
5. Update thresholds, README, architecture and limitations pages with
   the real numbers; regenerate the screenshots.
