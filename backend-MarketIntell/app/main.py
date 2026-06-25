from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes import router as graph_router
from .state import init_state

from .map_routes import router as map_router
from . import map_data_service as map_ds
from .map_state import map_state

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# LIFESPAN — load data once at startup
# ─────────────────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load Graph API state
    csv_path = os.environ.get("CSV_PATH", r"..\For Dynanesh\src\data\marketingintelligence-data.ts")
    logger.info(f"Loading CSV for Graph API from: {csv_path}")
    graph_state = init_state(csv_path)
    logger.info(
        f"Graph Data loaded — {len(graph_state.df):,} records, "
        f"recent 3M: {graph_state.recent_3}"
    )

    # Load Map API state
    coords_path = os.environ.get("OFFER_COORDS_FILE", "city_coordinates_cache.json")
    logger.info(f"Loading Map API data from: {csv_path} and {coords_path}")
    try:
        df = map_ds.load_data(csv_path)
        city_coords = map_ds.load_city_coordinates(coords_path)

        map_state.records = map_ds.build_records(df, city_coords)
        map_state.allowed_models = map_ds.build_allowed_models(map_state.records)
        map_state.filter_options = map_ds.get_filter_options(map_state.records, map_state.allowed_models)
        logger.info(f"Map Data loaded — {len(map_state.records):,} records")
    except Exception as e:
        logger.error(f"Error loading map data: {e}")

    yield


# ─────────────────────────────────────────────────────────────────────────────
# APP
# ─────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Offer Intelligence Unified API",
    description=(
        "Unified backend API for the Offer Intelligence dashboard. "
        "Exposes map data, KPI values, and Chart.js-compatible datasets."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ── Routes ───────────────────────────────────────────────────────────────────
app.include_router(graph_router, prefix="/api")
app.include_router(map_router, prefix="/api")


# ─────────────────────────────────────────────────────────────────────────────
# HEALTH CHECK
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/health", include_in_schema=False)
def health():
    return {
        "status": "ok",
        "map_records": len(map_state.records)
    }
