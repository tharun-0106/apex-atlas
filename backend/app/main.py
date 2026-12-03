import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.routers import (
    circuits_router,
    drivers_router,
    health_router,
    overview_router,
    races_router,
    seasons_router,
    standings_router,
    tracks_router,
)

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("apex_atlas")


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, version=settings.app_version)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET"],
        allow_headers=["*"],
    )

    @app.exception_handler(OperationalError)
    async def database_unavailable_handler(request: Request, exc: OperationalError) -> JSONResponse:
        logger.warning("Database unavailable on %s: %s", request.url.path, exc.orig)
        return JSONResponse(status_code=503, content={"detail": "The database is unavailable right now."})

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s", request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    # Versioned, read-only API. Data is written by the CLI (`python -m app.cli sync`).
    for router in (
        health_router,
        overview_router,
        tracks_router,
        seasons_router,
        races_router,
        standings_router,
        drivers_router,
        circuits_router,
    ):
        app.include_router(router, prefix=settings.api_v1_prefix)

    return app


app = create_app()
