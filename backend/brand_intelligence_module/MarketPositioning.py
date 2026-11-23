# backend/brand_intelligence_module/MarketPositioning.py
"""
MARKET POSITIONING / MODEL COMPARISON FAÇADE / BACKWARD-COMPATIBILITY WRAPPER
Re-exports all functionality from the modular market_positioning subpackage.
"""

try:
    from .market_positioning.market_positioning_service import (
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
except (ImportError, ValueError):
    from market_positioning.market_positioning_service import (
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

__all__ = [
    "CarComparatorBackend",
    "CarDataLoader",
    "ScoringEngine",
    "FEATURE_IMPORTANCE",
    "AVAILABLE",
    "CATEGORY_WEIGHTS",
    "CATEGORY_DISPLAY",
    "CATEGORY_ORDER",
    "FEAT_SHEET_TO_OEM",
    "DEDUP_GROUPS",
    "_DEDUP_RANK"
]
