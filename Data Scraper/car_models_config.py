"""
CAR MODELS AND SEGMENT CONFIGURATION (SINGLE SOURCE OF TRUTH)
=============================================================
Central configuration file for all vehicle models (ICE and EV) and their
canonical segments across both:
  1. Live Showroom Scraper (`car_scraper_production_mysql.py`)
  2. Historical / Discontinued Scraper (`historical_car_scraper.py`)

To add a new vehicle or update a segment classification:
  - Add the model name to `ICE_MODELS` or `EV_MODELS` below under the appropriate brand.
  - Add its segment to `MODEL_SEGMENT_MAPPING`.
Both the live and historical scrapers will automatically pick up the changes.
"""

import re
from typing import Dict, Set, Any

# ===========================================================================
# 1. ICE MODELS (INTERNAL COMBUSTION ENGINE)
# ===========================================================================
# Complete list of all ICE models tracked for live and historical analysis.
# Aliased as `COMPANY_MODELS` for 100% backward compatibility.

ICE_MODELS: Dict[str, Set[str]] = {
    "TATA": {
        "Punch", 
        "Nexon", 
        "Sierra", 
        "Altroz", 
        "Harrier", 
        "Safari", 
        "Tiago", 
        "Tigor", 
        "Curvv", 
        "Aeris"
    },
    "HYUNDAI": {
        "Exter", 
        "Venue", 
        "Creta", 
        "i20", 
        "i20 N Line", 
        "Alcazar", 
        "Grand i10 Nios", 
        "Grand i10", 
        "Aura", 
        "Xcent",
        "Bayon"
    },
    "MARUTI SUZUKI": {
        "Fronx", 
        "Brezza", 
        "Vitara Brezza", 
        "Grand Vitara", 
        "S-Cross", 
        "Baleno", 
        "Wagon R", 
        "Celerio", 
        "Swift", 
        "Dzire", 
        "Victoris"
    },
    "RENAULT": {
        "Kiger", 
        "Duster"
    },
    "NISSAN": {
        "Magnite", 
        "Tekton"
    },
    "TOYOTA": {
        "Urban Cruiser Taisor", 
        "Urban Cruiser Hyryder", 
        "Urban Cruiser", 
        "Glanza"
    },
    "KIA": {
        "Sonet", 
        "Seltos", 
        "Syros", 
        "Carens Clavis"
    },
    "MAHINDRA": {
        "3XO", 
        "XUV300", 
        "Scorpio-N", 
        "Scorpio", 
        "Scorpio Classic", 
        "XUV 7XO", 
        "XUV700", 
        "XUV500"
    },
    "SKODA": {
        "Kushaq", 
        "Kylaq"
    },
    "VOLKSWAGEN": {
        "Taigun"
    },
    "JEEP": {
        "Compass", 
        "Meridian"
    },
    "MG MOTOR": {
        "Hector Plus", 
        "Hector", 
        "Astor"
    },
    "HONDA": {
        "Amaze", 
        "Elevate", 
        "WR-V"
    },
    "CITROEN": {
        "Basalt", 
        "C5 Aircross"
    }
}

# Alias for backward compatibility with existing code
COMPANY_MODELS = ICE_MODELS


# ===========================================================================
# 2. EV MODELS (ELECTRIC VEHICLES)
# ===========================================================================
# Complete list of all electric vehicle models tracked for live and historical analysis.

EV_MODELS: Dict[str, Set[str]] = {
    "TATA": {
        "Punch.ev", 
        "Nexon.ev", 
        "Curvv.ev", 
        "Tiago.ev", 
        "Harrier.ev", 
        "Tigor.ev", 
        "Sierra.ev"
    },
    "CITROEN": {
        "ë-C3"
    },
    "MAHINDRA": {
        "XUV400 EV", 
        "XUV 3XO EV", 
        "BE 6", 
        "XEV 9e", 
        "XEV 9s"
    },
    "MG MOTOR": {
        "ZS EV", 
        "Windsor EV", 
        "Comet EV"
    },
    "HYUNDAI": {    
        "Creta Electric", 
        "Kona Electric"
    },
    "MARUTI SUZUKI": {
        "e Vitara"
    },
    "VINFAST": {
        "VF7", 
        "VF6"
    },
    "TOYOTA": {
        "Urban Cruiser Ebella"
    },
    "BYD": {
        "Atto 3", 
        "e6"
    },
    "KIA": {
        "Syros EV"
    }
}


# ===========================================================================
# 3. DISCONTINUED / HISTORICAL-ONLY MODELS
# ===========================================================================
# Models that have been permanently discontinued in India.
# The Live Showroom Scraper skips these to avoid contaminating live showroom tables,
# while the Historical Scraper scrapes their full historical lineage.

HISTORICAL_ONLY_MODELS: Set[str] = {
    "Grand i10", 
    "Xcent", 
    "Vitara Brezza", 
    "S-Cross", 
    "Urban Cruiser", 
    "XUV300", 
    "Scorpio", 
    "Scorpio Classic", 
    "XUV500", 
    "WR-V", 
    "Safari Storme", 
    "Hexa", 
    "e6", 
    "Kona Electric"
}

# Active live showroom models (computed automatically)
LIVE_ICE_MODELS: Dict[str, Set[str]] = {
    brand: {m for m in models if m not in HISTORICAL_ONLY_MODELS}
    for brand, models in ICE_MODELS.items()
}

LIVE_EV_MODELS: Dict[str, Set[str]] = {
    brand: {m for m in models if m not in HISTORICAL_ONLY_MODELS}
    for brand, models in EV_MODELS.items()
}


# ===========================================================================
# 4. CANONICAL MODEL TO SEGMENT MAPPING
# ===========================================================================
# Official management classification. Bypasses error-prone webpage text scraping
# and guarantees consistent segment classification across both scrapers and backend.

MODEL_SEGMENT_MAPPING: Dict[str, str] = {
    # 1. Sub compact SUV
    "Punch": "Sub compact SUV",
    "Punch.ev": "Sub compact SUV",
    "Exter": "Sub compact SUV",
    "Fronx": "Sub compact SUV",
    "Kiger": "Sub compact SUV",
    "Magnite": "Sub compact SUV",
    "Urban Cruiser Taisor": "Sub compact SUV",
    "Bayon": "Sub compact SUV",
    "ë-C3": "Sub compact SUV",
    "e-C3": "Sub compact SUV",
    "Citroën ë-C3": "Sub compact SUV",
    "Citroen e-C3": "Sub compact SUV",

    # 2. Compact SUV
    "Nexon": "Compact SUV",
    "Nexon.ev": "Compact SUV",
    "Brezza": "Compact SUV",
    "Vitara Brezza": "Compact SUV",
    "Venue": "Compact SUV",
    "Sonet": "Compact SUV",
    "3XO": "Compact SUV",
    "XUV 3XO": "Compact SUV",
    "Mahindra 3XO": "Compact SUV",
    "XUV300": "Compact SUV",
    "Urban Cruiser": "Compact SUV",
    "WR-V": "Compact SUV",
    "XUV 3XO EV": "Compact SUV",
    "XUV400 EV": "Compact SUV",
    "ZS EV": "Compact SUV",
    "Syros": "Compact SUV",
    "Syros EV": "Compact SUV",
    "Kylaq": "Compact SUV",

    # 3. Mid SUV
    "Sierra": "Mid SUV",
    "Sierra.ev": "Mid SUV",
    "Curvv": "Mid SUV",
    "Curvv.ev": "Mid SUV",
    "Creta": "Mid SUV",
    "Creta Electric": "Mid SUV",
    "Seltos": "Mid SUV",
    "Kushaq": "Mid SUV",
    "Taigun": "Mid SUV",
    "Grand Vitara": "Mid SUV",
    "S-Cross": "Mid SUV",
    "e Vitara": "Mid SUV",
    "Victoris": "Mid SUV",
    "Urban Cruiser Hyryder": "Mid SUV",
    "Urban Cruiser Ebella": "Mid SUV",
    "Elevate": "Mid SUV",
    "Astor": "Mid SUV",
    "Windsor EV": "Mid SUV",
    "Basalt": "Mid SUV",
    "Duster": "Mid SUV",
    "BE 6": "Mid SUV",
    "Kona Electric": "Mid SUV",
    "VF6": "Mid SUV",
    "Tekton": "Mid SUV",

    # 4. High SUV
    "Harrier": "High SUV",
    "Harrier.ev": "High SUV",
    "Safari": "High SUV",
    "Safari Storme": "High SUV",
    "Hexa": "High SUV",
    "XUV700": "High SUV",
    "XUV500": "High SUV",
    "Scorpio-N": "High SUV",
    "Scorpio": "High SUV",
    "Scorpio Classic": "High SUV",
    "XUV 7XO": "High SUV",
    "XEV 9e": "High SUV",
    "XEV 9s": "High SUV",
    "Hector": "High SUV",
    "Hector Plus": "High SUV",
    "Compass": "High SUV",
    "Meridian": "High SUV",
    "Tucson": "High SUV",
    "Alcazar": "High SUV",
    "VF7": "High SUV",
    "Atto 3": "High SUV",
    "e6": "High SUV",
    "C5 Aircross": "High SUV",
    "Carens Clavis": "High SUV",

    # 5. Mid Hatch
    "Tiago": "Mid Hatch",
    "Tiago.ev": "Mid Hatch",
    "Altroz": "Mid Hatch",
    "Swift": "Mid Hatch",
    "Baleno": "Mid Hatch",
    "Wagon R": "Mid Hatch",
    "Celerio": "Mid Hatch",
    "Grand i10 Nios": "Mid Hatch",
    "Grand i10": "Mid Hatch",
    "i20": "Mid Hatch",
    "i20 N Line": "Mid Hatch",
    "Glanza": "Mid Hatch",
    "Comet EV": "Mid Hatch",

    # 6. Entry Sedan
    "Tigor": "Entry Sedan",
    "Tigor.ev": "Entry Sedan",
    "Aeris": "Entry Sedan",
    "Dzire": "Entry Sedan",
    "Aura": "Entry Sedan",
    "Xcent": "Entry Sedan",
    "Amaze": "Entry Sedan"
}


# ===========================================================================
# 5. SEGMENT RESOLVER HELPER FUNCTION
# ===========================================================================

def get_segment_for_model(model_name: str, default: str = "Mid SUV") -> str:
    """
    Returns the canonical business segment for a model name.
    Performs exact match, case-insensitive match, and brand-prefix stripping.
    """
    if not model_name:
        return default
        
    clean_name = model_name.strip()
    if clean_name in MODEL_SEGMENT_MAPPING:
        return MODEL_SEGMENT_MAPPING[clean_name]

    # Case-insensitive lookup
    lower_name = clean_name.lower()
    for k, v in MODEL_SEGMENT_MAPPING.items():
        if k.lower() == lower_name:
            return v

    # Strip brand prefixes (e.g. 'Tata Nexon' -> 'Nexon', 'Hyundai Creta' -> 'Creta')
    stripped = re.sub(
        r'^(Tata|Maruti Suzuki|Maruti|Hyundai|Renault|Nissan|Toyota|Kia|Mahindra|Skoda|Volkswagen|Jeep|MG Motor|MG|Citroën|Citroen|VinFast|BYD|Honda)\s+',
        '',
        clean_name,
        flags=re.IGNORECASE
    ).strip()
    if stripped in MODEL_SEGMENT_MAPPING:
        return MODEL_SEGMENT_MAPPING[stripped]
        
    for k, v in MODEL_SEGMENT_MAPPING.items():
        if k.lower() == stripped.lower():
            return v

    return default
