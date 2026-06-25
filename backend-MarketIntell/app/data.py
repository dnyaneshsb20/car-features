"""
data.py — Data loading, cleaning, and competitor mapping.

This module is a direct port of the business logic from Analysis.py.
No calculations have been altered; only the HTML-generation path has been removed.
"""

from __future__ import annotations

import functools
import operator
import sys
from pathlib import Path

import pandas as pd

# ─────────────────────────────────────────────────────────────────────────────
# COMPETITOR MAPPING  (Tata model → list of competitor "OEM Model" strings)
# Preserved exactly from Analysis.py
# ─────────────────────────────────────────────────────────────────────────────
TATA_COMPETITORS: dict[str, list[str]] = {
    "Punch":   ["Hyundai Exter", "Maruti Suzuki Fronx", "Renault Kiger",
                "Nissan Magnite", "Taisor"],
    "Nexon":   ["Maruti Suzuki Brezza", "Hyundai Venue", "Kia Sonet", "3XO"],
    "Sierra":  ["Renault Duster", "Kia Seltos", "Hyundai Creta", "Skoda Kushaq",
                "Volkswagen Taigun", "Maruti Suzuki Grand Vitara",
                "Hyryder", "Victoris"],
    "Altroz":  ["Baleno", "Hyundai i20", "Hyundai i20 N Line", "Glanza"],
    "Harrier": ["Mahindra XUV700", "Scorpio-N", "Jeep Compass", "Hyundai Tucson"],
    "Safari":  ["Hyundai Alcazar", "MG Hector Plus", "XUV7XO", "Scorpio-N"],
    "Tiago":   ["WagonR", "Hyundai Grand i10 Nios",
                "Maruti Suzuki Celerio", "Swift"],
    "Tigor":   ["Maruti Suzuki Dzire", "Hyundai Aura", "Honda Amaze"],
}

# ─────────────────────────────────────────────────────────────────────────────
# CONSTANTS
# ─────────────────────────────────────────────────────────────────────────────
MONTH_ORDER = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]
MONTH_SHORT = {m: m[:3] for m in MONTH_ORDER}

OEM_PALETTE: dict[str, str] = {
    "Tata Motors":    "#e05c1a",
    "Hyundai":        "#1a56db",
    "Maruti Suzuki":  "#059669",
    "Toyota":         "#d97706",
    "Mahindra":       "#7c3aed",
    "Kia":            "#db2777",
    "Honda":          "#0891b2",
    "Renault":        "#b45309",
    "Nissan":         "#be123c",
    "Skoda":          "#065f46",
    "Volkswagen":     "#1e3a5f",
    "Jeep":           "#374151",
    "MG":             "#9333ea",
}
DEFAULT_COLOR = "#6b7280"

REGION_PALETTE: dict[str, str] = {
    "South": "#1a56db",
    "North": "#059669",
    "West":  "#d97706",
    "East":  "#9333ea",
}


# ─────────────────────────────────────────────────────────────────────────────
# DATA LOADING & CLEANING
# Ported verbatim from Analysis.py → load_and_clean()
# ─────────────────────────────────────────────────────────────────────────────

def parse_lakh(val) -> float:
    """Parse monetary value strings like '1.5L' or '1.5 Lakh' → float."""
    if pd.isna(val):
        return 0.0
    s = str(val).strip().upper().replace("LAKH", "").replace("L", "").strip()
    try:
        return float(s)
    except ValueError:
        return 0.0


def load_and_clean(csv_path: str) -> pd.DataFrame:
    """
    Load and clean the offer intelligence data.
    Excludes EV models and rows not mapped to the Tata competitor matrix.
    Returns a DataFrame with normalised columns ready for downstream processing.
    """
    import json, re

    try:
        if csv_path.endswith(".ts"):
            with open(csv_path, "r", encoding="utf-8") as f:
                content = f.read()
            arr_str = re.search(r'\[\s*\{.*\}\s*\]', content, re.DOTALL).group(0)
            data = json.loads(arr_str)
            df = pd.DataFrame(data)
        else:
            df = pd.read_csv(csv_path, encoding="windows-1252")
    except Exception as e:
        print(f"Error reading file {csv_path}: {e}. Falling back to default CSV.")
        df = pd.read_csv("offer_intelligence.csv", encoding="windows-1252")
        
    df.columns = [c.strip() for c in df.columns]

    required = {"Region", "City", "OEM", "Model Name", "Month", "Year", "Monetary Value"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Data is missing columns: {missing}")

    # Fill NaN/None with string "nan" to prevent apply errors
    for col in df.select_dtypes("object").columns:
        df[col] = df[col].astype(str).str.strip().replace("nan", "nan").replace("None", "nan")

    df["MV"]        = df["Monetary Value"].apply(parse_lakh)
    df["Model"]     = df["Model Name"].str.strip()
    df["oem_model"] = df["OEM"].str.strip() + " " + df["Model"]

    # Exclude EV models
    ev_mask = (
        df["Model"].str.contains(r"\bEV\b|electric", case=False, na=False) |
        df["Model Name"].str.contains(r"\bEV\b|electric", case=False, na=False)
    )
    df = df[~ev_mask]

    # Keep only mapped models
    allowed_tata  = [m.lower() for m in TATA_COMPETITORS.keys()]
    allowed_comps = [c.lower() for comps in TATA_COMPETITORS.values() for c in comps]

    def is_mapped_row(row):
        oem            = str(row["OEM"]).strip().lower()
        model          = str(row["Model"]).lower()
        full_oem_model = str(row["oem_model"]).lower()
        if oem == "tata motors":
            return model in allowed_tata
        return any(comp in full_oem_model for comp in allowed_comps)

    df = df[df.apply(is_mapped_row, axis=1)].copy()

    df["month_num"]   = df["Month"].map({m: i + 1 for i, m in enumerate(MONTH_ORDER)})
    df["month_num"]   = df["month_num"].fillna(0).astype(int)
    df["year_month"]  = df["Year"].astype(int) * 100 + df["month_num"]
    df["month_label"] = df["Month"].map(MONTH_SHORT) + " " + df["Year"].astype(str).str[-2:]

    return df


# ─────────────────────────────────────────────────────────────────────────────
# COMPETITOR MATCHING
# Ported verbatim from Analysis.py → build_competitor_map()
# ─────────────────────────────────────────────────────────────────────────────

def build_competitor_map(df: pd.DataFrame) -> dict:
    """
    Build per-Tata-model dicts of Tata rows vs competitor rows.
    Structure:  { tata_model: { tata_rows, comp_rows, competitors } }
    """
    result   = {}
    df_lower = df["oem_model"].str.lower()

    for tata_model, competitors in TATA_COMPETITORS.items():
        tata_mask = (
            (df["OEM"].str.strip().str.lower() == "tata motors") &
            (df["Model"].str.lower() == tata_model.lower())
        )
        comp_masks = [df_lower.str.contains(c.lower(), regex=False) for c in competitors]
        if comp_masks:
            comp_mask = functools.reduce(operator.or_, comp_masks)
        else:
            comp_mask = pd.Series([False] * len(df), index=df.index)

        result[tata_model] = {
            "tata_rows":  df[tata_mask].copy(),
            "comp_rows":  df[comp_mask].copy(),
            "competitors": competitors,
        }
    return result


# ─────────────────────────────────────────────────────────────────────────────
# DERIVED METADATA
# ─────────────────────────────────────────────────────────────────────────────

def get_recent_3_labels(df: pd.DataFrame) -> list[str]:
    """Return month_label strings for the 3 most recent months in the dataset."""
    months_sorted = sorted(df["year_month"].unique())
    recent_3_ym   = months_sorted[-3:] if len(months_sorted) >= 3 else months_sorted
    return (
        df[df["year_month"].isin(recent_3_ym)][["year_month", "month_label"]]
        .drop_duplicates()
        .sort_values("year_month")["month_label"]
        .tolist()
    )


def get_months_ordered(df: pd.DataFrame) -> list[str]:
    """Return all month_label strings in chronological order."""
    return (
        df[["year_month", "month_label"]]
        .drop_duplicates()
        .sort_values("year_month")["month_label"]
        .tolist()
    )


def get_filter_options(df: pd.DataFrame) -> dict:
    """Return distinct values for each filter dimension."""
    model_oem_map: dict[str, str] = {}
    for _, row in df[["Model", "OEM"]].drop_duplicates().iterrows():
        model_oem_map.setdefault(row["Model"], str(row["OEM"]))

    return {
        "regions": sorted(df["Region"].dropna().unique().tolist()),
        "cities":  sorted(df["City"].dropna().unique().tolist()),
        "oems":    sorted(df["OEM"].dropna().unique().tolist()),
        "models":  sorted(df["Model"].dropna().unique().tolist()),
        "model_oem_map": model_oem_map,
    }
