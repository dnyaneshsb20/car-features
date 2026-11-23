# menu4_service.py
import re
from collections import defaultdict
try:
    from .db import get_db_connection, DB_PATH
except (ImportError, ValueError):
    try:
        from db import get_db_connection, DB_PATH
    except (ImportError, ValueError):
        from db_utils import get_db_connection, DB_PATH

SKIP_VALUES = {"", "no", "not available", "n", "0", "✖", "x", "yes", "available", "y", "1", "standard", "s", "✔", "✓", "na", "n/a", "not applicable"}

def normalize_value(val):
    """
    Normalize a feature value string so that variations like
    'ECO | CITY | SPORT', 'Eco, City & Sport', 'eco-city-sports',
    'ECO|CITY|SPORT', 'Eco City Sports' all become the same key.
    
    Steps:
    1. Lowercase
    2. Split on common separators: | , - & / and whitespace
    3. Strip trailing 's' from each part (Sports -> Sport)
    4. Remove empty parts
    5. Sort parts alphabetically
    6. Join with ' | '
    """
    if not val:
        return ""
    s = str(val).strip().lower()
    # Split on any combination of separators and surrounding whitespace
    parts = re.split(r'\s*[|,\-&/]\s*|\s+', s)
    # Clean each part: strip whitespace, remove trailing 's' for plural normalization
    # Also remove common connector words like 'and'
    stop_words = {'and'}
    cleaned = []
    for p in parts:
        p = p.strip()
        if not p or p in stop_words:
            continue
        # Remove trailing 's' only if the word is longer than 2 chars (avoid breaking "s" itself or short words like "as")
        if len(p) > 2 and p.endswith('s'):
            p = p[:-1]
        cleaned.append(p)
    if not cleaned:
        return s
    cleaned.sort()
    return ' | '.join(cleaned)

def make_display_value(raw_values):
    """
    Given a list of raw value strings that all normalize to the same key,
    pick the best one and clean it up minimally.
    
    Strategy: pick the longest value (most complete formatting), then:
    1. Strip leading/trailing whitespace and trailing commas
    2. Collapse multiple spaces to single space
    3. Normalize separator spacing (e.g. 'a,b' -> 'a, b' and 'a |b' -> 'a | b')
    
    We do NOT change case — this preserves CRDi, mHawk, AT, DCT, LED, etc.
    We do NOT split on / — this preserves 205/65 R16, 215/55 R18, etc.
    """
    if not raw_values:
        return ""
    # Pick the best candidate: prefer mixed-case over all-upper, and longest
    best = max(raw_values, key=lambda v: (not v.isupper(), len(v)))
    s = str(best).strip().rstrip(',').strip()
    # Collapse multiple spaces
    s = re.sub(r'\s+', ' ', s)
    # Normalize spacing around pipe separators: 'a|b' or 'a |b' -> 'a | b'
    s = re.sub(r'\s*\|\s*', ' | ', s)
    # Normalize spacing after commas: 'a,b' -> 'a, b'
    s = re.sub(r',\s*', ', ', s)
    # Normalize spacing around &: 'a &b' or 'a& b' -> 'a & b'
    s = re.sub(r'\s*&\s*', ' & ', s)
    return s

# 🔥 GET ALL CATEGORIES (for dropdown)
def get_categories(vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        query = """
            SELECT DISTINCT fc.category_name
            FROM feature_categories fc
            JOIN features f ON fc.category_id = f.category_id
            JOIN variant_features vf ON f.feature_id = vf.feature_id 
            JOIN variants v ON vf.variant_id = v.variant_id 
            JOIN car_models m ON v.model_id = m.model_id 
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE vt.type_name = ?
        """
        cursor.execute(query, (vehicle_type,))
        rows = cursor.fetchall()
        
        unique_categories = {row['category_name'] for row in rows if row['category_name']}
        remove_set = {"Feature Category", "PRICE", "TAG", "Tag", "tag", "Price"}
        
        categories = sorted([c for c in unique_categories if c not in remove_set])
        
        cursor.close()
        conn.close()
        return categories
    except Exception as e:
        print("Error getting categories:", e)
        return []

# 🔥 GET ALL FEATURES ACROSS ALL CATEGORIES (for independent feature dropdown)
def get_all_features(vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        query = """
            SELECT DISTINCT f.feature_name, fc.category_name, vf.feature_value
            FROM features f 
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variant_features vf ON f.feature_id = vf.feature_id 
            JOIN variants v ON vf.variant_id = v.variant_id 
            JOIN car_models m ON v.model_id = m.model_id 
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE vt.type_name = ?
        """
        cursor.execute(query, (vehicle_type,))
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        features_dict = {}
        features_with_values = set()
        remove_categories = {"Feature Category", "PRICE", "TAG", "Tag", "tag", "Price"}

        for row in rows:
            feat = row['feature_name']
            cat = row['category_name']
            if not feat or str(feat).lower().startswith("tag:"):
                continue
            if cat in remove_categories:
                continue
            if feat not in features_dict:
                features_dict[feat] = cat
            val = row['feature_value']
            val_str = str(val).strip().lower() if val else ""
            if val_str not in SKIP_VALUES:
                features_with_values.add(feat)

        all_features = [
            {"feature": f, "category": features_dict[f]}
            for f in sorted(features_dict.keys())
        ]
        return {
            "features": all_features,
            "features_with_values": sorted(list(features_with_values))
        }
    except Exception as e:
        print("Error getting all features:", e)
        return {"features": [], "features_with_values": []}

# 🔥 GET FEATURES BY CATEGORY (category optional)
def get_features(category=None, vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        if category and category.strip() and category.lower() != "all":
            query = """
                SELECT DISTINCT f.feature_name, fc.category_name, vf.feature_value
                FROM features f 
                JOIN feature_categories fc ON f.category_id = fc.category_id
                JOIN variant_features vf ON f.feature_id = vf.feature_id 
                JOIN variants v ON vf.variant_id = v.variant_id 
                JOIN car_models m ON v.model_id = m.model_id 
                JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
                WHERE fc.category_name = ? AND vt.type_name = ?
            """
            cursor.execute(query, (category, vehicle_type))
        else:
            query = """
                SELECT DISTINCT f.feature_name, fc.category_name, vf.feature_value
                FROM features f 
                JOIN feature_categories fc ON f.category_id = fc.category_id
                JOIN variant_features vf ON f.feature_id = vf.feature_id 
                JOIN variants v ON vf.variant_id = v.variant_id 
                JOIN car_models m ON v.model_id = m.model_id 
                JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
                WHERE vt.type_name = ?
            """
            cursor.execute(query, (vehicle_type,))
            
        rows = cursor.fetchall()
        
        feature_set = set()
        feature_category_map = {}
        features_with_values = set()
        for row in rows:
            feat = row['feature_name']
            if not feat or str(feat).lower().startswith("tag:"):
                continue
            feature_set.add(feat)
            if feat not in feature_category_map and row.get('category_name'):
                feature_category_map[feat] = row['category_name']
            val = row['feature_value']
            val_str = str(val).strip().lower() if val else ""
            if val_str not in SKIP_VALUES:
                features_with_values.add(feat)
        
        cursor.close()
        conn.close()

        sorted_features = sorted(list(feature_set))
        feature_items = [
            {"feature": f, "category": feature_category_map.get(f, category or "")}
            for f in sorted_features
        ]

        return {
            "features": sorted_features,
            "feature_items": feature_items,
            "features_with_values": sorted(list(features_with_values))
        }
    except Exception as e:
        print("Error getting features:", e)
        return {"features": [], "feature_items": [], "features_with_values": []}

# 🔥 GET FEATURE VALUES BY CATEGORY AND FEATURE (category optional)
def get_feature_values(category, feature, vehicle_type="ICE"):
    if feature == "ALL_FEATURES_WITH_VALUES":
        try:
            conn = get_db_connection()
            cursor = conn.cursor(dictionary=True)
            query = """
                SELECT DISTINCT f.feature_name, vf.feature_value
                FROM features f 
                JOIN variant_features vf ON f.feature_id = vf.feature_id 
                JOIN variants v ON vf.variant_id = v.variant_id 
                JOIN car_models m ON v.model_id = m.model_id 
                JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
                WHERE vt.type_name = ?
            """
            cursor.execute(query, (vehicle_type,))
            rows = cursor.fetchall()
            features_with_values = set()
            for row in rows:
                feat = row['feature_name']
                if not feat or str(feat).lower().startswith("tag:"):
                    continue
                val_str = str(row['feature_value']).strip().lower() if row['feature_value'] else ""
                if val_str not in SKIP_VALUES:
                    features_with_values.add(str(feat).strip())
            cursor.close()
            conn.close()
            return sorted(list(features_with_values))
        except Exception as e:
            print("Error getting features with values:", e)
            return []

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        if category and category.strip() and category.lower() != "all":
            query = """
                SELECT DISTINCT vf.feature_value 
                FROM variant_features vf
                JOIN features f ON vf.feature_id = f.feature_id
                JOIN feature_categories fc ON f.category_id = fc.category_id
                JOIN variants v ON vf.variant_id = v.variant_id 
                JOIN car_models m ON v.model_id = m.model_id 
                JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
                WHERE fc.category_name = ? AND f.feature_name = ? AND vt.type_name = ?
            """
            cursor.execute(query, (category, feature, vehicle_type))
        else:
            query = """
                SELECT DISTINCT vf.feature_value 
                FROM variant_features vf
                JOIN features f ON vf.feature_id = f.feature_id
                JOIN variants v ON vf.variant_id = v.variant_id 
                JOIN car_models m ON v.model_id = m.model_id 
                JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
                WHERE f.feature_name = ? AND vt.type_name = ?
            """
            cursor.execute(query, (feature, vehicle_type))

        rows = cursor.fetchall()
        
        unique_vals_map = defaultdict(list)
        for row in rows:
            val = row['feature_value']
            val_str = str(val).strip().lower() if val else ""
            if val_str not in SKIP_VALUES:
                norm_key = normalize_value(val)
                unique_vals_map[norm_key].append(str(val).strip())
                
        cursor.close()
        conn.close()
        return sorted([make_display_value(raw_list) for raw_list in unique_vals_map.values()])
    except Exception as e:
        print("Error getting feature values:", e)
        return []

# 🔥 MAIN LOGIC (with fuel_type support)
def menu4_logic(category=None, feature=None, feature_value=None, vehicle_type="ICE", fuel_type="All"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        query = """
            SELECT 
                c.company_name,
                m.model_name,
                v.variant_name,
                v.price_lakhs,
                vf.feature_value as value,
                COALESCE(vf_fuel.feature_value, CASE WHEN vt.type_name = 'EV' THEN 'Electric' ELSE 'Petrol' END) as fuel_type
            FROM variant_features vf
            JOIN variants v ON vf.variant_id = v.variant_id
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            JOIN features f ON vf.feature_id = f.feature_id
            LEFT JOIN feature_categories fc ON f.category_id = fc.category_id
            LEFT JOIN variant_features vf_fuel ON v.variant_id = vf_fuel.variant_id AND vf_fuel.feature_id = 11
            WHERE f.feature_name = ? AND vt.type_name = ?
        """
        params = [feature, vehicle_type]
        if category and category.strip() and category.lower() != "all":
            query += " AND fc.category_name = ?"
            params.append(category)

        cursor.execute(query, params)
        rows = cursor.fetchall()
        cursor.close()
        conn.close()
        
        norm_feature_value = normalize_value(feature_value) if (feature_value and feature_value.strip().lower() not in ["", "all", "any", "all values"]) else None
        selected_fuel = (fuel_type or "all").strip().lower()

        # Step 1: Collect lowest price per (company, model, fuel) across all fuels
        unfiltered_model_data = {}
        for row in rows:
            company = row['company_name']
            model = row['model_name']
            variant = row['variant_name']
            price_lakhs = row['price_lakhs']
            value = row['value']
            row_fuel = row['fuel_type'] or ('Electric' if vehicle_type == 'EV' else 'Petrol')

            if norm_feature_value:
                val_norm = normalize_value(value)
                if val_norm != norm_feature_value:
                    continue
            else:
                val_str = str(value).strip().lower() if value else "no"
                if val_str in ["no", "not available", "n", "0", "✖", "x"]:
                    continue

            num_price = float(price_lakhs) if price_lakhs is not None else float("inf")
            price_str = f"₹ {price_lakhs} Lakhs" if price_lakhs is not None else "N/A"

            key = (company, model, row_fuel)
            if key not in unfiltered_model_data or num_price < unfiltered_model_data[key][2]:
                unfiltered_model_data[key] = (variant, price_str, num_price, row_fuel)

        # Step 2: Compute overall available fuel types and counts across all models
        fuel_counts = defaultdict(int)
        for (company, model, fuel), (variant, price, num_price, row_fuel) in unfiltered_model_data.items():
            fuel_counts[row_fuel] += 1

        fuel_order = ["Petrol", "Diesel", "CNG", "Electric"]
        available_fuels = [f for f in fuel_order if fuel_counts[f] > 0]
        for f in fuel_counts:
            if f not in available_fuels and fuel_counts[f] > 0:
                available_fuels.append(f)

        # Step 3: Apply fuel_type filter if not "all"
        filtered_model_data = {}
        for (company, model, fuel), val in unfiltered_model_data.items():
            if selected_fuel != "all" and fuel.strip().lower() != selected_fuel:
                continue
            filtered_model_data[(company, model, fuel)] = val

        # Step 4: Compute company_min and model_min from filtered data
        company_min = {}
        for (company, model, fuel), (variant, price, num_price, row_fuel) in filtered_model_data.items():
            if company not in company_min or num_price < company_min[company]["num_price"]:
                company_min[company] = {
                    "company": company,
                    "model": model,
                    "fuel_type": row_fuel,
                    "variant": variant,
                    "price": price,
                    "num_price": num_price
                }

        company_result = sorted(list(company_min.values()), key=lambda x: x["num_price"])

        # 🔥 MODEL MIN
        model_result = [
            {
                "company": company,
                "model": model,
                "fuel_type": row_fuel,
                "variant": variant,
                "price": price,
                "num_price": num_price
            }
            for (company, model, fuel), (variant, price, num_price, row_fuel) in filtered_model_data.items()
        ]
        model_result = sorted(model_result, key=lambda x: x["num_price"])

        return {
            "company_min": company_result,
            "model_min": model_result,
            "available_fuel_types": available_fuels,
            "fuel_counts": dict(fuel_counts)
        }
    except Exception as e:
        print("Error executing menu4_logic:", e)
        return {
            "company_min": [],
            "model_min": [],
            "available_fuel_types": [],
            "fuel_counts": {}
        }