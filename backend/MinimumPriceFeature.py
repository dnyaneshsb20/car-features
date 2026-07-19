# menu4_service.py
import mysql.connector
import re
from collections import defaultdict

SKIP_VALUES = {"", "no", "not available", "n", "0", "✖", "x", "yes", "available", "y", "1", "standard", "s", "✔", "✓", "na", "n/a", "not applicable"}

def get_db_connection():
    return mysql.connector.connect(
        user='root', 
        password='mysql', 
        host='127.0.0.1', 
        port=3306,
        database='car_scrapping'
    )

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
            WHERE vt.type_name = %s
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

# 🔥 GET FEATURES BY CATEGORY
def get_features(category, vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        query = """
            SELECT DISTINCT f.feature_name, vf.feature_value
            FROM features f 
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variant_features vf ON f.feature_id = vf.feature_id 
            JOIN variants v ON vf.variant_id = v.variant_id 
            JOIN car_models m ON v.model_id = m.model_id 
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE fc.category_name = %s AND vt.type_name = %s
        """
        cursor.execute(query, (category, vehicle_type))
        rows = cursor.fetchall()
        
        feature_set = set()
        features_with_values = set()
        for row in rows:
            feat = row['feature_name']
            if not feat or str(feat).lower().startswith("tag:"):
                continue
            feature_set.add(feat)
            val = row['feature_value']
            val_str = str(val).strip().lower() if val else ""
            if val_str not in SKIP_VALUES:
                features_with_values.add(feat)
        
        cursor.close()
        conn.close()
        return {
            "features": sorted(list(feature_set)),
            "features_with_values": sorted(list(features_with_values))
        }
    except Exception as e:
        print("Error getting features:", e)
        return {"features": [], "features_with_values": []}

# 🔥 GET FEATURE VALUES BY CATEGORY AND FEATURE (for 3rd dropdown)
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
                WHERE vt.type_name = %s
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
        
        query = """
            SELECT DISTINCT vf.feature_value 
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id 
            JOIN car_models m ON v.model_id = m.model_id 
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE fc.category_name = %s AND f.feature_name = %s AND vt.type_name = %s
        """
        cursor.execute(query, (category, feature, vehicle_type))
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

# 🔥 MAIN LOGIC
def menu4_logic(category, feature, feature_value=None, vehicle_type="ICE"):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        query = """
            SELECT 
                c.company_name,
                m.model_name,
                v.variant_name,
                v.price_lakhs,
                vf.feature_value as value
            FROM variant_features vf
            JOIN variants v ON vf.variant_id = v.variant_id
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE fc.category_name = %s AND f.feature_name = %s AND vt.type_name = %s
        """
        cursor.execute(query, (category, feature, vehicle_type))
        rows = cursor.fetchall()
        
        if feature_value:
            norm_feature_value = normalize_value(feature_value)

        lowest_price_data = {}
        
        for row in rows:
            company = row['company_name']
            model = row['model_name']
            variant = row['variant_name']
            price_lakhs = row['price_lakhs']
            value = row['value']
            
            if feature_value:
                val_norm = normalize_value(value)
                if val_norm != norm_feature_value:
                    continue
            else:
                val_str = str(value).strip().lower() if value else "no"
                if val_str in ["no", "not available", "n", "0", "✖", "x"]:
                    continue
                
            num_price = float(price_lakhs) if price_lakhs is not None else float("inf")
            price_str = f"₹ {price_lakhs} Lakhs" if price_lakhs is not None else "N/A"
            
            key = (company, model)
            if key not in lowest_price_data or num_price < lowest_price_data[key][2]:
                lowest_price_data[key] = (variant, price_str, num_price)
        
        cursor.close()
        conn.close()
        
        # 🔥 COMPANY MIN
        company_min = {}
        for (company, model), (variant, price, num_price) in lowest_price_data.items():
            if company not in company_min or num_price < company_min[company][3]:
                company_min[company] = (model, variant, price, num_price)

        company_result = [
            {
                "company": c,
                "model": v[0],
                "variant": v[1],
                "price": v[2]
            }
            for c, v in company_min.items()
        ]

        # 🔥 MODEL MIN
        model_min_price = defaultdict(dict)
        for (company, model), (variant, price, num_price) in lowest_price_data.items():
            if model not in model_min_price[company] or num_price < model_min_price[company][model][2]:
                model_min_price[company][model] = (variant, price, num_price)

        model_result = []
        for company, models in model_min_price.items():
            for model, (variant, price, _) in models.items():
                model_result.append({
                    "company": company,
                    "model": model,
                    "variant": variant,
                    "price": price
                })

        return {
            "company_min": company_result,
            "model_min": model_result
        }
    except Exception as e:
        print("Error executing menu4_logic:", e)
        return {
            "company_min": [],
            "model_min": []
        }