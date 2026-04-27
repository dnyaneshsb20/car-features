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
FEATURES_PATH = os.path.join(os.path.dirname(__file__), "Variant_Features_ICE.xlsx")
PRICING_PATH = "" # Inlined in features
comparator_api = CarComparatorBackend(FEATURES_PATH, PRICING_PATH)
try:
    from ml_scoring import MLScoringEngine
    print("Training ML scoring engine for Market Positioning...")
    ml_engine = MLScoringEngine(comparator_api)
    ml_engine.attach(comparator_api)
    print("ML Engine attached successfully.")
except Exception as e:
    print(f"ML engine failed to load ({e}), falling back to hand-coded rules.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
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

# ================= ROUTES ================= #

@app.get("/")
def home():
    return {"message": "API Running 🚗"}


# -------- MENU 1 -------- #
@app.get("/segments")
def segments():
    return get_segments()


@app.get("/price-ranges")
def get_ranges(segment: str):
    return get_price_ranges_for_segment(segment)

@app.post("/cars")
def cars(data: CarRequest):
    try:
        return get_full_data(data.segment, data.min_price, data.max_price)
    except Exception as e:
        print("❌ ERROR IN /cars:", str(e))
        return JSONResponse(
            status_code=500,
            content={"error": str(e)}
        )


# -------- MENU 4 -------- #
@app.get("/menu4/categories")
def menu4_categories():
    return get_categories()


@app.post("/menu4/features")
def menu4_features(data: FeatureRequest):
    return get_features(data.category)


@app.post("/menu4")
def menu4(data: Menu4Request):
    return menu4_logic(data.category, data.feature)

# -------- TAB 3 -------- #

@app.get("/tab3/segments")
def tab3_get_segments():
    return tab3_segments()


@app.get("/tab3/cars")
def tab3_get_cars(segment: str):
    return get_cars(segment)


@app.get("/tab3/features")
def tab3_get_features_api(segment: str):
    return tab3_get_features(segment)

# -------- MARKET POSITIONING -------- #

@app.get("/market/oems")
def market_oems():
    return comparator_api.list_oems()

@app.get("/market/models")
def market_models(oem: str):
    if not oem:
        return JSONResponse(status_code=400, content={"error": "oem param required"})
    return comparator_api.list_models(oem)

@app.get("/market/variants")
def market_variants(oem: str, model: str):
    if not oem or not model:
        return JSONResponse(status_code=400, content={"error": "oem and model params required"})
    return comparator_api.list_variants(oem, model)

@app.get("/market/prices")
def market_prices(oem: str, model: str):
    if not oem or not model:
        return JSONResponse(status_code=400, content={"error": "oem and model params required"})
    prices = comparator_api.get_variant_prices(oem, model)
    pr = comparator_api.get_price_range(oem, model)
    return {"variant_prices": prices, "price_range": pr}

@app.get("/market/ml_info")
def market_ml_info():
    if hasattr(comparator_api, "_ml_summary"):
        return comparator_api._ml_summary
    return {"enabled": False}

@app.post("/market/compare")
def market_compare(data: CompareRequest):
    try:
        result = comparator_api.compare(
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