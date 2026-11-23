# backend/brand_intelligence_module/CompetitiveGap.py
"""
COMPETITIVE GAP ALERTS FAÇADE / BACKWARD-COMPATIBILITY WRAPPER
Re-exports all functionality from the modular competitive_gap subpackage.
"""

try:
    from .competitive_gap.competitive_gap_service import get_all_alerts
except (ImportError, ValueError):
    from competitive_gap.competitive_gap_service import get_all_alerts

__all__ = ["get_all_alerts"]
