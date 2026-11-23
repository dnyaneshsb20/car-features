# backend/brand_intelligence_module/variant_simulator/catalog.py
"""
VARIANT SIMULATOR CATALOG & VEHICLE RETRIEVAL
Queries and filters models, competitor mappings, variant configurations,
and feature definitions from the database.
"""

from fastapi import HTTPException
from typing import List, Dict, Any, Optional

try:
    from .db import get_db_connection
    from .scoring import _normalise_feature_value
except (ImportError, ValueError):
    from db import get_db_connection
    from scoring import _normalise_feature_value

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


def get_tata_models(vehicle_type: str) -> List[Dict[str, Any]]:
    """Returns all Tata models eligible for simulation based on powertrain."""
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


def get_competitor_models(tata_model_name: str) -> List[Dict[str, Any]]:
    """Returns relevant competitor models matched against the chosen Tata model."""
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


def get_competitor_variants(model_id: int) -> List[Dict[str, Any]]:
    """Returns all variants and prices for a chosen competitor model."""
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


def get_tata_features(model_id: int) -> List[Dict[str, Any]]:
    """
    Returns features for a Tata model across its variants, identifying which
    features are in the base variant and offering options for non-boolean features.
    """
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


def get_competitor_features(variant_id: int) -> List[Dict[str, Any]]:
    """Returns all equipped features for a specific competitor variant."""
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


def get_all_features(tata_model_id: int, comp_variant_id: int) -> Dict[str, Any]:
    """Retrieves comparative feature sets for both the Tata model and competitor variant."""
    tata_features = get_tata_features(tata_model_id)
    comp_features = get_competitor_features(comp_variant_id)
    return {
        "tata_features": tata_features,
        "comp_features": comp_features
    }


def get_all_segments(vehicle_type: str = "ICE") -> List[str]:
    """Returns all distinct segments present in the database."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT DISTINCT s.segment_name
            FROM segments s
            JOIN car_models m ON s.segment_id = m.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE UPPER(vt.type_name) = UPPER(?) AND s.segment_name IS NOT NULL
            ORDER BY s.segment_name ASC
        """, (vehicle_type,))
        rows = cursor.fetchall()
        cursor.close()
        conn.close()
        return [r["segment_name"] for r in rows if r["segment_name"]]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_all_competitor_models(vehicle_type: str = "ICE", segment: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Returns all competitor models matching vehicle_type, optionally filtered by segment.
    """
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        seg_cond = "AND s.segment_name = ?" if segment and segment not in ("All Segments", "All", "") else ""
        params = [vehicle_type]
        if seg_cond:
            params.append(segment)

        query = f"""
            SELECT m.model_id AS id, m.model_name AS name, c.company_name AS brand, s.segment_name AS segment,
                   MIN(v.price_lakhs) AS min_price, MAX(v.price_lakhs) AS max_price
            FROM car_models m
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            LEFT JOIN segments s ON m.segment_id = s.segment_id
            LEFT JOIN variants v ON m.model_id = v.model_id
            WHERE UPPER(c.company_name) != 'TATA' AND UPPER(vt.type_name) = UPPER(?)
            {seg_cond}
            GROUP BY m.model_id, m.model_name, c.company_name, s.segment_name
            ORDER BY c.company_name ASC, m.model_name ASC
        """
        cursor.execute(query, tuple(params))
        models = cursor.fetchall()
        cursor.close()
        conn.close()
        return models
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_tata_master_features(vehicle_type: str = "ICE") -> List[Dict[str, Any]]:
    """
    Returns the comprehensive list of features equipped across Tata vehicles in the live fleet.
    Used as the master feature palette for Greenfield (New Model) concept design.
    """
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE UPPER(c.company_name) = 'TATA' AND UPPER(vt.type_name) = UPPER(?)
        """, (vehicle_type,))
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        feat_map: Dict[tuple, Dict[str, Any]] = {}
        for r in rows:
            cat = r["category"].strip().lower()
            fname = r["feature_name"]
            norm_val = _normalise_feature_value(r["feature_value"])
            if norm_val is None:
                continue
            key = (cat, fname)
            if key not in feat_map:
                feat_map[key] = {
                    "feature_name": fname,
                    "category": cat,
                    "is_bool": False,
                    "options": set()
                }
            if isinstance(norm_val, bool):
                feat_map[key]["is_bool"] = True
            elif isinstance(norm_val, str) and norm_val:
                feat_map[key]["options"].add(norm_val)

        result = []
        for (cat, fname), item in feat_map.items():
            is_b = item["is_bool"] or len(item["options"]) == 0
            opts = sorted(list(item["options"]))
            result.append({
                "feature_name": fname,
                "category": cat,
                "feature_type": "boolean" if is_b else "value",
                "feature_value": False if is_b else "",
                "is_in_base": False,
                "options": opts if not is_b else []
            })

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_new_model_features(
    comp_variant_id: int,
    vehicle_type: str = "ICE",
    template_model_id: Optional[int] = None
) -> Dict[str, Any]:
    """
    Returns Tata features (either from template or master catalog)
    and the selected competitor variant's features.
    """
    if template_model_id and template_model_id > 0:
        tata_features = get_tata_features(template_model_id)
    else:
        tata_features = get_tata_master_features(vehicle_type=vehicle_type)

    comp_features = get_competitor_features(comp_variant_id)
    return {
        "tata_features": tata_features,
        "comp_features": comp_features
    }


