# backend/brand_intelligence_module/feature_trends/__init__.py
"""
Feature Trends & Competitor Benchmarking Intelligence Package.
Provides unified model-wise and segment-wise progression engines.
"""

import os
import sys

_CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if _CURRENT_DIR not in sys.path:
    sys.path.insert(0, _CURRENT_DIR)

try:
    from .feature_model_wise import (
        get_available_models,
        get_categories_for_model,
        compute_model_progression,
        compute_model_specifications
    )
    from .feature_segment_wise import (
        get_available_segments,
        get_feature_categories,
        compute_segment_trends,
        compute_segment_specifications
    )
    from .price_model_wise import (
        get_available_price_models,
        compute_model_price_progression
    )
    from .price_segment_wise import (
        get_available_price_segments,
        compute_segment_price_trends
    )
    from .common import get_historical_db_connection
except (ImportError, ValueError):
    from feature_model_wise import (
        get_available_models,
        get_categories_for_model,
        compute_model_progression,
        compute_model_specifications
    )
    from feature_segment_wise import (
        get_available_segments,
        get_feature_categories,
        compute_segment_trends,
        compute_segment_specifications
    )
    from price_model_wise import (
        get_available_price_models,
        compute_model_price_progression
    )
    from price_segment_wise import (
        get_available_price_segments,
        compute_segment_price_trends
    )
    from common import get_historical_db_connection

__all__ = [
    "get_available_models",
    "get_categories_for_model",
    "compute_model_progression",
    "compute_model_specifications",
    "get_available_segments",
    "get_feature_categories",
    "compute_segment_trends",
    "compute_segment_specifications",
    "get_available_price_models",
    "compute_model_price_progression",
    "get_available_price_segments",
    "compute_segment_price_trends",
    "get_historical_db_connection"
]
