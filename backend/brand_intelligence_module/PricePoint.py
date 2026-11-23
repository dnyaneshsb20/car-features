# backend/brand_intelligence_module/PricePoint.py
# Clean facade routing to modular pricepoint/ sub-package
try:
    from .pricepoint.pricepoint_service import (
        PRICE_BUCKETS,
        get_segments,
        get_price_ranges_for_segment,
        get_full_data
    )
except (ImportError, ValueError):
    from pricepoint.pricepoint_service import (
        PRICE_BUCKETS,
        get_segments,
        get_price_ranges_for_segment,
        get_full_data
    )

__all__ = [
    "PRICE_BUCKETS",
    "get_segments",
    "get_price_ranges_for_segment",
    "get_full_data"
]
