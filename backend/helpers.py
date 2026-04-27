# helpers.py
import re
import pandas as pd

def clean_text(text):
    text = str(text).lower()
    return re.sub(r'[^a-z0-9]', '', text)

def extract_price(price):
    match = re.findall(r"\d+\.?\d*", str(price))
    return float(match[0]) if match else None

def normalize_availability(val):
    if pd.isna(val):
        return None

    val = str(val).strip().lower()
    val = val.replace("✖", "x").replace("✔", "yes")

    if val in ["no", "not available", "n", "0", "x"]:
        return "not available"

    if val in ["yes", "available", "y", "1"]:
        return "available"

    return None