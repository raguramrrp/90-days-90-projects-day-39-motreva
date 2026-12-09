from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import ROOT_DIR, get_settings
from .database import Base, SessionLocal, engine
from .routers import admin, assistant, auth, catalog, configurator, photography
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.models_dir.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="MOTRÉVA Automotive Studio API",
        description="Backend API for MOTRÉVA 3D Automotive Customization & Virtual Showroom Platform.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok", "app": settings.APP_NAME, "tagline": settings.APP_TAGLINE}

    app.include_router(auth.router)
    app.include_router(catalog.router)
    app.include_router(configurator.router)
    app.include_router(photography.router)
    app.include_router(assistant.router)
    app.include_router(admin.router)

    # Serve 3D GLB assets
    if settings.assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(settings.assets_dir)), name="assets")

    # Serve built React frontend in production/run.bat mode
    dist_dir = ROOT_DIR / "frontend" / "dist"
    if dist_dir.exists():
        assets_sub = dist_dir / "app-assets"
        if assets_sub.exists():
            app.mount("/app-assets", StaticFiles(directory=str(assets_sub)), name="app-assets")

        @app.get("/{full_path:path}")
        async def serve_spa(request: Request, full_path: str):
            if full_path.startswith("api/") or full_path.startswith("assets/"):
                return JSONResponse(status_code=404, content={"detail": "Not found"})
            candidate = dist_dir / full_path
            if full_path and candidate.is_file():
                return FileResponse(candidate)
            index_file = dist_dir / "index.html"
            if index_file.is_file():
                return FileResponse(index_file)
            return JSONResponse(status_code=404, content={"detail": "Frontend build not found"})

    return app


app = create_app()
