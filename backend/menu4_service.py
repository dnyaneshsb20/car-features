# menu4_service.py
import pandas as pd
import re
from collections import defaultdict

ICE_SHEETS = pd.read_excel("Variant_Features_ICE.xlsx", sheet_name=None, header=None)
EV_SHEETS = pd.read_excel("Variant_Features_EV.xlsx", sheet_name=None, header=None)


def extract_price_num(price_str):
    match = re.findall(r"\d+\.?\d*", str(price_str))
    return float(match[0]) if match else float("inf")


# 🔥 GET ALL CATEGORIES (for dropdown)
def get_categories(vehicle_type="ICE"):
    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS
    unique_categories = set()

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

            if "Feature Category" in df.columns:
                df["Feature Category"] = df["Feature Category"].ffill()
                unique_categories.update(df["Feature Category"].dropna().unique())

    remove_set = {"Feature Category", "PRICE"}

    return sorted([c for c in unique_categories if c not in remove_set])


# 🔥 GET FEATURES BY CATEGORY
def get_features(category, vehicle_type="ICE"):
    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS
    features_set = set()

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

            if "Feature Category" in df.columns and "Feature" in df.columns:
                df["Feature Category"] = df["Feature Category"].ffill()
                filtered_df = df[df["Feature Category"] == category]
                features_set.update(filtered_df["Feature"].dropna().unique())

    return sorted(list(features_set))


# 🔥 MAIN LOGIC
def menu4_logic(category, feature, vehicle_type="ICE"):
    sheets = ICE_SHEETS if vehicle_type == "ICE" else EV_SHEETS

    lowest_price_data = {}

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

            if "Feature" not in df.columns:
                continue

            df["Feature Category"] = df["Feature Category"].ffill()

            filtered_df = df[df["Feature"] == feature]

            if filtered_df.empty:
                continue

            for _, row in filtered_df.iterrows():

                model_name = row["Model Name"]

                feature_index = df.columns.get_loc("Feature")
                variant_columns = df.columns[feature_index + 1:]

                price_row = df[df["Feature Category"] == "PRICE"]

                for variant in variant_columns:

                    variant_val = row[variant]
                    if isinstance(variant_val, pd.Series):
                        variant_val = variant_val.dropna().iloc[0] if not variant_val.dropna().empty else variant_val.iloc[0]
                    
                    value = str(variant_val).strip()
                    value_lower = value.lower()

                    is_available = False
                    temp_val = value_lower.replace("✔", "yes").replace("✓", "yes").replace("✖", "no").replace("x", "no")
                    
                    if temp_val in ["no", "not available", "n", "0"]:
                        is_available = False
                    elif temp_val in ["yes", "y", "standard", "s", "true", "available", "1"]:
                        is_available = True
                    elif pd.notna(variant_val) and value != "":
                        is_available = True

                    if is_available:

                        price = "N/A"

                        if not price_row.empty and variant in price_row.columns:
                            price_val = price_row.iloc[0][variant]
                            if isinstance(price_val, pd.Series):
                                price_val = price_val.dropna().iloc[0] if not price_val.dropna().empty else price_val.iloc[0]

                            if pd.notna(price_val):
                                price = str(price_val)
                                price = " ".join(price.replace("\n", " ").split())

                        num_price = extract_price_num(price)

                        key = (sheet_name, model_name)

                        if key not in lowest_price_data or num_price < lowest_price_data[key][2]:
                            lowest_price_data[key] = (variant, price, num_price)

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