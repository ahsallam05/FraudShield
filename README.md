# FraudShield

Fraud-detection web app built on the IEEE-CIS dataset (590,540 transactions, 435 columns, 3.5% fraud). It scores a CSV of transactions with a trained LightGBM model and shows each row's risk level, score and top 3 reasons.

Scores are **risk scores on a 0–1 scale, not probabilities of fraud**. Risk bands (from `backend/model/thresholds.json`): Low < 0.048, Medium 0.048–< 0.161, High ≥ 0.161.

## What it does

- **Batch Upload** — score a CSV (max 5 MB / 1,000 rows), filter results by risk level, download them as CSV.
- **Results** — summary KPIs and charts for the batch, the full results table, and buttons to mark a row as fraud or legitimate.
- **Transaction Detail** — one row at a time: score, band, top 3 reasons, and your mark next to the model's prediction.
- **Model Performance** — notebook results: LightGBM (unweighted) ROC-AUC 0.917, PR-AUC 0.606, precision 0.634, recall 0.529, F1 0.571 at a ~3.5% review budget (mean over 5 forward-chaining months), vs Decision Tree 0.801 / 0.379 / 0.461 / 0.381 / 0.414.
- **How It Works, Market, Limitations, API Docs, About** — 10 pages total.

Results are kept in this browser only (IndexedDB, last 10 batches). Your marks are saved with the rows and included in exports: CSV from Results, or all saved batches as JSON (`fraudshield-history.json`).

## Screenshots

| Home | Batch Upload | Results |
|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Batch Upload](docs/screenshots/batch.png) | ![Results](docs/screenshots/results.png) |

| Transaction Detail | Model Performance | How It Works |
|---|---|---|
| ![Transaction Detail](docs/screenshots/transaction.png) | ![Model Performance](docs/screenshots/performance.png) | ![How It Works](docs/screenshots/how-it-works.png) |

| Market | Limitations | API Docs | About |
|---|---|---|---|
| ![Market](docs/screenshots/market.png) | ![Limitations](docs/screenshots/limitations.png) | ![API Docs](docs/screenshots/api-docs.png) | ![About](docs/screenshots/about.png) |

## Run it

Prerequisites: [uv](https://docs.astral.sh/uv/) (Python 3.12) and Node 20+.

```bash
# Backend — uv installs the locked deps, then runs tests and the server
uv sync --project backend --python 3.12
uv run --project backend pytest backend/tests -q
PORT=8000 uv run --project backend uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000

# Frontend, dev mode (separate terminal, /api proxied to :8000)
cd frontend && npm ci && npm run dev   # http://localhost:5173
```

For a production-style local run, build the frontend first (`cd frontend && npm run build`) — FastAPI then serves the built SPA and the API on the same port (http://localhost:8000).

With Docker:

```bash
docker compose up --build   # app at http://localhost:8000
docker compose down
```

The Dockerfile is multi-stage (Node build → Python 3.12-slim runtime), runs as a non-root user, honours `PORT`, and health-checks `/api/health`. The slim image builds with `uv` mounted at build time (`132 MB` compressed / `577 MB` unpacked, healthy). The runtime includes `libgomp1` for LightGBM.

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PREDICTOR` | `real` | Only `real` is accepted (exported LightGBM model) |
| `PORT` | `8000` | Port FastAPI listens on |
| `RISK_LOW_THRESHOLD` | `0.048` | Below this = Low |
| `RISK_MEDIUM_THRESHOLD` | `0.161` | At/above this = High |

## API

All endpoints under `/api`; interactive docs at `/docs`. Full contract in [`docs/api.md`](docs/api.md).

- `GET /api/health`
- `POST /api/predict/batch` — CSV upload (field `file`)
- `POST /api/predict/batch/json` — JSON batch scoring (`{"records": [...]}` for re-scoring)
- `GET /api/model/info` — model metrics, per-fold results, limitations

Every response carries `model_version` and `is_mock` (always `false`).

## Project structure

```
backend/
  app/
    main.py            # FastAPI app, error handlers, SPA serving
    config.py          # risk thresholds, PREDICTOR, limits
    schemas.py         # Pydantic v2 TransactionInput
    predictor/
      base.py          # Predictor Protocol + PredictionResult
      real.py          # RealPredictor (LightGBM model artifacts)
      __init__.py      # get_predictor(), real only
    routers/predict.py # the 4 /api endpoints
  model/               # model.joblib, preprocessor.joblib, columns.json,
                       # raw_schema.json, thresholds.json, defaults.json,
                       # model_info.json, features.py
  tests/               # pytest: schemas, API, batch, predictor contract
  pyproject.toml       # dependencies (uv)
  uv.lock              # locked dependency resolution
frontend/
  src/
    pages/             # 10 pages (Home … About)
    components/        # Layout, Nav, RiskBadge, ReasonList, MarkButtons, …
    lib/               # API client, IndexedDB batch storage
  vite.config.js       # /api -> localhost:8000 in dev
docs/
  architecture.md  user-guide.md  api.md  screenshots/
Dockerfile  docker-compose.yml  .dockerignore
```

## Deployment

One Docker image (FastAPI serves the SPA + API on one port), so it deploys anywhere that runs a Docker image:

- **Render** — New → Web Service → deploy the image or connect the repo and pick Docker; `PORT` is set automatically.
- **Railway** — New Project → Deploy from GitHub repo; Railway detects the Dockerfile.
- **Heroku** — `heroku container:push web && heroku container:release web`. The Basic dyno has 512 MB of RAM; the container used 150 MB after one prediction and 170 MB after a 1,000-row batch (`docker stats`, measured 2026-12-05), so it fits.
- **Hugging Face Spaces** — New Space → SDK "Docker", push the repo. Spaces route to port 7860 by default: set the Space variable `PORT=7860`.

Free tiers sleep: the first request after idle can take 30–60+ s while the container wakes and the model loads. Use `/api/health` as the wake-up check.

How it is built: see [`docs/architecture.md`](docs/architecture.md). How to use it: see [`docs/user-guide.md`](docs/user-guide.md).
