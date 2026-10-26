"""
Digital Laboratory - Variant Simulator Backend
================================================
Single file: FastAPI router, all routes, MySQL queries, scoring logic.
Reuses the same DB connection pattern and scoring engine from MarketPositioning.py.
"""

from __future__ import annotations

from db_utils import get_db_connection
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from MarketPositioning import (
    CarComparatorBackend,
    ScoringEngine,
    CATEGORY_WEIGHTS,
    CATEGORY_DISPLAY,
    CATEGORY_ORDER,
    FEATURE_IMPORTANCE,
    DEDUP_GROUPS,
    _DEDUP_RANK,
)

# -----------------------------------------------------------------------------
# OPTIMIZATION NOTE:
# Previously, lines below loaded both ICE & EV datasets (150,000+ rows) synchronously
# on import, causing a 2.3s startup delay.
# In brand_intelligence_main_router.py, CarComparatorBackend("ICE") is initialized anyway and populates _scarcity.
# If running standalone, _ensure_scarcity() will populate it lazily when simulate() is called.
#
# Original code preserved below (commented for instant startup):
# try:
#     _ice_backend = CarComparatorBackend("ICE")
#     _ev_backend  = CarComparatorBackend("EV")
# except Exception:
#     pass
# -----------------------------------------------------------------------------

def _ensure_scarcity():
    """Lazily ensure ScoringEngine._scarcity is built if not already initialized."""
    if not ScoringEngine._scarcity:
        try:
            CarComparatorBackend("ICE")
        except Exception:
            pass





# -----------------------------------------------------------------------------
# Pydantic Models
# -----------------------------------------------------------------------------

class SimulatePayload(BaseModel):
    tata_model_id: int
    competitor_variant_id: int
    custom_features: dict
    variant_name: str
    variant_price: float

class SaveSimulationPayload(BaseModel):
    tata_model_id: int
    competitor_variant_id: int
    variant_name: str
    variant_price: float
    tata_score: int
    competitor_score: int


# -----------------------------------------------------------------------------
# Scoring helpers
# -----------------------------------------------------------------------------

def _feat_weight(cat: str, feat: str) -> float:
    fk = feat.lower().strip()
    imp = FEATURE_IMPORTANCE.get(fk)
    scar = ScoringEngine._scarcity.get((cat, feat), 1.0)
    if imp is None:
        return scar
    return round(0.6 * imp + 0.4 * scar, 3)


def _dedup_ok(feat: str, variant_avail: dict) -> bool:
    fk = feat.lower().strip()
    if fk not in _DEDUP_RANK:
        return True
    my_rank, group = _DEDUP_RANK[fk]
    lower_avail = {k.lower().strip(): v for k, v in variant_avail.items()}
    for better in group[:my_rank]:
        if lower_avail.get(better.lower().strip(), False):
            return False
    return True


def compute_score(features_by_category: dict) -> tuple[int, dict[str, int]]:
    cat_scores: dict[str, int] = {}
    for norm_cat, cat_weight in CATEGORY_WEIGHTS.items():
        display = CATEGORY_DISPLAY.get(norm_cat, norm_cat)
        feats = features_by_category.get(norm_cat, {})
        if not feats:
            cat_scores[display] = 0
            continue
        total_w = 0.0
        earned_w = 0.0
        for feat, is_avail in feats.items():
            w = _feat_weight(norm_cat, feat)
            if not _dedup_ok(feat, feats):
                w = 0.0
            total_w += w
            if is_avail:
                earned_w += w
        cat_scores[display] = (round(earned_w / total_w * 100) if total_w > 0 else 0)
    overall = round(sum(
        cat_scores.get(CATEGORY_DISPLAY[c], 0) * w
        for c, w in CATEGORY_WEIGHTS.items()
    ))
    return overall, cat_scores


def compute_price_score(variant_price: float, min_price: float, max_price: float) -> int:
    """
    Score how competitively priced a variant is within its model's price range.
    Cheaper = higher score.  Range: 0–100.

    If the model has only one variant (min == max), return 100 (no range to compare).
    """
    if min_price is None or max_price is None or variant_price is None:
        return 0
    price_range = float(max_price) - float(min_price)
    if price_range <= 0:
        return 100  # single-variant model, treat as best price
    ratio = (float(variant_price) - float(min_price)) / price_range
    ratio = max(0.0, min(1.0, ratio))  # clamp between 0 and 1
    return round((1 - ratio) * 100)


def _normalise_feature_value(val) -> object:
    if val is None:
        return False
    val_str = str(val).strip()
    val_lower = val_str.lower()
    temp = val_lower.replace("?", "yes").replace("?", "yes").replace("?", "no").replace("x", "no")
    if temp in ["no", "not available", "n", "0"]:
        return False
    elif temp in ["yes", "available", "y", "1", "standard", "s"]:
        return True
    else:
        return val_str


# -----------------------------------------------------------------------------
# Routes
# -----------------------------------------------------------------------------

ICE_MAPPING = {
    "Punch": ["Exter", "Fronx", "Kiger", "Magnite", "Urban Cruiser Taisor"],
    "Nexon": ["Brezza", "Venue", "Sonet", "3XO"],
    "Curvv": ["Creta", "Seltos", "Grand Vitara", "Urban Cruiser Hyryder", "Elevate", "Kushaq", "Taigun", "Astor", "Victoris"],
    "Sierra": ["Duster", "Seltos", "Creta", "Kushaq", "Taigun", "Grand Vitara", "Urban Cruiser Hyryder", "Victoris"],
    "Altroz": ["Baleno", "i20", "i20 N Line", "Glanza"],
    "Harrier": ["XUV700", "Scorpio-N", "Compass", "Tucson"],
    "Safari": ["Alcazar", "Hector Plus", "XUV 7XO", "Scorpio-N"],
    "Tiago": ["Wagon R", "Grand i10 Nios", "Celerio", "Swift"],
    "Tigor": ["Dzire", "Aura", "Amaze"],
    "Aeris": ["Dzire", "Aura", "Amaze"]
}

EV_MAPPING = {
    "Punch.ev": ["ë-C3", "e-C3", "C3"],
    "Nexon.ev": ["XUV400", "ZS EV", "XUV 3XO"],
    "Curvv.ev": ["BE 6", "Kona Electric", "Windsor EV", "e Vitara", "Creta Electric"],
    "Sierra.ev": ["BE 6", "Creta Electric", "e Vitara", "Urban Cruiser Ebella", "ZS EV", "VF6"],
    "Tiago.ev": ["Comet EV"],
    "Harrier.ev": ["XEV 9e", "VF7", "Atto 3"],
    "Tigor.ev": []
}

def get_tata_models(vehicle_type: str):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT m.model_id AS id, m.model_name AS name,
                   MIN(v.price_lakhs) AS min_price, MAX(v.price_lakhs) AS max_price
            FROM car_models m
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            LEFT JOIN variants v ON m.model_id = v.model_id
            WHERE UPPER(c.company_name) = 'TATA' AND UPPER(vt.type_name) = UPPER(?)
            GROUP BY m.model_id, m.model_name
            ORDER BY m.model_name
        """, (vehicle_type,))
        models = cursor.fetchall()
        
        filtered_models = []
        for m in models:
            tata_lower = m["name"].strip().lower()
            mapping = EV_MAPPING if tata_lower.endswith(".ev") else ICE_MAPPING
            has_competitor = False
            for key, comps in mapping.items():
                if key.lower() in tata_lower and len(comps) > 0:
                    has_competitor = True
                    break
            if has_competitor:
                filtered_models.append(m)

        cursor.close()
        conn.close()
        return filtered_models
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_competitor_models(tata_model_name: str):
    try:
        tata_lower = tata_model_name.strip().lower()
        mapping = EV_MAPPING if tata_lower.endswith(".ev") else ICE_MAPPING
        allowed_competitors = []
        for key, comps in mapping.items():
            if key.lower() in tata_lower:
                allowed_competitors = comps
                break
        if not allowed_competitors:
            return []
        v_type = "EV" if tata_lower.endswith(".ev") else "ICE"
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT m.model_id AS id, m.model_name AS name, c.company_name AS brand
            FROM car_models m
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE UPPER(c.company_name) != 'TATA' AND UPPER(vt.type_name) = UPPER(?)
            ORDER BY c.company_name, m.model_name
        """, (v_type,))
        all_models = cursor.fetchall()
        cursor.close()
        conn.close()
        filtered_models = []
        for m in all_models:
            m_name_lower = m['name'].lower()
            for comp in allowed_competitors:
                if comp.lower() in m_name_lower:
                    filtered_models.append(m)
                    break
        return filtered_models
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_competitor_variants(model_id: int):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT variant_id AS id, variant_name AS name, price_lakhs
            FROM variants WHERE model_id = ? ORDER BY price_lakhs
        """, (model_id,))
        variants = cursor.fetchall()
        cursor.close()
        conn.close()
        for v in variants:
            if v.get('price_lakhs') is not None:
                v['price_lakhs'] = float(v['price_lakhs'])
        return variants
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_tata_features(model_id: int):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT variant_id, variant_name, price_lakhs
            FROM variants WHERE model_id = ? ORDER BY price_lakhs ASC
        """, (model_id,))
        variants = cursor.fetchall()
        if not variants:
            cursor.close()
            conn.close()
            return []
        base_variant_id = variants[0]['variant_id']
        top_variant_id = variants[-1]['variant_id']
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE vf.variant_id = ?
        """, (top_variant_id,))
        top_features = cursor.fetchall()
        cursor.execute("""
            SELECT f.feature_name, vf.feature_value
            FROM variant_features vf JOIN features f ON vf.feature_id = f.feature_id
            WHERE vf.variant_id = ?
        """, (base_variant_id,))
        base_features_raw = cursor.fetchall()
        base_feature_set = set()
        for bf in base_features_raw:
            val = _normalise_feature_value(bf['feature_value'])
            if val:
                base_feature_set.add(bf['feature_name'])
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            WHERE v.model_id = ?
        """, (model_id,))
        all_values_raw = cursor.fetchall()
        feature_options: dict[tuple[str, str], set] = {}
        for row in all_values_raw:
            val = _normalise_feature_value(row['feature_value'])
            if isinstance(val, str) and val:
                cat = row['category'].strip().lower()
                feature_options.setdefault((row['feature_name'], cat), set()).add(val)
        cursor.close()
        conn.close()
        result = []
        for feat in top_features:
            raw_val = _normalise_feature_value(feat['feature_value'])
            is_bool = isinstance(raw_val, bool)
            cat = feat['category'].strip().lower()
            options = sorted(feature_options.get((feat['feature_name'], cat), set()))
            result.append({
                'feature_name': feat['feature_name'],
                'category': cat,
                'feature_type': 'boolean' if is_bool else 'value',
                'feature_value': raw_val,
                'is_in_base': feat['feature_name'] in base_feature_set,
                'options': options if not is_bool else [],
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_competitor_features(variant_id: int):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE vf.variant_id = ?
        """, (variant_id,))
        features = cursor.fetchall()
        cursor.close()
        conn.close()
        result = []
        for feat in features:
            raw_val = _normalise_feature_value(feat['feature_value'])
            is_bool = isinstance(raw_val, bool)
            result.append({
                'feature_name': feat['feature_name'],
                'category': feat['category'].strip().lower(),
                'feature_type': 'boolean' if is_bool else 'value',
                'feature_value': raw_val,
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_all_features(tata_model_id: int, comp_variant_id: int):
    tata_features = get_tata_features(tata_model_id)
    comp_features = get_competitor_features(comp_variant_id)
    return {
        "tata_features": tata_features,
        "comp_features": comp_features
    }

# ---------------------------------------------------------------------------
# Weightage constants — easy to make dynamic later
# ---------------------------------------------------------------------------
FEATURE_WEIGHT = 0.40   # 40 % of final score comes from features
PRICE_WEIGHT   = 0.60   # 60 % of final score comes from price


def simulate(payload: SimulatePayload):
    """
    Score the custom Tata variant vs the chosen competitor variant.

    Final score = Feature Score × 40 % + Price Score × 60 %

    Feature scoring matches MarketPositioning._build_profile() exactly:
      fd = model's full feature universe (all variants of that model)
      score = variant's earned points / model's total possible points

    Price scoring compares the variant's price within its model's price range:
      cheaper relative to the range → higher price score.

    Each side is scored against ONLY its own model's universe.
    Competitor score is fully independent of Tata changes.
    """
    try:
        _ensure_scarcity()
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # ---- TATA SIDE -------------------------------------------------------
        # Load price range for the Tata model (min & max across all variants).
        cursor.execute("""
            SELECT MIN(price_lakhs) AS min_price, MAX(price_lakhs) AS max_price
            FROM variants WHERE model_id = ?
        """, (payload.tata_model_id,))
        tata_price_row = cursor.fetchone()
        tata_min_price = float(tata_price_row['min_price']) if tata_price_row and tata_price_row['min_price'] is not None else 0
        tata_max_price = float(tata_price_row['max_price']) if tata_price_row and tata_price_row['max_price'] is not None else 0

        # Load ALL distinct features from the Tata model (across all its variants).
        # This is the denominator benchmark — same as MarketPositioning uses.
        cursor.execute("""
            SELECT DISTINCT f.feature_name, fc.category_name AS category
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            WHERE v.model_id = ?
        """, (payload.tata_model_id,))
        tata_all_features = cursor.fetchall()
        feat_to_cat = {row['feature_name']: row['category'].strip().lower() for row in tata_all_features}

        # Resolve the user's custom feature state into {norm_cat: {feat: val}}
        tata_actual: dict[str, dict[str, object]] = {}
        for key, val in payload.custom_features.items():
            parts = key.split('|')
            if len(parts) == 2:
                norm_cat = parts[0].strip().lower()
                feat_name = parts[1]
                tata_actual.setdefault(norm_cat, {})[feat_name] = val
            else:
                feat_name = key
                norm_cat = feat_to_cat.get(feat_name, "")
                if norm_cat:
                    tata_actual.setdefault(norm_cat, {})[feat_name] = val

        # Build Tata scoring dict against its own model benchmark
        tata_by_cat: dict[str, dict[str, object]] = {}
        for row in tata_all_features:
            norm_cat = row['category'].strip().lower()
            feat_name = row['feature_name']
            tata_by_cat.setdefault(norm_cat, {})[feat_name] = tata_actual.get(norm_cat, {}).get(feat_name, False)

        # ---- COMPETITOR SIDE -------------------------------------------------
        # Load ALL distinct features from the competitor's model — its own benchmark.
        cursor.execute("SELECT model_id FROM variants WHERE variant_id = ?", (payload.competitor_variant_id,))
        comp_model_id = cursor.fetchone()['model_id']

        # Load price range for the competitor model
        cursor.execute("""
            SELECT MIN(price_lakhs) AS min_price, MAX(price_lakhs) AS max_price
            FROM variants WHERE model_id = ?
        """, (comp_model_id,))
        comp_price_row = cursor.fetchone()
        comp_min_price = float(comp_price_row['min_price']) if comp_price_row and comp_price_row['min_price'] is not None else 0
        comp_max_price = float(comp_price_row['max_price']) if comp_price_row and comp_price_row['max_price'] is not None else 0

        # Load the actual price of the selected competitor variant
        cursor.execute("SELECT price_lakhs FROM variants WHERE variant_id = ?", (payload.competitor_variant_id,))
        comp_variant_price_row = cursor.fetchone()
        comp_variant_price = float(comp_variant_price_row['price_lakhs']) if comp_variant_price_row and comp_variant_price_row['price_lakhs'] is not None else 0

        cursor.execute("""
            SELECT DISTINCT f.feature_name, fc.category_name AS category
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            WHERE v.model_id = ?
        """, (comp_model_id,))
        comp_all_features = cursor.fetchall()

        # Load what THIS specific competitor variant actually has
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE vf.variant_id = ?
        """, (payload.competitor_variant_id,))
        comp_variant_rows = cursor.fetchall()

        cursor.close()
        conn.close()

        comp_actual: dict[str, dict[str, object]] = {}
        for feat in comp_variant_rows:
            norm_cat = feat['category'].strip().lower()
            comp_actual.setdefault(norm_cat, {})[feat['feature_name']] = _normalise_feature_value(feat['feature_value'])

        # Build competitor scoring dict against its own model benchmark (independent of Tata)
        comp_by_cat: dict[str, dict[str, object]] = {}
        for row in comp_all_features:
            norm_cat = row['category'].strip().lower()
            feat_name = row['feature_name']
            comp_by_cat.setdefault(norm_cat, {})[feat_name] = comp_actual.get(norm_cat, {}).get(feat_name, False)

        # Score both sides independently — feature scores
        tata_feature_score, tata_cat_scores = compute_score(tata_by_cat)
        tata_feature_count = sum(1 for cat_feats in tata_by_cat.values() for val in cat_feats.values() if val)

        comp_feature_score, comp_cat_scores = compute_score(comp_by_cat)
        comp_feature_count = sum(1 for cat_feats in comp_by_cat.values() for val in cat_feats.values() if val)

        # Price scores
        tata_price_score = compute_price_score(payload.variant_price, tata_min_price, tata_max_price)
        comp_price_score_val = compute_price_score(comp_variant_price, comp_min_price, comp_max_price)

        # Blended final scores: Feature × 40% + Price × 60%
        tata_score = round(tata_feature_score * FEATURE_WEIGHT + tata_price_score * PRICE_WEIGHT)
        comp_score = round(comp_feature_score * FEATURE_WEIGHT + comp_price_score_val * PRICE_WEIGHT)

        return {
            "tata_score": tata_score,
            "tata_feature_score": tata_feature_score,
            "tata_price_score": tata_price_score,
            "tata_category_scores": tata_cat_scores,
            "tata_feature_count": tata_feature_count,
            "competitor_score": comp_score,
            "competitor_feature_score": comp_feature_score,
            "competitor_price_score": comp_price_score_val,
            "competitor_category_scores": comp_cat_scores,
            "competitor_feature_count": comp_feature_count,
            "feature_weight": FEATURE_WEIGHT,
            "price_weight": PRICE_WEIGHT,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def save_simulation(payload: SaveSimulationPayload):
    """Save a finalized simulation to the database."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS digital_lab_simulations (
                sim_id INTEGER PRIMARY KEY AUTOINCREMENT,
                tata_model_id INT,
                competitor_variant_id INT,
                variant_name VARCHAR(255),
                variant_price DECIMAL(10,2),
                tata_score INT,
                competitor_score INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cursor.execute("""
            INSERT INTO digital_lab_simulations
            (tata_model_id, competitor_variant_id, variant_name, variant_price, tata_score, competitor_score)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            payload.tata_model_id,
            payload.competitor_variant_id,
            payload.variant_name,
            payload.variant_price,
            payload.tata_score,
            payload.competitor_score,
        ))
        sim_id = cursor.lastrowid
        conn.commit()
        cursor.close()
        conn.close()
        return {"success": True, "sim_id": sim_id}
    except Exception as e:
        print(f"Error in /save: {e}")
        raise HTTPException(status_code=500, detail=str(e))
