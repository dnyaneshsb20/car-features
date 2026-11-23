# backend/brand_intelligence_module/variant_simulator/main.py
"""
DIGITAL LABORATORY - VARIANT SIMULATOR MODULE
Main orchestrator and router for variant simulation. Decomposes logic into:
  - schemas.py           : Pydantic request & persistence models
  - scoring.py           : Blended feature & price scoring algorithms
  - catalog.py           : Vehicle, variant, and feature queries
  - simulator_engine.py  : Benchmark computation & persistence
  - db.py                : Database connection utilities
"""

from fastapi import APIRouter
from typing import Optional

from .schemas import SimulatePayload, SaveSimulationPayload
from .scoring import (
    _ensure_scarcity,
    _feat_weight,
    _dedup_ok,
    compute_score,
    compute_price_score,
    _normalise_feature_value,
    FEATURE_WEIGHT,
    PRICE_WEIGHT,
)
from .catalog import (
    ICE_MAPPING,
    EV_MAPPING,
    get_tata_models,
    get_competitor_models,
    get_competitor_variants,
    get_tata_features,
    get_competitor_features,
    get_all_features,
    get_all_segments,
    get_all_competitor_models,
    get_tata_master_features,
    get_new_model_features,
)
from .simulator_engine import simulate, save_simulation
from .db import get_db_connection, DB_PATH

router = APIRouter()


# ==============================================================================
# ROUTE ENDPOINTS
# ==============================================================================

@router.post("/simulate")
def api_simulate(payload: SimulatePayload):
    """Computes comparative score for the configured Tata variant vs competitor."""
    return simulate(payload)


@router.post("/save")
def api_save_simulation(payload: SaveSimulationPayload):
    """Persists finalized simulation into digital_lab_simulations."""
    return save_simulation(payload)


__all__ = [
    "router",
    "SimulatePayload",
    "SaveSimulationPayload",
    "get_tata_models",
    "get_competitor_models",
    "get_competitor_variants",
    "get_tata_features",
    "get_competitor_features",
    "get_all_features",
    "get_all_segments",
    "get_all_competitor_models",
    "get_tata_master_features",
    "get_new_model_features",
    "simulate",
    "save_simulation",
    "compute_score",
    "compute_price_score",
    "_feat_weight",
    "_dedup_ok",
    "_ensure_scarcity",
    "_normalise_feature_value",
    "FEATURE_WEIGHT",
    "PRICE_WEIGHT",
    "ICE_MAPPING",
    "EV_MAPPING",
    "get_db_connection",
    "DB_PATH",
]
