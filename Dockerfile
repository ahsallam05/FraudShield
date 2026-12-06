# FraudShield — multi-stage Docker image
# Stage 1: build the React frontend. Stage 2: run FastAPI, which serves
# the built frontend + the API on one port. No Streamlit.
# Verified locally with `docker compose up --build` (healthy, single port).
# Target: < 500 MB compressed

# ---- Stage 1: frontend build ---------------------------------------------
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: Python runtime (optimized slim) -----------------------------
FROM python:3.12-slim AS runtime
# The shipped real predictor runs LightGBM, which needs the GNU OpenMP runtime.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 appuser
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=0 \
    UV_LINK_MODE=copy \
    PORT=8000 \
    PREDICTOR=real \
    PATH="/app/backend/.venv/bin:$PATH"
WORKDIR /app/backend
# Install locked dependencies in their own layer for fast rebuilds.
# Mount uv only during build and chown in the same RUN layer to avoid layer duplication.
COPY --chown=appuser:appuser backend/pyproject.toml backend/uv.lock backend/.python-version ./
RUN --mount=from=ghcr.io/astral-sh/uv:0.12.12,source=/uv,target=/bin/uv \
    uv sync --frozen --no-dev --no-cache \
    && chown -R appuser:appuser /app/backend/.venv
COPY --chown=appuser:appuser backend/ ./
COPY --chown=appuser:appuser --from=frontend-build /app/frontend/dist /app/frontend/dist/
# Remove test files and other non-runtime files if present
RUN rm -rf tests/ __pycache__/ .pytest_cache/ *.pyc
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ.get('PORT','8000')+'/api/health')"
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
