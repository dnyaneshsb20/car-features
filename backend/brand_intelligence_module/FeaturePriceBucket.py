# backend/brand_intelligence_module/FeaturePriceBucket.py
"""
FEATURE PRICE BUCKET / CAR FEATURE COMPARISON FAÇADE / BACKWARD-COMPATIBILITY WRAPPER
Re-exports all functionality from the modular feature_price_bucket subpackage.
"""

try:
    from .feature_price_bucket.feature_price_bucket_service import (
        PRICE_BUCKETS,
        get_segments,
        get_cars,
        get_features
    )
except (ImportError, ValueError):
    from feature_price_bucket.feature_price_bucket_service import (
        PRICE_BUCKETS,
        get_segments,
        get_cars,
        get_features
    )

__all__ = [
    "PRICE_BUCKETS",
    "get_segments",
    "get_cars",
    "get_features"
]
