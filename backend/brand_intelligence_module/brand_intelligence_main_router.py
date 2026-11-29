# BRAND_INTELLIGENCE_MAIN_ROUTER.PY
import sys
import os

# Ensure current module directory is on sys.path for sibling imports
_MODULE_DIR = os.path.dirname(os.path.abspath(__file__))
if _MODULE_DIR not in sys.path:
    sys.path.insert(0, _MODULE_DIR)

from typing import Optional
from fastapi import APIRouter, Request
from pydantic import BaseModel
from fastapi.responses import JSONResponse
try:
    from .pricepoint import get_price_ranges_for_segment, get_segments, get_full_data
    from .minimum_price_feature import (
        menu4_logic,
        get_categories,
        get_features,
        get_feature_values,
        get_all_features as menu4_get_all_features
    )
    from .feature_price_bucket import (
        get_segments as tab3_segments,
        get_cars,
        get_features as tab3_get_features
    )
    from .market_positioning import CarComparatorBackend, MLScoringEngine
    from .competitive_gap import get_all_alerts
    from .variant_simulator import (
        get_tata_models,
        get_competitor_models,
        get_competitor_variants,
        get_tata_features,
        get_competitor_features,
        get_all_features as simulator_get_all_features,
        get_all_segments,
        get_all_competitor_models,
        get_tata_master_features,
        get_new_model_features,
        simulate,
        save_simulation,
        SimulatePayload,
        SaveSimulationPayload
    )
    from .feature_trends import (
        get_available_models as ft_get_available_models,
        get_categories_for_model as ft_get_categories_for_model,
        compute_model_progression as ft_compute_model_progression,
        get_available_segments as ft_get_available_segments,
        get_feature_categories as ft_get_feature_categories,
        compute_segment_trends as ft_compute_segment_trends,
        get_available_price_models as ft_get_available_price_models,
        compute_model_price_progression as ft_compute_model_price_progression,
        get_available_price_segments as ft_get_available_price_segments,
        compute_segment_price_trends as ft_compute_segment_price_trends
    )
except (ImportError, ValueError):
    from pricepoint import get_price_ranges_for_segment, get_segments, get_full_data
    from minimum_price_feature import (
        menu4_logic,
        get_categories,
        get_features,
        get_feature_values,
        get_all_features as menu4_get_all_features
    )
    from feature_price_bucket import (
        get_segments as tab3_segments,
        get_cars,
        get_features as tab3_get_features
    )
    from market_positioning import CarComparatorBackend, MLScoringEngine
    from competitive_gap import get_all_alerts
    from variant_simulator import (
        get_tata_models,
        get_competitor_models,
        get_competitor_variants,
        get_tata_features,
        get_competitor_features,
        get_all_features as simulator_get_all_features,
        get_all_segments,
        get_all_competitor_models,
        get_tata_master_features,
        get_new_model_features,
        simulate,
        save_simulation,
        SimulatePayload,
        SaveSimulationPayload
    )
    from feature_trends import (
        get_available_models as ft_get_available_models,
        get_categories_for_model as ft_get_categories_for_model,
        compute_model_progression as ft_compute_model_progression,
        get_available_segments as ft_get_available_segments,
        get_feature_categories as ft_get_feature_categories,
        compute_segment_trends as ft_compute_segment_trends,
        get_available_price_models as ft_get_available_price_models,
        compute_model_price_progression as ft_compute_model_price_progression,
        get_available_price_segments as ft_get_available_price_segments,
        compute_segment_price_trends as ft_compute_segment_price_trends
    )
from urllib.parse import unquote

print("BRAND INTELLIGENCE ROUTER INITIALIZING...")
router = APIRouter()

# Initialize comparator engine
comparator_ice = CarComparatorBackend("ICE")
comparator_ev = CarComparatorBackend("EV")

try:
    print("Training ML scoring engine for ICE Market Positioning...")
    ml_engine_ice = MLScoringEngine(comparator_ice)
    ml_engine_ice.attach(comparator_ice)
    print("ICE ML Engine attached successfully.")
except Exception as e:
    print(f"ICE ML engine failed to load ({e}), falling back to hand-coded rules.")

try:
    print("Training ML scoring engine for EV Market Positioning...")
    ml_engine_ev = MLScoringEngine(comparator_ev)
    ml_engine_ev.attach(comparator_ev)
    print("EV ML Engine attached successfully.")
except Exception as e:
    print(f"EV ML engine failed to load ({e}), falling back to hand-coded rules.")

def get_comparator(vehicle_type="ICE"):
    return comparator_ice if vehicle_type == "ICE" else comparator_ev


# ================= MODELS ================= #

class CarRequest(BaseModel):
    segment: str
    min_price: float
    max_price: float


class FeatureRequest(BaseModel):
    category: str


class Menu4Request(BaseModel):
    category: str
    feature: str

class CompareRequest(BaseModel):
    tata_model: str
    tata_variant: str
    rival1_oem: Optional[str] = None
    rival1_model: str
    rival1_variant: str
    rival2_oem: Optional[str] = None
    rival2_model: Optional[str] = None
    rival2_variant: Optional[str] = None
    hide_common: bool = False
    vehicle_type: str = "ICE"

class DispatchRequest(BaseModel):
    module: str
    action: str
    vehicle_type: str = "ICE"
    category: Optional[str] = None
    feature: Optional[str] = None
    feature_value: Optional[str] = None
    segment: Optional[str] = None
    min_price: Optional[float] = None
    max_price: Optional[float] = None
    oem: Optional[str] = None
    model: Optional[str] = None
    model_id: Optional[int] = None
    variant_id: Optional[int] = None
    fuel_type: Optional[str] = "All"

class FeaturesRequest(BaseModel):
    tata_model_id: int
    comp_variant_id: int

class DigitalLabSegmentsRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"

class DigitalLabCompetitorModelsRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"
    segment: Optional[str] = None

class DigitalLabTataFeaturesRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"
    template_model_id: Optional[int] = None

class DigitalLabNewModelFeaturesRequest(BaseModel):
    competitor_variant_id: int
    vehicle_type: Optional[str] = "ICE"
    template_model_id: Optional[int] = None

class FirstDropdownRequest(BaseModel):
    type: str # 'segment', 'category', 'oem', 'tab3-segment', 'all-features', 'tata-models', 'ft-models', 'ft-segments'
    vehicle_type: str = "ICE"
    company: Optional[str] = "TATA"

class SecondDropdownRequest(BaseModel):
    type: str # 'segment', 'category', 'oem', 'competitor-models', 'ft-model-categories', 'ft-segment-categories'
    type_name: str
    vehicle_type: str = "ICE"
    company: Optional[str] = "TATA"

# ================= ROUTES ================= #

@router.get("/")
def home():
    return {"message": "API Running 🚗"}


@router.post("/first-dropdown")
def first_dropdown(data: FirstDropdownRequest):
    vehicle_type = data.vehicle_type
    match data.type:
        case "segment":
            return get_segments(vehicle_type)
        case "category":
            return get_categories(vehicle_type)
        case "all-features":
            return menu4_get_all_features(vehicle_type)
        case "oem":
            api = get_comparator(vehicle_type)
            return api.list_oems()
        case "tab3-segment":
            return tab3_segments(vehicle_type)
        case "tata-models":
            return get_tata_models(vehicle_type)
        case "ft-models" | "feature-trends-models":
            company = getattr(data, "company", None) or "TATA"
            models = ft_get_available_models(company=company, vehicle_type=vehicle_type)
            return {"status": "success", "company": company, "vehicle_type": vehicle_type, "models": models}
        case "ft-segments" | "feature-trends-segments":
            segments = ft_get_available_segments(vehicle_type=vehicle_type)
            return {"status": "success", "segments": segments}
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid type"})

@router.post("/menu4-all-features")
def menu4_all_features(data: FirstDropdownRequest):
    return menu4_get_all_features(data.vehicle_type)

@router.post("/second-dropdown")
def second_dropdown(data: SecondDropdownRequest):
    vehicle_type = data.vehicle_type
    match data.type:
        case "segment":
            return get_price_ranges_for_segment(data.type_name, vehicle_type)
        case "category":
            return get_features(data.type_name, vehicle_type)
        case "oem":
            api = get_comparator(vehicle_type)
            return api.list_models(data.type_name)
        case "competitor-models":
            return get_competitor_models(data.type_name)
        case "ft-model-categories" | "feature-trends-model-categories":
            company = getattr(data, "company", None) or "TATA"
            categories = ft_get_categories_for_model(
                model_name=data.type_name,
                company=company,
                vehicle_type=vehicle_type
            )
            return {"status": "success", "model_name": data.type_name, "categories": categories}
        case "ft-segment-categories" | "feature-trends-segment-categories":
            categories = ft_get_feature_categories(vehicle_type=vehicle_type, segment=data.type_name)
            return {"status": "success", "segment": data.type_name, "categories": categories}
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid type"})

@router.post("/market-alerts")
def market_alerts(data: DispatchRequest):
    vehicle_type = data.vehicle_type
    try:
        from CompetitiveGap import get_all_alerts
        alerts = get_all_alerts(vehicle_type)
        return {"alerts": alerts}
    except Exception as e:
        print(f"Error in /market-alerts: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

@router.post("/search_by_segment_price")
@router.post("/search_by_feature")
@router.post("/third-dropdown")
@router.post("/car_feature_comparison")
def api_dispatch(data: DispatchRequest):
    vehicle_type = data.vehicle_type
    match data.module:
        case "menu1":
            match data.action:
                case "cars":
                    try:
                        return get_full_data(data.segment, data.min_price, data.max_price, vehicle_type)
                    except Exception as e:
                        print("ERROR IN /cars:", str(e))
                        return JSONResponse(status_code=500, content={"error": str(e)})
        
        case "menu4":
            match data.action:
                case "logic":
                    return menu4_logic(data.category, data.feature, data.feature_value, vehicle_type, data.fuel_type)
                case "feature_values":
                    return get_feature_values(data.category, data.feature, vehicle_type)
                case "all_features":
                    return menu4_get_all_features(vehicle_type)
        
        case "tab3":
            match data.action:
                case "cars":
                    return get_cars(data.segment, vehicle_type)
                case "features":
                    return tab3_get_features(data.segment, vehicle_type)
        
        case "digital_lab":
            match data.action:
                case "competitor-variants":
                    return get_competitor_variants(data.model_id)

        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid module or action"})

    return JSONResponse(status_code=400, content={"error": "Action not handled"})

@router.post("/simulate")
def run_simulate(payload: SimulatePayload):
    return simulate(payload)

@router.post("/features")
def fetch_features(data: FeaturesRequest):
    return simulator_get_all_features(data.tata_model_id, data.comp_variant_id)

@router.post("/save")
def save_sim(payload: SaveSimulationPayload):
    return save_simulation(payload)

# Digital Laboratory: New Model Concept Endpoints
@router.post("/digital-lab/segments")
def api_digital_lab_segments(data: Optional[DigitalLabSegmentsRequest] = None):
    v_type = data.vehicle_type if data else "ICE"
    return {"status": "success", "segments": get_all_segments(v_type)}

@router.post("/digital-lab/competitor-models")
def api_digital_lab_competitor_models(data: Optional[DigitalLabCompetitorModelsRequest] = None):
    v_type = data.vehicle_type if data else "ICE"
    seg = data.segment if data else None
    return {"status": "success", "models": get_all_competitor_models(vehicle_type=v_type, segment=seg)}

@router.post("/digital-lab/tata-features")
def api_digital_lab_tata_features(data: Optional[DigitalLabTataFeaturesRequest] = None):
    v_type = data.vehicle_type if data else "ICE"
    tmpl_id = data.template_model_id if data else None
    if tmpl_id and int(tmpl_id) > 0:
        feats = get_tata_features(int(tmpl_id))
    else:
        feats = get_tata_master_features(vehicle_type=v_type)
    return {"status": "success", "features": feats}

@router.post("/digital-lab/new-model-features")
def api_digital_lab_new_model_features(data: DigitalLabNewModelFeaturesRequest):
    return get_new_model_features(
        comp_variant_id=data.competitor_variant_id,
        vehicle_type=data.vehicle_type or "ICE",
        template_model_id=data.template_model_id
    )

# ================= TAB 4: MARKET POSITIONING ENDPOINTS ================= #

@router.post("/tata-model")
@router.post("/tata-variant")
@router.post("/oem-one")
@router.post("/oem-one-model")
@router.post("/oem-one-variant")
@router.post("/oem-two")
@router.post("/oem-two-model")
@router.post("/oem-two-variant")
def market_positioning_dropdowns(data: DispatchRequest, request: Request):
    vehicle_type = data.vehicle_type
    api = get_comparator(vehicle_type)
    path = request.url.path

    match path:
        case "/tata-model":
            return api.list_models("TATA")
        case "/tata-variant":
            return api.list_variants("TATA", data.model)
        case "/oem-one" | "/oem-two":
            return sorted(api.list_oems())
        case "/oem-one-model" | "/oem-two-model":
            return api.list_models(data.oem)
        case "/oem-one-variant" | "/oem-two-variant":
            return api.list_variants(data.oem, data.model)
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid market endpoint"})


@router.post("/smart-model-to-model-analyzer")
async def smart_analyzer(request: Request):
    body = await request.json()

    # If body contains 'module', it's a dispatch-style call (prices, variants)
    if "module" in body:
        data = DispatchRequest(**body)
        vehicle_type = data.vehicle_type
        api = get_comparator(vehicle_type)

        match data.action:
            case "prices":
                if not data.oem or not data.model:
                    return JSONResponse(status_code=400, content={"error": "oem and model params required"})
                prices = api.get_variant_prices(data.oem, data.model)
                pr = api.get_price_range(data.oem, data.model)
                return {"variant_prices": prices, "price_range": pr}
            case "variants":
                if not data.oem or not data.model:
                    return JSONResponse(status_code=400, content={"error": "oem and model params required"})
                return api.list_variants(data.oem, data.model)
            case _:
                return JSONResponse(status_code=400, content={"error": "Invalid action"})

    # Compare call — also includes price data for each car in a single response
    compare_data = CompareRequest(**body)
    try:
        vehicle_type = compare_data.vehicle_type
        api = get_comparator(vehicle_type)
        result = api.compare(
            tata_model=compare_data.tata_model,
            tata_variant=compare_data.tata_variant,
            rival1_model=compare_data.rival1_model,
            rival1_variant=compare_data.rival1_variant,
            rival2_model=compare_data.rival2_model,
            rival2_variant=compare_data.rival2_variant,
            hide_common=compare_data.hide_common,
            rival1_oem=compare_data.rival1_oem,
            rival2_oem=compare_data.rival2_oem
        )
        result.pop("profiles", None)

        # Fetch price data for each car in the scorecard
        price_data = []
        for sc in result.get("scorecard", []):
            try:
                pr = api.get_price_range(sc["oem"], sc["model"])
                price_data.append({"price_range": pr})
            except Exception:
                price_data.append({})
        result["price_data"] = price_data

        return result
    except ValueError as e:
        return JSONResponse(status_code=400, content={"error": str(e)})
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Internal error: {e}"})


# ============================================================================
# FEATURE TREND ANALYSIS SCHEMAS & ENDPOINTS
# ============================================================================

class FTModelsRequest(BaseModel):
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"


class FTCategoriesRequest(BaseModel):
    model_name: Optional[str] = None
    segment: Optional[str] = None
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"


class FTModelDataRequest(BaseModel):
    model_name: str
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"
    category: Optional[str] = None
    variant_filter: Optional[dict] = None


class FTSegmentsRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"


class FTSegmentDataRequest(BaseModel):
    segment: Optional[str] = None
    segment_name: Optional[str] = None
    segment_id: Optional[int] = None
    vehicle_type: Optional[str] = "ICE"
    category: Optional[str] = None
    variant_filter: Optional[dict] = None


class FTPriceModelsRequest(BaseModel):
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"


class FTPriceModelDataRequest(BaseModel):
    model_name: str
    company: Optional[str] = "TATA"
    vehicle_type: Optional[str] = "ICE"
    fuel: Optional[str] = None
    transmission: Optional[str] = None


class FTPriceSegmentsRequest(BaseModel):
    vehicle_type: Optional[str] = "ICE"


class FTPriceSegmentDataRequest(BaseModel):
    segment: Optional[str] = None
    segment_name: Optional[str] = None
    vehicle_type: Optional[str] = "ICE"


@router.post("/feature-trends/models")
def api_ft_models(req: Optional[FTModelsRequest] = None):
    try:
        company = req.company if req and req.company else "TATA"
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        models = ft_get_available_models(company=company, vehicle_type=vehicle_type)
        return {
            "status": "success",
            "company": company,
            "vehicle_type": vehicle_type,
            "models": models
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/feature-trends/categories")
def api_ft_categories(req: Optional[FTCategoriesRequest] = None):
    try:
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        model_name = req.model_name if req else None
        segment = req.segment if req else None

        if model_name:
            company = req.company if req and req.company else "TATA"
            categories = ft_get_categories_for_model(
                model_name=model_name,
                company=company,
                vehicle_type=vehicle_type
            )
            return {
                "status": "success",
                "model_name": model_name,
                "categories": categories
            }
        else:
            categories = ft_get_feature_categories(vehicle_type=vehicle_type, segment=segment)
            return {
                "status": "success",
                "segment": segment,
                "vehicle_type": vehicle_type,
                "categories": categories
            }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/feature-trend-model-analyzer")
@router.post("/feature-trends/model-data")
def api_ft_model_data(req: FTModelDataRequest):
    try:
        result = ft_compute_model_progression(
            model_name=req.model_name,
            company=req.company,
            vehicle_type=req.vehicle_type,
            category_filter=req.category,
            variant_name_filter=req.variant_filter
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {
            "status": "success",
            "data": result
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/feature-trends/segments")
def api_ft_segments(req: Optional[FTSegmentsRequest] = None):
    try:
        v_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        segments = ft_get_available_segments(vehicle_type=v_type)
        return {
            "status": "success",
            "segments": segments
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/feature-trend-segment-analyzer")
@router.post("/feature-trends/data")
def api_ft_segment_data(req: FTSegmentDataRequest):
    try:
        seg_name = req.segment or req.segment_name
        if not seg_name:
            return JSONResponse(status_code=400, content={"error": "segment or segment_name is required"})
        result = ft_compute_segment_trends(
            segment_name=seg_name,
            vehicle_type=req.vehicle_type or "ICE",
            category_filter=req.category
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {
            "status": "success",
            "data": result
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/price-trends/models")
def api_ft_price_models(req: Optional[FTPriceModelsRequest] = None):
    try:
        company = req.company if req and req.company else "TATA"
        vehicle_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        models = ft_get_available_price_models(company=company, vehicle_type=vehicle_type)
        return {
            "status": "success",
            "company": company,
            "vehicle_type": vehicle_type,
            "models": models
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/price-trends/model-data")
def api_ft_price_model_data(req: FTPriceModelDataRequest):
    try:
        result = ft_compute_model_price_progression(
            model_name=req.model_name,
            company=req.company or "TATA",
            vehicle_type=req.vehicle_type or "ICE",
            fuel_filter=req.fuel,
            transmission_filter=req.transmission
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {
            "status": "success",
            "data": result
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/price-trends/segments")
def api_ft_price_segments(req: Optional[FTPriceSegmentsRequest] = None):
    try:
        v_type = req.vehicle_type if req and req.vehicle_type else "ICE"
        segments = ft_get_available_price_segments(vehicle_type=v_type)
        return {
            "status": "success",
            "segments": segments
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.post("/price-trends/segment-data")
def api_ft_price_segment_data(req: FTPriceSegmentDataRequest):
    try:
        seg_name = req.segment or req.segment_name
        if not seg_name:
            return JSONResponse(status_code=400, content={"error": "segment or segment_name is required"})
        result = ft_compute_segment_price_trends(
            segment_name=seg_name,
            vehicle_type=req.vehicle_type or "ICE"
        )
        if "error" in result:
            return {"status": "error", "message": result["error"], "data": result}
        return {
            "status": "success",
            "data": result
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


