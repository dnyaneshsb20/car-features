from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .feature_model_wise import (
    compute_model_progression,
    get_available_models,
    get_categories_for_model,
)
from .feature_segment_wise import (
    compute_segment_trends,
    get_available_segments,
    get_feature_categories,
)

router = APIRouter()


class ModelsRequest(BaseModel):
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"


class CategoriesRequest(BaseModel):
    model_name: Optional[str] = None
    segment: Optional[str] = None
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"


class ModelDataRequest(BaseModel):
    model_name: str
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"
    category: Optional[str] = None
    variant_filter: Optional[Dict[str, Any]] = None


class SegmentsRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"


class SegmentDataRequest(BaseModel):
    segment: Optional[str] = None
    segment_name: Optional[str] = None
    segment_id: Optional[int] = None
    vehicle_type: Optional[str] = "ICE"
    category: Optional[str] = None
    variant_filter: Optional[Dict[str, Any]] = None


@router.post("/feature-trends/models")
def api_get_models(req: Optional[ModelsRequest] = None):
    try:
        company = req.company if req and req.company else "TATA"
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        models = get_available_models(company=company, vehicle_type=vehicle_type)
        return {
            "status": "success",
            "company": company,
            "vehicle_type": vehicle_type,
            "models": models,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/feature-trends/categories")
def api_get_categories(req: Optional[CategoriesRequest] = None):
    try:
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        model_name = req.model_name if req else None
        segment = req.segment if req else None

        if model_name:
            company = req.company if req and req.company else "TATA"
            categories = get_categories_for_model(
                model_name=model_name,
                company=company,
                vehicle_type=vehicle_type,
            )
            return {
                "status": "success",
                "model_name": model_name,
                "categories": categories,
            }

        categories = get_feature_categories(vehicle_type=vehicle_type, segment=segment)
        return {
            "status": "success",
            "segment": segment,
            "vehicle_type": vehicle_type,
            "categories": categories,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/feature-trends/model-data")
def api_get_model_data(req: ModelDataRequest):
    try:
        result = compute_model_progression(
            model_name=req.model_name,
            company=req.company,
            vehicle_type=req.vehicle_type,
            category_filter=req.category,
            variant_name_filter=req.variant_filter,
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {"status": "success", "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/feature-trends/segments")
def api_get_segments(req: Optional[SegmentsRequest] = None):
    try:
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        segments = get_available_segments(vehicle_type=vehicle_type)
        return {"status": "success", "segments": segments}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/feature-trends/data")
def api_get_segment_data(req: SegmentDataRequest):
    segment_name = req.segment or req.segment_name
    if not segment_name:
        raise HTTPException(status_code=400, detail="segment or segment_name is required")

    try:
        result = compute_segment_trends(
            segment_name=segment_name,
            vehicle_type=req.vehicle_type or "ICE",
            category_filter=req.category,
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {"status": "success", "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
