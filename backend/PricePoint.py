# car_service.py
import mysql.connector
from collections import defaultdict
import re

PRICE_BUCKETS = [{"label": f"{i}-{i+1} L", "min": i, "max": i+1} for i in range(2, 51)]

def get_db_connection():
    return mysql.connector.connect(
        user='root', 
        password='mysql', 
        host='127.0.0.1', 
        port=3306,
        database='car_scrapping'
    )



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
            WHERE vt.type_name = %s
        """
        cursor.execute(query, (vehicle_type,))
        result = [row[0] for row in cursor.fetchall()]
        cursor.close()
        conn.close()
        return result
    except Exception as e:
        print(f"Error in get_segments: {e}")
        return []

def get_price_ranges_for_segment(segment, vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        query = """
            SELECT MIN(v.price_lakhs) as min_price, MAX(v.price_lakhs) as max_price
            FROM variants v
            JOIN car_models m ON v.model_id = m.model_id
            JOIN segments s ON m.segment_id = s.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE s.segment_name = %s AND vt.type_name = %s
        """
        cursor.execute(query, (segment, vehicle_type))
        row = cursor.fetchone()
        cursor.close()
        conn.close()

        if not row or row['min_price'] is None:
            return []

        min_price = float(row['min_price'])
        max_price = float(row['max_price'])

        valid_ranges = []
        for bucket in PRICE_BUCKETS:
            # condition: overlap exists
            if not (bucket["max"] < min_price or bucket["min"] > max_price):
                valid_ranges.append(bucket)

        return valid_ranges
    except Exception as e:
        print(f"Error in get_price_ranges_for_segment: {e}")
        return []

# ---------------- FULL DATA ---------------- #

def get_full_data(segment, min_price, max_price, vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # 1. Get all variants in the given segment and price range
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
            WHERE s.segment_name = %s 
              AND vt.type_name = %s
              AND v.price_lakhs >= %s 
              AND v.price_lakhs <= %s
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

        # 2. Get features for these variants
        placeholders = ', '.join(['%s'] * len(variant_ids))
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

        # Group features by variant_id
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

        # Group variants by car model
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
            
            # Add tag if present
            tag = v_raw['variant_tag']
            if tag and tag.lower() != "not available":
                feat_data["values"]["Tag"] = tag
                
            cars_map[car_key]["variants"].append({
                "variant": v_raw['variant'],
                "price": float(v_raw['price']),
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