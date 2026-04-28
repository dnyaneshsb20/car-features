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

price_ranges = {
    "4-8 L": (4, 8),
    "8-12 L": (8, 12),
    "12-16 L": (12, 16),
    "16-20 L": (16, 20),
    "20-24 L": (20, 24),
    "24-50 L": (24, 50)
}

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

                company_names.add(sheet_name)

                feature_index = df.columns.get_loc("Feature")
                variant_columns = df.columns[feature_index + 1:]

                price_row = df[df["Feature Category"] == "PRICE"]

                for _, row in df.iterrows():

                    feature_name = row["Feature"]

                    if feature_name == "PRICE":
                        continue

                    for variant in variant_columns:

                        value = str(row[variant]).strip().lower()

                        if value in ["✔", "✓", "yes", "available", "y", "1", "true"]:

                            price = "N/A"
                            if not price_row.empty and variant in price_row.columns:
                                price_val = price_row.iloc[0][variant]
                                price = str(price_val)

                            num_price = extract_price_num(price)

                            for bucket, (low, high) in price_ranges.items():
                                if low <= num_price < high:
                                    bucket_features[bucket].add(feature_name)

        # PROGRESSIVE FEATURES
        previous_features = set()
        features_by_price = {}

        for bucket in price_ranges.keys():
            current = bucket_features[bucket]
            new_features = list(current - previous_features)
            features_by_price[bucket] = new_features
            previous_features.update(current)

        final_result.append({
            "company": list(company_names),
            "car_model": target_car,
            "features_by_price": features_by_price
        })

    return {"segment": segment, "data": final_result}