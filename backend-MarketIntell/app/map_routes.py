from typing import Annotated, Optional

from fastapi import APIRouter, Query, Body
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from . import map_data_service as ds
from .map_state import map_state

router = APIRouter()


class MapFilterBody(BaseModel):
    regions: Optional[list[str]] = None
    cities: Optional[list[str]] = None
    oems: Optional[list[str]] = None
    models: Optional[list[str]] = None
    tml_model: Optional[str] = None
    periods: Optional[list[str]] = None


@router.get(
    "/map-filters",
    summary="Get all filter dropdown options for Map",
    description="Returns the complete sorted lists for Region, City, OEM, Model, and Period dropdowns.",
    response_description="Four sorted arrays: regions, cities, oems, models, periods",
)
def get_map_filters() -> dict:
    return map_state.filter_options


@router.post(
    "/map-data",
    summary="Get filtered map data",
    description="Returns circle-marker data, heatmap points, and summary statistics for the Leaflet map.",
    response_description="markers list, heatmap list, stats object",
)
def get_map_data(body: MapFilterBody = Body(default=MapFilterBody())) -> JSONResponse:
    periods = body.periods if body.periods else None

    result = ds.aggregate_map_data(
        records=map_state.records,
        allowed_models=map_state.allowed_models,
        cities=body.cities or None,
        oems=body.oems or None,
        models=body.models or None,
        tml_model=body.tml_model,
        periods=periods,
        regions=body.regions or None,
    )

    result["appliedFilters"] = {
        "regions": body.regions,
        "cities":  body.cities,
        "oems":    body.oems,
        "models":  body.models,
        "periods": body.periods,
    }

    return JSONResponse(content=result)

