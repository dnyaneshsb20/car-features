# backend/brand_intelligence_module/market_positioning/__init__.py
from .market_positioning_service import (
    CarComparatorBackend,
    CarDataLoader,
    ScoringEngine,
    FEATURE_IMPORTANCE,
    AVAILABLE,
    CATEGORY_WEIGHTS,
    CATEGORY_DISPLAY,
    CATEGORY_ORDER,
    FEAT_SHEET_TO_OEM,
    DEDUP_GROUPS,
    _DEDUP_RANK
)
from .ml_scoring import MLScoringEngine

__all__ = [
    "CarComparatorBackend",
    "CarDataLoader",
    "ScoringEngine",
    "MLScoringEngine",
    "FEATURE_IMPORTANCE",
    "AVAILABLE",
    "CATEGORY_WEIGHTS",
    "CATEGORY_DISPLAY",
    "CATEGORY_ORDER",
    "FEAT_SHEET_TO_OEM",
    "DEDUP_GROUPS",
    "_DEDUP_RANK"
]
