from fastapi import FastAPI, Query
import pandas as pd
import re

app = FastAPI()

# -----------------------------------------
# LOAD DATA (do once at startup)
# -----------------------------------------
car_file = "Car_Segments.xlsx"
ice_features_file = "Variant_Features_ICE.xlsx"
ev_features_file = "Variant_Features_EV.xlsx"

car_ice_df = pd.read_excel(car_file, sheet_name="Segments")
car_ice_df.columns = car_ice_df.columns.str.strip()
car_ice_df.columns = ["Car Model", "Segment"]

car_ev_df = pd.read_excel(car_file, sheet_name="Segments_EV")
car_ev_df.columns = car_ev_df.columns.str.strip()
car_ev_df.columns = ["Car Model", "Segment"]

ICE_SHEETS = pd.read_excel(ice_features_file, sheet_name=None, header=None)
EV_SHEETS = pd.read_excel(ev_features_file, sheet_name=None, header=None)

price_ranges = {f"{i}-{i+1} L": (i, i+1) for i in range(2, 51)}

# -----------------------------------------
# HELPER FUNCTION
# -----------------------------------------
def extract_price_num(price_str):
    nums = re.findall(r"\d+\.?\d*", str(price_str))
    return float(nums[0]) if nums else float("inf")


# -----------------------------------------
# API 1: GET ALL SEGMENTS
# -----------------------------------------
@app.get("/segments")
def get_segments(vehicle_type="ICE"):
    df = car_ice_df if vehicle_type == "ICE" else car_ev_df
    segments = df["Segment"].dropna().unique().tolist()
    return {"segments": segments}


# -----------------------------------------
# API 2: GET CARS BY SEGMENT
# -----------------------------------------
@app.get("/cars")
def get_cars(segment: str = Query(...), vehicle_type: str = "ICE"):
    df = car_ice_df if vehicle_type == "ICE" else car_ev_df
    filtered = df[df["Segment"] == segment]["Car Model"].tolist()
    return {"segment": segment, "cars": filtered}


# -----------------------------------------
# API 3: GET FEATURES (MAIN LOGIC)
# -----------------------------------------
@app.get("/features")
def get_features(segment: str = Query(...), vehicle_type: str = "ICE"):
    df = car_ice_df if vehicle_type == "ICE" else car_ev_df
    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS
    filtered_cars = df[df["Segment"] == segment]["Car Model"]

    final_result = []

    for target_car in filtered_cars:

        company_names = set()
        bucket_features = {k: set() for k in price_ranges.keys()}
        categorized_features = {}

        # LOOP THROUGH SHEETS
        for sheet_name, raw_df in sheets.items():
            header_rows = raw_df[raw_df[0] == "Model Name"].index.tolist()

            for i in range(len(header_rows)):

                start = header_rows[i]
                end = header_rows[i + 1] if i + 1 < len(header_rows) else len(raw_df)

                df = raw_df.iloc[start:end].reset_index(drop=True)
                df.columns = df.iloc[0]
                df = df[1:]

                df = df.loc[:, ~df.columns.astype(str).str.contains("^Unnamed")]
                df = df.dropna(how="all")

                if "Model Name" not in df.columns:
                    continue

                df = df[df["Model Name"].str.lower() == target_car.lower()]

                if df.empty:
                    continue

                if "Feature Category" in df.columns:
                    df["Feature Category"] = df["Feature Category"].ffill()

                company_names.add(sheet_name)

                feature_index = df.columns.get_loc("Feature")
                variant_columns = df.columns[feature_index + 1:]

                price_row = df[df["Feature Category"].astype(str).str.upper().str.contains("PRICE", na=False)]

                for _, row in df.iterrows():

                    feature_name = row["Feature"]
                    category_name = row.get("Feature Category", "Other") if "Feature Category" in df.columns else "Other"
                    if pd.isna(category_name) or str(category_name).strip() == "":
                        category_name = "Other"

                    if pd.isna(feature_name) or str(feature_name).strip().upper() == "PRICE":
                        continue

                    for variant in variant_columns:

                        val_raw = row[variant]
                        if isinstance(val_raw, pd.Series):
                            val_raw = val_raw.dropna().iloc[0] if not val_raw.dropna().empty else val_raw.iloc[0]
                        
                        value = str(val_raw).strip().lower()
                        temp_val = value.replace("✔", "yes").replace("✓", "yes").replace("✖", "no").replace("x", "no")
                        
                        is_available = False
                        if temp_val in ["no", "not available", "n", "0"]:
                            is_available = False
                        elif temp_val in ["yes", "available", "y", "1", "true", "standard", "s"]:
                            is_available = True
                        elif pd.notna(val_raw) and str(val_raw).strip() != "":
                            is_available = True

                        if is_available:
                            # Categorize always if available
                            cat_str = str(category_name).strip()
                            if cat_str not in categorized_features:
                                categorized_features[cat_str] = set()
                            
                            display_name = feature_name
                            if temp_val not in ["yes", "available", "y", "1", "true", "standard", "s"]:
                                display_name = f"{feature_name}: {str(val_raw).strip()}"
                            
                            categorized_features[cat_str].add(display_name)

                            price = "N/A"
                            if not price_row.empty and variant in price_row.columns:
                                price_val = price_row.iloc[0][variant]
                                price = str(price_val)

                            num_price = extract_price_num(price)

                            for bucket, (low, high) in price_ranges.items():
                                if low <= num_price < high:
                                    bucket_features[bucket].add(display_name)

        # PROGRESSIVE FEATURES
        previous_features = set()
        features_by_price = {}

        for bucket in price_ranges.keys():
            current = bucket_features[bucket]
            new_features = list(current - previous_features)
            features_by_price[bucket] = new_features
            previous_features.update(current)
            
        final_categorized = {k: list(v) for k, v in categorized_features.items()}

        final_result.append({
            "company": list(company_names),
            "car_model": target_car,
            "features_by_price": features_by_price,
            "categorized_features": final_categorized
        })

    return {"segment": segment, "data": final_result}