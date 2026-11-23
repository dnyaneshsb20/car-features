# backend/brand_intelligence_module/pricepoint/main.py
import sys
import os
from collections import defaultdict
import re

_PARENT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _PARENT_DIR not in sys.path:
    sys.path.insert(0, _PARENT_DIR)

try:
    from .db import get_db_connection, DB_PATH
except (ImportError, ValueError):
    try:
        from db import get_db_connection, DB_PATH
    except (ImportError, ValueError):
        from db_utils import get_db_connection, DB_PATH
try:
    from .segment_normalizer import normalize_segment
except (ImportError, ValueError):
    from segment_normalizer import normalize_segment

PRICE_BUCKETS = [{"label": f"{i}-{i+2} L", "min": i, "max": i+2} for i in range(2, 101, 2)]


# ---------------- SEGMENT ---------------- #

def get_segments(vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT DISTINCT s.segment_name
            FROM segments s
            JOIN car_models m ON s.segment_id = m.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            JOIN variants v ON v.model_id = m.model_id
            WHERE vt.type_name = ? AND v.price_lakhs IS NOT NULL
        """
        cursor.execute(query, (vehicle_type,))
        result = sorted(list(set(row[0] for row in cursor.fetchall() if row[0])))
        cursor.close()
        conn.close()
        return result
    except Exception as e:
        print(f"Error in get_segments: {e}")
        return []


def get_price_ranges_for_segment(segment, vehicle_type="ICE"):
    segment = normalize_segment(segment)
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        query = """
            SELECT DISTINCT v.price_lakhs
            FROM variants v
            JOIN car_models m ON v.model_id = m.model_id
            JOIN segments s ON m.segment_id = s.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE s.segment_name = ? AND vt.type_name = ? AND v.price_lakhs IS NOT NULL
        """
        cursor.execute(query, (segment, vehicle_type))
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        if not rows:
            return []

        prices = [float(row['price_lakhs']) for row in rows if row.get('price_lakhs') is not None]
        if not prices:
            return []

        valid_ranges = []
        for bucket in PRICE_BUCKETS:
            if any(bucket["min"] <= p <= bucket["max"] for p in prices):
                valid_ranges.append(bucket)

        return valid_ranges
    except Exception as e:
        print(f"Error in get_price_ranges_for_segment: {e}")
        return []


# ---------------- FULL DATA ---------------- #

def get_full_data(segment, min_price, max_price, vehicle_type="ICE"):
    segment = normalize_segment(segment)
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        query = """
            SELECT 
                c.company_name as oem,
                m.model_name as car,
                m.model_id,
                v.variant_id,
                v.variant_name as variant,
                v.price_lakhs as price,
                v.variant_tag
            FROM variants v
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN segments s ON m.segment_id = s.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE s.segment_name = ? 
              AND vt.type_name = ?
              AND v.price_lakhs >= ? 
              AND v.price_lakhs <= ?
        """
        cursor.execute(query, (segment, vehicle_type, min_price, max_price))
        variants_raw = cursor.fetchall()

        if not variants_raw:
            cursor.close()
            conn.close()
            return []

        variant_ids = [str(v['variant_id']) for v in variants_raw]
        if not variant_ids:
            cursor.close()
            conn.close()
            return []

        placeholders = ', '.join(['?'] * len(variant_ids))
        features_query = f"""
            SELECT 
                vf.variant_id,
                fc.category_name,
                f.feature_name,
                vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE vf.variant_id IN ({placeholders})
        """
        cursor.execute(features_query, tuple(variant_ids))
        features_raw = cursor.fetchall()
        
        cursor.close()
        conn.close()

        variant_features_map = defaultdict(lambda: {
            "available": [],
            "not_available": [],
            "values": {},
            "categorized_features": defaultdict(list)
        })

        for row in features_raw:
            vid = row['variant_id']
            feat = row['feature_name']
            val = row['feature_value']
            cat = row['category_name']

            if not feat or str(feat).strip().upper() == "PRICE":
                continue

            val_str = str(val).strip().lower() if val else "no"
            vf = variant_features_map[vid]
            
            if val_str in ["no", "not available", "n", "0", "✖", "x"]:
                vf["not_available"].append(feat)
            elif val_str in ["yes", "available", "y", "1", "standard", "s", "✔", "✓"]:
                vf["available"].append(feat)
            else:
                vf["available"].append(feat)
                vf["values"][feat] = str(val).strip()
                
            vf["categorized_features"][cat].append(feat)

        cars_map = {}
        for v_raw in variants_raw:
            car_key = (v_raw['car'], v_raw['oem'])
            
            if car_key not in cars_map:
                cars_map[car_key] = {
                    "car": v_raw['car'],
                    "oem": v_raw['oem'],
                    "variants": []
                }
                
            vid = v_raw['variant_id']
            feat_data = variant_features_map[vid]
            
            tag = v_raw['variant_tag']
            if tag and tag.lower() != "not available":
                feat_data["values"]["Tag"] = tag
                
            fuel_type = feat_data["values"].get("Fuel Type") or ""
            transmission = feat_data["values"].get("Transmission Type") or ""

            cars_map[car_key]["variants"].append({
                "variant": v_raw['variant'],
                "price": float(v_raw['price']),
                "fuel_type": fuel_type,
                "transmission": transmission,
                "features": {
                    "available": feat_data["available"],
                    "not_available": feat_data["not_available"],
                    "values": feat_data["values"],
                    "categorized_features": dict(feat_data["categorized_features"])
                }
            })

        return list(cars_map.values())
    except Exception as e:
        print(f"Error in get_full_data: {e}")
        return []

