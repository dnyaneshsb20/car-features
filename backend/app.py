#APP.PY
from typing import Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi.responses import JSONResponse
from car_service import get_price_ranges_for_segment, get_segments, get_full_data
from menu4_service import menu4_logic, get_categories, get_features
from tab3_service import get_segments as tab3_segments
from tab3_service import get_cars, get_features as tab3_get_features
from urllib.parse import unquote
import os
from car_comparator_backend import CarComparatorBackend

print("APP STARTED")
app = FastAPI()

# Initialize comparator engine
ICE_FEATURES_PATH = os.path.join(os.path.dirname(__file__), "Variant_Features_ICE.xlsx")
EV_FEATURES_PATH = os.path.join(os.path.dirname(__file__), "Variant_Features_EV.xlsx")
PRICING_PATH = "" # Inlined in features

comparator_ice = CarComparatorBackend(ICE_FEATURES_PATH, PRICING_PATH)
comparator_ev = CarComparatorBackend(EV_FEATURES_PATH, PRICING_PATH)

try:
    from ml_scoring import MLScoringEngine
    print("Training ML scoring engine for ICE Market Positioning...")
    ml_engine_ice = MLScoringEngine(comparator_ice)
    ml_engine_ice.attach(comparator_ice)
    print("ICE ML Engine attached successfully.")
except Exception as e:
    print(f"ICE ML engine failed to load ({e}), falling back to hand-coded rules.")

try:
    from ml_scoring import MLScoringEngine
    print("Training ML scoring engine for EV Market Positioning...")
    ml_engine_ev = MLScoringEngine(comparator_ev)
    ml_engine_ev.attach(comparator_ev)
    print("EV ML Engine attached successfully.")
except Exception as e:
    print(f"EV ML engine failed to load ({e}), falling back to hand-coded rules.")

def get_comparator(vehicle_type="ICE"):
    return comparator_ice if vehicle_type == "ICE" else comparator_ev

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://localhost:5173",
        "https://features-comparison-ui.vercel.app",
        "https://car-features.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
    rival1_model: str
    rival1_variant: str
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
    segment: Optional[str] = None
    min_price: Optional[float] = None
    max_price: Optional[float] = None
    oem: Optional[str] = None
    model: Optional[str] = None

class FirstDropdownRequest(BaseModel):
    type: str # 'segment', 'category', 'oem', or 'tab3-segment'
    vehicle_type: str = "ICE"

class SecondDropdownRequest(BaseModel):
    type: str # 'segment', 'category', or 'oem'
    type_name: str
    vehicle_type: str = "ICE"

# ================= ROUTES ================= #

@app.get("/")
def home():
    return {"message": "API Running 🚗"}


@app.post("/first-dropdown")
def first_dropdown(data: FirstDropdownRequest):
    vehicle_type = data.vehicle_type
    match data.type:
        case "segment":
            return get_segments(vehicle_type)
        case "category":
            return get_categories(vehicle_type)
        case "oem":
            api = get_comparator(vehicle_type)
            return api.list_oems()
        case "tab3-segment":
            return tab3_segments(vehicle_type)
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid type"})

@app.post("/second-dropdown")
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
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid type"})

@app.post("/search_by_segment_price")
@app.post("/search_by_feature")
@app.post("/car_feature_comparison")
@app.post("/smrt_model_analyzer")
@app.post("/api/dispatch")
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
                    return menu4_logic(data.category, data.feature, vehicle_type)
        
        case "tab3":
            match data.action:
                case "cars":
                    return get_cars(data.segment, vehicle_type)
                case "features":
                    return tab3_get_features(data.segment, vehicle_type)
        
        case "market":
            api = get_comparator(vehicle_type)
            match data.action:
                case "variants":
                    if not data.oem or not data.model:
                        return JSONResponse(status_code=400, content={"error": "oem and model params required"})
                    return api.list_variants(data.oem, data.model)
                case "prices":
                    if not data.oem or not data.model:
                        return JSONResponse(status_code=400, content={"error": "oem and model params required"})
                    prices = api.get_variant_prices(data.oem, data.model)
                    pr = api.get_price_range(data.oem, data.model)
                    return {"variant_prices": prices, "price_range": pr}
                case "ml_info":
                    if hasattr(api, "_ml_summary"):
                        return api._ml_summary
                    return {"enabled": False}
        
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid module or action"})

    return JSONResponse(status_code=400, content={"error": "Action not handled"})

@app.post("/market/compare")
def market_compare(data: CompareRequest):
    try:
        vehicle_type = data.vehicle_type
        api = get_comparator(vehicle_type)
        result = api.compare(
            tata_model=data.tata_model,
            tata_variant=data.tata_variant,
            rival1_model=data.rival1_model,
            rival1_variant=data.rival1_variant,
            rival2_model=data.rival2_model,
            rival2_variant=data.rival2_variant,
            hide_common=data.hide_common
        )
        result.pop("profiles", None)
        return result
    except ValueError as e:
        return JSONResponse(status_code=400, content={"error": str(e)})
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Internal error: {e}"})