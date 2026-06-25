"""
routes.py — FastAPI route definitions for the Offer Intelligence dashboard API.

Endpoints
---------
GET  /api/filters          — Filter options for Region, City, OEM, Model
GET  /api/dashboard        — All 5 required components in one call (recommended)
GET  /api/kpis             — KPIs only (Tata Max Offer, Comp Max Offer, Competitors Tracked)
GET  /api/charts/trend     — Max Offer 3-Month Trend datasets
GET  /api/charts/volume    — Offer Volume Comparison datasets
"""

from __future__ import annotations

from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Query, Body
from pydantic import BaseModel

from .filters import FilterParams, apply_competitor_view_filter, apply_custom_oem_filter
from .business_logic import build_competitor_view_payload, build_custom_oem_view_payload
from .state import get_state, AppState

router = APIRouter()


class DashboardFilterBody(BaseModel):
    region: Optional[list[str]] = None
    city:   Optional[list[str]] = None
    oem:    Optional[list[str]] = None
    model:  Optional[list[str]] = None
    period: Optional[list[str]] = None

# ─────────────────────────────────────────────────────────────────────────────
# DEPENDENCY — parse & validate filter query params (now from body)
# ─────────────────────────────────────────────────────────────────────────────

def _parse_filter_params(
    body: DashboardFilterBody = Body(default=DashboardFilterBody())
) -> FilterParams:
    """
    Dependency that converts JSON body payload into a FilterParams instance.
    """
    return FilterParams(
        regions=body.region or [],
        cities=body.city   or [],
        oems=body.oem      or [],
        models=body.model  or [],
        periods=body.period or [],
    )


def _resolve_data(
    fp:    FilterParams,
    state: AppState,
) -> tuple[object, object, list[str], str]:
    """
    Resolve filtered tata_rows, comp_rows (or records for custom view),
    recent_3, and active_model from state + filter params.
    """
    if fp.is_competitor_view:
        active_model = fp.active_tata_model
        seg          = state.comp_map[active_model]
        tata_rows, comp_rows = apply_competitor_view_filter(
            seg["tata_rows"], seg["comp_rows"], fp
        )
        return tata_rows, comp_rows, state.recent_3, active_model
    else:
        records = apply_custom_oem_filter(state.df, fp)
        return records, None, state.recent_3, None


# ─────────────────────────────────────────────────────────────────────────────
# ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/filters", summary="Get all filter options")
def get_filters(state: AppState = Depends(get_state)):
    """
    Returns the full set of filter options for Region, City, OEM, and Model.
    Also returns which models belong to which Tata competitor group
    (model_oem_map) so the frontend can render sub-labels.

    This endpoint is filter-independent — it always returns the full universe.
    """
    return {
        "filter_options": state.filter_options,
        "tata_models":    state.tata_models,
        "oem_palette":    state.oem_palette,
        "region_palette": state.region_palette,
        "months_ordered": state.months_ordered,
        "months":         state.recent_3,
    }


@router.post("/graph-data", summary="All 5 dashboard components — single call")
def get_dashboard(
    fp:    FilterParams = Depends(_parse_filter_params),
    state: AppState     = Depends(get_state),
):
    """
    Returns all 5 required components in one response.

    **Competitor View** (default; Tata model selected or no filters applied):
      - kpis.tata_max_offer       → Tata Max Offer (3M)
      - kpis.comp_max_offer       → Comp. Max Offer (3M)
      - kpis.competitors_tracked  → Competitors Tracked
      - charts.max_offer_trend    → Max Offer — 3-Month Trend (line)
      - charts.offer_volume_comparison → Offer Volume Comparison (bar)

    **Custom OEM View** (non-Tata OEM or model filter applied):
      Same chart keys; KPI keys differ slightly (see schema).
    """

    # Determine X-axis month labels (recent_3 or selected periods)
    if fp.periods:
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        target_months = []
        for p in sorted(fp.periods):
            try:
                y, m = p.split("-")
                target_months.append(f"{month_names[int(m)-1]} {y[-2:]}")
            except:
                pass
    else:
        target_months = state.recent_3

    if fp.is_competitor_view:
        active_model = fp.active_tata_model
        seg          = state.comp_map[active_model]
        tata_rows, comp_rows = apply_competitor_view_filter(
            seg["tata_rows"], seg["comp_rows"], fp
        )
        return build_competitor_view_payload(
            tata_rows, comp_rows, target_months, active_model
        )
    else:
        records = apply_custom_oem_filter(state.df, fp)
        return build_custom_oem_view_payload(records, target_months, fp.oems)


@router.get("/kpis", summary="KPI values only")
def get_kpis(
    fp:    FilterParams = Depends(_parse_filter_params),
    state: AppState     = Depends(get_state),
):
    """
    Returns only KPI values without chart datasets.
    Useful when the frontend needs to refresh KPI cards independently.
    """
    payload = get_dashboard(fp=fp, state=state)
    return {
        "view_mode":    payload["view_mode"],
        "active_model": payload.get("active_model"),
        "months":       payload["months"],
        "kpis":         payload["kpis"],
    }


@router.get("/charts/trend", summary="Max Offer — 3-Month Trend chart data")
def get_trend_chart(
    fp:    FilterParams = Depends(_parse_filter_params),
    state: AppState     = Depends(get_state),
):
    """
    Returns Chart.js-compatible datasets for the Max Offer 3-Month Trend line chart.
    """
    payload = get_dashboard(fp=fp, state=state)
    return {
        "view_mode":    payload["view_mode"],
        "active_model": payload.get("active_model"),
        "months":       payload["months"],
        "chart":        payload["charts"]["max_offer_trend"],
    }


@router.get("/charts/volume", summary="Offer Volume Comparison chart data")
def get_volume_chart(
    fp:    FilterParams = Depends(_parse_filter_params),
    state: AppState     = Depends(get_state),
):
    """
    Returns Chart.js-compatible datasets for the Offer Volume Comparison bar chart.
    """
    payload = get_dashboard(fp=fp, state=state)
    return {
        "view_mode":    payload["view_mode"],
        "active_model": payload.get("active_model"),
        "months":       payload["months"],
        "chart":        payload["charts"]["offer_volume_comparison"],
    }
