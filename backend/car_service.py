# car_service.py
import pandas as pd
import re
import os
from collections import defaultdict
file_path = "Car_Segments.xlsx"
ice_features_file = "Variant_Features_ICE.xlsx"
ev_features_file = "Variant_Features_EV.xlsx"

SEGMENT_ICE_DF = pd.read_excel(file_path, sheet_name="Segments")
SEGMENT_EV_DF = pd.read_excel(file_path, sheet_name="Segments_EV")

ICE_SHEETS = pd.read_excel(ice_features_file, sheet_name=None)
EV_SHEETS = pd.read_excel(ev_features_file, sheet_name=None)
MODEL_CACHE = {}
PRICE_BUCKETS = [{"label": f"{i}-{i+1} L", "min": i, "max": i+1} for i in range(2, 51)]
def get_price_ranges_for_segment(segment, vehicle_type="ICE"):
    cars = get_cars_by_segment(segment, vehicle_type)

    all_prices = []

    for car in cars:
        variants = get_variants(car, vehicle_type)

        for variant in variants:
            price = get_price(car, variant, vehicle_type)
            if price is not None and 2 <= price <= 50:
                print(f"{car} | {variant} -> {price}")
                print(f"Segment: {segment}")
                all_prices.append(price)

    if not all_prices:
        return []

    min_price = min(all_prices)
    max_price = max(all_prices)

    print(f"Segment: {segment}")
    print(f"Min Price: {min_price}, Max Price: {max_price}")

    # Filter buckets
    valid_ranges = []

    for bucket in PRICE_BUCKETS:
        # condition: overlap exists
        if not (bucket["max"] < min_price or bucket["min"] > max_price):
            valid_ranges.append(bucket)

    return valid_ranges

# ---------------- HELPERS ---------------- #
def get_oem(model, vehicle_type="ICE"):
    model_clean = clean_text(model)
    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS

    for sheet_name, df in sheets.items():
        for col in df.columns:
            if col.strip().lower() == "model name":
                models = df[col].astype(str).apply(clean_text)
                if model_clean in models.values:
                    return sheet_name
    return "Unknown"

def clean_text(text):
    return re.sub(r'[^a-z0-9]', '', str(text).lower())

def extract_price(price):
    if price is None:
        return None

    # ✅ SAFE check
    try:
        if pd.isna(price):
            return None
    except:
        pass

    price_str = str(price).replace(",", "")
    match = re.search(r"(\d+\.?\d*)", price_str)

    if match:
        value = float(match.group(1))

        if 2 <= value <= 50:
            return value

    return None

def normalize_availability(val):
    if isinstance(val, pd.Series):
        val = val.dropna().iloc[0] if not val.dropna().empty else val.iloc[0]

    if pd.isna(val):
        return None

    val_str = str(val).strip()
    val_lower = val_str.lower()
    
    # Standardize common markers
    temp_val = val_lower.replace("✔", "yes").replace("✓", "yes").replace("✖", "no").replace("x", "no")
    
    if temp_val in ["no", "not available", "n", "0"]:
        return "not available"
    if temp_val in ["yes", "available", "y", "1", "standard", "s"]:
        return "available"
    
    # Return the value itself if it's not a standard binary marker
    return val_str

# ---------------- CORE LOGIC ---------------- #

def get_model_df(model, vehicle_type="ICE"):
    model_clean = clean_text(model)
    cache_key = (vehicle_type, model_clean)

    if cache_key in MODEL_CACHE:
        return MODEL_CACHE[cache_key]

    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS

    for sheet_name, df in sheets.items():

        df.columns = df.columns.astype(str).str.strip()

        model_col = None
        for col in df.columns:
            if str(col).lower() == "model name":
                model_col = col
                break

        if not model_col:
            continue

        header_indices = df.index[
            df[model_col].astype(str).str.strip().str.lower() == "model name"
        ].tolist()

        blocks = []
        
        # First block (header is df.columns)
        first_block_end = header_indices[0] if header_indices else len(df)
        first_block = df.iloc[0:first_block_end].copy()
        blocks.append(first_block)

        # Subsequent blocks
        for i in range(len(header_indices)):
            start_idx = header_indices[i]
            end_idx = header_indices[i+1] if i + 1 < len(header_indices) else len(df)
            
            block = df.iloc[start_idx:end_idx].copy()
            if not block.empty:
                block.columns = block.iloc[0].astype(str).str.strip()
                block = block[1:] # drop the header row
                blocks.append(block)

        for block in blocks:
            if "Model Name" not in block.columns:
                continue

            if block.empty:
                continue
            
            model_names = block["Model Name"].dropna()
            if model_names.empty:
                continue
                
            model_name = str(model_names.iloc[0])

            if clean_text(model_name) == model_clean:
                # ✅ STORE OEM ALSO
                MODEL_CACHE[cache_key] = (block, sheet_name)
                return block, sheet_name

    return pd.DataFrame(), None


def get_price(model, variant_col, vehicle_type="ICE"):
    df_model, _ = get_model_df(model, vehicle_type)

    if df_model.empty:
        return None

    price_row = df_model[
        df_model["Feature"].fillna("").astype(str).str.lower().str.contains("price")
    ]

    if price_row.empty or variant_col not in df_model.columns:
        return None

    value = price_row.iloc[0][variant_col]

    # ✅ CRITICAL FIX
    if isinstance(value, pd.Series):
        value = value.iloc[0]

    return extract_price(value)


def get_features(model, variant_col, vehicle_type="ICE"):
    df_model, _ = get_model_df(model, vehicle_type)

    if df_model.empty or variant_col not in df_model.columns:
        return {"available": [], "not_available": [], "values": {}, "categorized_features": {}}

    available, not_available = [], []
    values = {}
    categorized_features = defaultdict(list)

    if "Feature" not in df_model.columns:
        return {"available": [], "not_available": [], "values": {}, "categorized_features": {}}

    # Handle categories if present
    if "Feature Category" in df_model.columns:
        df_model["Feature Category"] = df_model["Feature Category"].ffill()
    
    for _, row in df_model.iterrows():
        f = row["Feature"]
        val = row[variant_col]
        cat = row.get("Feature Category", "Other")

        if pd.isna(f) or str(f).strip().upper() == "PRICE":
            continue

        status = normalize_availability(val)

        if status == "available":
            available.append(f)
        elif status == "not available":
            not_available.append(f)
        elif status is not None:
            available.append(f)
            values[f] = status
        
        if pd.notna(f):
            categorized_features[str(cat)].append(str(f))

    return {
        "available": available,
        "not_available": not_available,
        "values": values,
        "categorized_features": dict(categorized_features)
    }


def get_variants(model, vehicle_type="ICE"):
    df_model, _ = get_model_df(model, vehicle_type)

    if df_model.empty:
        return []

    variants = []

    for col in df_model.columns[3:]:
        if "unnamed" in str(col).lower():
            continue
        variants.append(col)

    return variants


# ---------------- SEGMENT ---------------- #

def get_segments(vehicle_type="ICE"):
    df = SEGMENT_ICE_DF if vehicle_type == "ICE" else SEGMENT_EV_DF
    return df["Segment"].dropna().unique().tolist()


def get_cars_by_segment(segment, vehicle_type="ICE"):
    df = SEGMENT_ICE_DF if vehicle_type == "ICE" else SEGMENT_EV_DF
    df = df.copy()
    df["Segment"] = df["Segment"].astype(str).str.strip().str.lower()
    segment = segment.strip().lower()
    print("Incoming segment:", segment)
    print("Available segments:", df["Segment"].unique())

    return df[df["Segment"] == segment]["Car Model"].dropna().tolist()


# ---------------- MAIN FUNCTION ---------------- #

def get_full_data(segment, min_price, max_price, vehicle_type="ICE"):

    cars = get_cars_by_segment(segment, vehicle_type)

    result = []

    for car in cars:
        print("Processing car:", car)
        df_model, oem = get_model_df(car, vehicle_type)
        if df_model.empty:
            print("Empty DataFrame for:", car)

        variants = get_variants(car, vehicle_type)

        valid_variants = []

        for variant in variants:

            price = get_price(car, variant, vehicle_type)

            if price is not None and min_price <= price <= max_price:

                features = get_features(car, variant, vehicle_type)

                valid_variants.append({
                    "variant": variant,
                    "price": price,
                    "features": features
                })

        if valid_variants:
            result.append({
                "car": car,
                "oem": oem,
                "variants": valid_variants
            })

    return result