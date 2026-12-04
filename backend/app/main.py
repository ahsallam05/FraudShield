"""FraudShield FastAPI application.

Serves the API under /api and, when a built frontend exists at
``frontend/dist/index.html``, serves that SPA at / with a fallback for
client-side routes. When no build exists (e.g. while the frontend is
being built by another agent), / returns a JSON message instead of
crashing. /api and /docs are never shadowed by the SPA fallback.
"""

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.routers.predict import router as predict_router

app = FastAPI(title="FraudShield API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8000",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predict_router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        loc = err.get("loc", ())
        # Drop the leading "body" segment FastAPI adds.
        field = ".".join(str(p) for p in loc if p != "body")
        errors.append({"field": field or "body", "message": err.get("msg", "Invalid input")})
    return JSONResponse(status_code=422, content={"errors": errors})


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "http_error", "message": str(exc.detail)},
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # No stack traces leak to clients; the message is kept generic-ish but
    # informative (e.g. the RealPredictor NotImplementedError text).
    return JSONResponse(
        status_code=500,
        content={"error": "internal_error", "message": str(exc) or "Internal server error"},
    )


# --- SPA serving (only if a frontend build exists) ---------------------------
_DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
_INDEX = _DIST_DIR / "index.html"


@app.get("/")
async def root():
    if _INDEX.is_file():
        return FileResponse(_INDEX)
    return {"message": "FraudShield API — see /docs for the API, /api/health for status"}


@app.get("/{full_path:path}")
async def spa_fallback(full_path: str):
    """Serve the SPA for client-side routes; never shadow /api or /docs."""
    # Match real API/docs paths only: '/api-docs' is a frontend page and must
    # not be treated as an /api path.
    blocked = (
        full_path == "api"
        or full_path.startswith("api/")
        or full_path == "docs"
        or full_path.startswith("docs/")
        or full_path in ("openapi.json", "redoc")
    )
    if blocked:
        return JSONResponse(
            status_code=404, content={"error": "not_found", "message": "Not found"}
        )
    if _INDEX.is_file():
        candidate = _DIST_DIR / full_path
        # Serve real static assets (JS/CSS/images) when they exist.
        if candidate.is_file() and str(candidate.resolve()).startswith(str(_DIST_DIR.resolve())):
            return FileResponse(candidate)
        return FileResponse(_INDEX)
    return JSONResponse(
        status_code=404, content={"error": "not_found", "message": "Not found"}
    )
