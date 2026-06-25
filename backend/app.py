#APP.PY
from typing import Optional
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi.responses import JSONResponse
from PricePoint import get_price_ranges_for_segment, get_segments, get_full_data
from MinimumPriceFeature import menu4_logic, get_categories, get_features, get_feature_values
from FeaturePriceBucket import get_segments as tab3_segments
from FeaturePriceBucket import get_cars, get_features as tab3_get_features
from urllib.parse import unquote
import os
from MarketPositioning import CarComparatorBackend
from CompetitiveGap import get_all_alerts
from VariantSimulator import get_simulator_init, run_simulation, run_simulation_v2

print("APP STARTED")
app = FastAPI()

# Initialize comparator engine
comparator_ice = CarComparatorBackend("ICE")
comparator_ev = CarComparatorBackend("EV")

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
        "http://localhost:5173",
        "https://car-features.vercel.app",
        "https://tml-az-dev-pvops-psai-fe-app.azurewebsites.net"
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
    feature_value: Optional[str] = None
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

class SimulatorInitRequest(BaseModel):
    vehicle_type: str = "ICE"
    tata_model: str
    tata_variant: str = ""

class SimulateVariantRequest(BaseModel):
    vehicle_type: str = "ICE"
    tata_model: str
    tata_variant: str = ""
    rival_oem: str
    rival_model: str
    rival_variant: str
    added_features: list[str] = []
    removed_features: list[str] = []
    feature_value_overrides: dict = {}
    target_price: Optional[float] = None

class SimulateVariantV2Request(BaseModel):
    vehicle_type: str = "ICE"
    tata_model: str
    tata_variant: str = ""
    rival_oem: str
    rival_model: str
    rival_variant: str
    added_features: list[str] = []
    removed_features: list[str] = []
    feature_value_overrides: dict = {}
    target_price: Optional[float] = None
    variant_name: str = "My Variant"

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

@app.post("/market-alerts")
def market_alerts(data: DispatchRequest):
    vehicle_type = data.vehicle_type
    try:
        from CompetitiveGap import get_all_alerts
        alerts = get_all_alerts(vehicle_type)
        return {"alerts": alerts}
    except Exception as e:
        print(f"Error in /market-alerts: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.post("/simulator-init")
def simulator_init(request: SimulatorInitRequest):
    try:
        return get_simulator_init(request.vehicle_type, request.tata_model, request.tata_variant)
    except Exception as e:
        print(f"Error in /simulator-init: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.post("/simulate-variant")
def simulate_variant_endpoint(request: SimulateVariantRequest):
    try:
        return run_simulation(
            request.vehicle_type,
            request.tata_model,
            request.tata_variant,
            request.rival_oem,
            request.rival_model,
            request.rival_variant,
            request.added_features,
            request.removed_features,
            request.feature_value_overrides,
            request.target_price
        )
    except Exception as e:
        print(f"Error in /simulate-variant: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.post("/simulate-variant-v2")
def simulate_variant_v2_endpoint(request: SimulateVariantV2Request):
    try:
        return run_simulation_v2(
            request.vehicle_type,
            request.tata_model,
            request.tata_variant,
            request.rival_oem,
            request.rival_model,
            request.rival_variant,
            request.added_features,
            request.removed_features,
            request.feature_value_overrides,
            request.target_price,
            request.variant_name
        )
    except Exception as e:
        print(f"Error in /simulate-variant-v2: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.post("/search_by_segment_price")
@app.post("/search_by_feature")
@app.post("/third-dropdown")
@app.post("/car_feature_comparison")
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
                    return menu4_logic(data.category, data.feature, data.feature_value, vehicle_type)
                case "feature_values":
                    return get_feature_values(data.category, data.feature, vehicle_type)
        
        case "tab3":
            match data.action:
                case "cars":
                    return get_cars(data.segment, vehicle_type)
                case "features":
                    return tab3_get_features(data.segment, vehicle_type)
        
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid module or action"})

    return JSONResponse(status_code=400, content={"error": "Action not handled"})

# ================= TAB 4: MARKET POSITIONING ENDPOINTS ================= #

@app.post("/tata-model")
@app.post("/tata-variant")
@app.post("/oem-one")
@app.post("/oem-one-model")
@app.post("/oem-one-variant")
@app.post("/oem-two")
@app.post("/oem-two-model")
@app.post("/oem-two-variant")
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
            return [o for o in api.list_oems() if o != "TATA"]
        case "/oem-one-model" | "/oem-two-model":
            return api.list_models(data.oem)
        case "/oem-one-variant" | "/oem-two-variant":
            return api.list_variants(data.oem, data.model)
        case _:
            return JSONResponse(status_code=400, content={"error": "Invalid market endpoint"})


@app.post("/smart-model-to-model-analyzer")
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
            hide_common=compare_data.hide_common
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
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Internal error: {e}"})