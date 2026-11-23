# backend/brand_intelligence_module/MinimumPriceFeature.py
"""
MINIMUM PRICE FEATURE FAÇADE / BACKWARD-COMPATIBILITY WRAPPER
Re-exports all functionality from the modular minimum_price_feature subpackage.
"""

try:
    from .minimum_price_feature.minimum_price_feature_service import (
        normalize_value,
        make_display_value,
        get_categories,
        get_all_features,
        get_features,
        get_feature_values,
        menu4_logic
    )
except (ImportError, ValueError):
    from minimum_price_feature.minimum_price_feature_service import (
        normalize_value,
        make_display_value,
        get_categories,
        get_all_features,
        get_features,
        get_feature_values,
        menu4_logic
    )

__all__ = [
    "normalize_value",
    "make_display_value",
    "get_categories",
    "get_all_features",
    "get_features",
    "get_feature_values",
    "menu4_logic"
]
