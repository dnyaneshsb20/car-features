# tab3_service.py
from collections import defaultdict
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


price_ranges = {f"{i}-{i+1} L": (i, i+1) for i in range(2, 51)}

# -----------------------------------------
# API 1: GET ALL SEGMENTS
# -----------------------------------------
def get_segments(vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT DISTINCT s.segment_name
            FROM segments s
            JOIN car_models m ON s.segment_id = m.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE vt.type_name = ?
        """
        cursor.execute(query, (vehicle_type,))
        result = sorted([row[0] for row in cursor.fetchall() if row[0]])
        cursor.close()
        conn.close()
        return {"segments": result}
    except Exception as e:
        print(f"Error in get_segments: {e}")
        return {"segments": []}

# -----------------------------------------
# API 2: GET CARS BY SEGMENT
# -----------------------------------------
def get_cars(segment: str, vehicle_type: str = "ICE"):
    segment = normalize_segment(segment)
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT DISTINCT m.model_name
            FROM car_models m
            JOIN segments s ON m.segment_id = s.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE s.segment_name = ? AND vt.type_name = ?
        """
        cursor.execute(query, (segment, vehicle_type))
        result = sorted([row[0] for row in cursor.fetchall() if row[0]])
        cursor.close()
        conn.close()
        return {"segment": segment, "cars": result}
    except Exception as e:
        print(f"Error in get_cars: {e}")
        return {"segment": segment, "cars": []}

# -----------------------------------------
# API 3: GET FEATURES (MAIN LOGIC)
# -----------------------------------------
def get_features(segment: str, vehicle_type: str = "ICE"):
    segment = normalize_segment(segment)
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Query all variant features for the segment
        query = """
            SELECT 
                m.model_name,
                c.company_name,
                v.variant_name,
                v.price_lakhs,
                fc.category_name,
                f.feature_name,
                vf.feature_value
            FROM car_models m
            JOIN companies c ON m.company_id = c.company_id
            JOIN segments s ON m.segment_id = s.segment_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            JOIN variants v ON m.model_id = v.model_id
            JOIN variant_features vf ON v.variant_id = vf.variant_id
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE s.segment_name = ? AND vt.type_name = ?
        """
        cursor.execute(query, (segment, vehicle_type))
        rows = cursor.fetchall()
        
        cursor.close()
        conn.close()
        
        # Group data by model_name
        models_data = defaultdict(lambda: {
            "company_names": set(),
            "bucket_features": {k: set() for k in price_ranges.keys()},
            "categorized_features": defaultdict(set)
        })
        
        for row in rows:
            model = row['model_name']
            company = row['company_name']
            price_lakhs = row['price_lakhs']
            category = row['category_name']
            feature = row['feature_name']
            value = row['feature_value']
            
            if not feature or str(feature).strip().upper() == "PRICE":
                continue
                
            m_data = models_data[model]
            m_data["company_names"].add(company)
            
            val_str = str(value).strip().lower() if value else "no"
            if val_str in ["no", "not available", "n", "0", "✖", "x"]:
                continue
                
            if val_str in ["yes", "available", "y", "1", "standard", "s", "✔", "✓"]:
                display_name = feature
            else:
                display_name = f"{feature}: {str(value).strip()}"
                
            # Skip Tag category completely
            if category not in ["Tag", "TAG", "tag"]:
                m_data["categorized_features"][category].add(display_name)
                
            num_price = float(price_lakhs) if price_lakhs is not None else float("inf")
            for bucket, (low, high) in price_ranges.items():
                if low <= num_price < high:
                    m_data["bucket_features"][bucket].add(display_name)
        
        # Format the final result
        final_result = []
        for model_name in sorted(models_data.keys()):
            m_data = models_data[model_name]
            
            # PROGRESSIVE FEATURES
            previous_features = set()
            features_by_price = {}
            for bucket in price_ranges.keys():
                current = m_data["bucket_features"][bucket]
                new_features = sorted(list(current - previous_features))
                features_by_price[bucket] = new_features
                previous_features.update(current)
                
            final_categorized = {
                k: sorted(list(v)) 
                for k, v in m_data["categorized_features"].items()
            }
            
            final_result.append({
                "company": list(m_data["company_names"]),
                "car_model": model_name,
                "features_by_price": features_by_price,
                "categorized_features": final_categorized
            })
            
        return {"segment": segment, "data": final_result}
    except Exception as e:
        print(f"Error in get_features: {e}")
        return {"segment": segment, "data": []}