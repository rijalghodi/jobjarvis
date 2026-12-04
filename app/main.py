"""FastAPI application: JSON API plus the built React app."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import config, scheduler
from app.api import api
from app.db import init_db

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    scheduler.start()
    yield
    scheduler.stop()


# telemetry off: this is a personal tool that should phone nobody. It also avoids
# fastapi 0.165 calling opentelemetry's get_logger with positional arguments that
# opentelemetry-api 1.46 made keyword-only, which 500s every request.
app = FastAPI(
    title="JobJarvis",
    lifespan=lifespan,
    telemetry={"tracing": False, "metrics": False, "logs": False},
)
app.include_router(api)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


if config.WEB_DIST.exists():
    app.mount("/assets", StaticFiles(directory=config.WEB_DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str) -> FileResponse:
        """Everything the API did not claim is handled by the React router."""
        return FileResponse(config.WEB_DIST / "index.html")
