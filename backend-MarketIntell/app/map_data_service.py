"""
data_service.py
===============
Reusable data-processing layer extracted from offer_insights.py.
All logic is preserved exactly as the original script – no behaviour changes.

This module is imported by the FastAPI app (map_api.py) and can also
be imported by any future backend service that needs access to the same
processed DataFrame.
"""

import json
import os
import re
import warnings

import numpy as np
import pandas as pd

warnings.filterwarnings("ignore")

# ─────────────────────────────────────────────────────────────────────────────
#  CONFIGURATION  – set env vars to override at runtime
# ─────────────────────────────────────────────────────────────────────────────
DATA_PATH        = os.environ.get("OFFER_DATA_PATH", r"..\For Dynanesh\src\data\marketingintelligence-data.ts")
CITY_COORDS_FILE = os.environ.get("OFFER_COORDS_FILE", "city_coordinates_cache.json")

MONTH_ORDER = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

# Tata model → competitor mapping (identical to offer_insights.py)
TATA_COMPETITOR_MAP = {
    "Punch":   ["Hyundai Exter", "Maruti Suzuki Fronx", "Renault Kiger",
                "Nissan Magnite", "Toyota Urban Cruiser Taisor"],
    "Nexon":   ["Maruti Suzuki Brezza", "Hyundai Venue", "Kia Sonet", "Mahindra 3XO"],
    "Sierra":  ["Renault Duster", "Kia Seltos", "Hyundai Creta", "Skoda Kushaq",
                "Volkswagen Taigun", "Maruti Suzuki Grand Vitara",
                "Toyota Urban Cruiser Hyryder", "Maruti Victoris"],
    "Altroz":  ["Maruti Baleno", "Hyundai i20", "Hyundai i20 N Line", "Toyota Glanza"],
    "Harrier": ["Mahindra XUV700", "Scorpio-N", "Jeep Compass", "Hyundai Tucson"],
    "Safari":  ["Hyundai Alcazar", "MG Hector Plus", "Mahindra XUV 7XO", "Scorpio-N"],
    "Tiago":   ["Maruti Suzuki Wagon R", "Hyundai Grand i10 Nios",
                "Maruti Suzuki Celerio", "Maruti Swift"],
    "Tigor":   ["Maruti Suzuki Dzire", "Hyundai Aura", "Honda Amaze"],
}


# ─────────────────────────────────────────────────────────────────────────────
#  HELPERS  (identical to offer_insights.py)
# ─────────────────────────────────────────────────────────────────────────────

def parse_monetary(val) -> float:
    """Convert '1.5L' → 150000 | '0.5L' → 50000 | anything else → NaN"""
    if pd.isna(val):
        return np.nan
    s = str(val).strip().upper().replace(",", "")
    m = re.search(r"([\d.]+)\s*L", s)
    if m:
        return float(m.group(1)) * 1e5
    try:
        return float(s)
    except ValueError:
        return np.nan


def normalize_model_name(name: str) -> str:
    """
    Normalize model names for fuzzy comparison
    WITHOUT merging EV and non-EV variants.
    (Identical to offer_insights.py)
    """
    if pd.isna(name):
        return ""
    name = str(name).lower().strip()
    remove_words = [
        "tata", "hyundai", "mahindra", "maruti", "suzuki",
        "toyota", "kia", "honda", "renault", "nissan",
        "jeep", "mg", "volkswagen", "skoda",
    ]
    for word in remove_words:
        name = re.sub(rf"\b{word}\b", "", name)
    name = re.sub(r"[^a-z0-9]", "", name)
    return name


# ─────────────────────────────────────────────────────────────────────────────
#  DATA LOADING  (identical logic to offer_insights.py)
# ─────────────────────────────────────────────────────────────────────────────

def load_data(path: str = DATA_PATH) -> pd.DataFrame:
    import json, re
    
    try:
        if path.endswith(".ts"):
            with open(path, "r", encoding="utf-8") as f:
                content = f.read()
            arr_str = re.search(r'\[\s*\{.*\}\s*\]', content, re.DOTALL).group(0)
            data = json.loads(arr_str)
            df = pd.DataFrame(data)
        else:
            df = pd.read_csv(path, encoding="cp1252")
    except Exception as e:
        print(f"Error reading file {path}: {e}. Falling back to default CSV.")
        df = pd.read_csv("offer_intelligence.csv", encoding="cp1252")

    for col in df.select_dtypes("object").columns:
        df[col] = df[col].astype(str).str.strip().replace("nan", "nan").replace("None", "nan")

    # fix non-breaking space variant in city names
    df["City"] = df["City"].str.replace("\xa0", "", regex=False).str.strip()

    df["Monetary_Numeric"] = df["Monetary Value"].apply(parse_monetary)
    df["Period"]           = df["Month"].astype(str) + " " + df["Year"].astype(str)
    df["Month_Num"]        = pd.Categorical(df["Month"], categories=MONTH_ORDER, ordered=True)
    df["Period_Sort"]      = (
        df["Year"].astype(int) * 100
        + df["Month"]
        .map({m: i for i, m in enumerate(MONTH_ORDER)})
        .fillna(0)
        .astype(int)
    )

    # Remove EV data completely (identical to offer_insights.py)
    ev_pattern = r"\bev\b|\belectric\b"
    df = df[
        ~df["Model Name"].astype(str).str.lower().str.contains(ev_pattern, regex=True, na=False)
    ].copy()

    return df


def load_city_coordinates(path: str = CITY_COORDS_FILE) -> dict:
    if not os.path.exists(path):
        raise FileNotFoundError(f"City coordinates file not found: {path}")
    with open(path, "r", encoding="utf-8") as f:
        raw_coords = json.load(f)
    # Normalise keys (identical to offer_insights.py)
    return {str(city).strip().lower(): values for city, values in raw_coords.items()}


# ─────────────────────────────────────────────────────────────────────────────
#  FILTER HELPERS
# ─────────────────────────────────────────────────────────────────────────────

def filter_df(
    df: pd.DataFrame,
    cities:  list | None = None,
    oems:    list | None = None,
    models:  list | None = None,
    periods: list | None = None,
    regions: list | None = None,
) -> pd.DataFrame:
    mask = pd.Series(True, index=df.index)
    if regions:
        mask &= df["Region"].isin(regions)
    if cities:
        mask &= df["City"].isin(cities)
    if oems:
        mask &= df["OEM"].isin(oems)
    if models:
        mask &= df["Model Name"].isin(models)
    if periods:
        mask &= df["Period"].isin(periods)
    return df[mask]


def get_last_n_months(df: pd.DataFrame, n: int = 3) -> list[str]:
    combos = (
        df[["Year", "Month_Num", "Month", "Period_Sort"]]
        .drop_duplicates()
        .sort_values("Period_Sort")
    )
    last = combos.tail(n)
    return [f"{row['Month']} {row['Year']}" for _, row in last.iterrows()]


# ─────────────────────────────────────────────────────────────────────────────
#  ALLOWED-MODELS LOGIC  (identical to make_regional_heatmap in offer_insights.py)
# ─────────────────────────────────────────────────────────────────────────────

def build_allowed_models(records: list[dict]) -> set[str]:
    """
    Returns the set of model strings that appear in the TATA_COMPETITOR_MAP
    (same logic as the HTML generation in offer_insights.py).
    """
    allowed_normalized = set()
    for tata_model, competitors in TATA_COMPETITOR_MAP.items():
        allowed_normalized.add(normalize_model_name(tata_model))
        for comp in competitors:
            allowed_normalized.add(normalize_model_name(comp))

    filtered_models: set[str] = set()
    for r in records:
        model = str(r["model"]).strip()
        if not model or model.lower() in ["nan", "none"]:
            continue
        norm = normalize_model_name(model)
        for allowed in allowed_normalized:
            if allowed in norm or norm in allowed:
                filtered_models.add(model)
                break
    return filtered_models


# ─────────────────────────────────────────────────────────────────────────────
#  RECORDS BUILDER  (converts DataFrame rows → list of dicts for the map)
# ─────────────────────────────────────────────────────────────────────────────

def build_records(df: pd.DataFrame, city_coords: dict) -> list[dict]:
    """
    Converts every row in df to a flat dict that mirrors exactly what the
    original offer_insights.py embedded in ALL_DATA inside the HTML file.
    Rows whose city has no known coordinates are skipped.
    """
    records = []
    missing_cities: set[str] = set()

    for _, row in df.iterrows():
        original_city = str(row["City"]).strip()
        city_key      = original_city.strip().lower()

        if city_key not in city_coords:
            missing_cities.add(original_city)
            continue

        lat = city_coords[city_key]["lat"]
        lon = city_coords[city_key]["lon"]

        records.append({
            "city":        original_city,
            "region":      str(row["Region"]).strip() if pd.notna(row["Region"]) else "",
            "oem":         str(row["OEM"]).strip()         if pd.notna(row["OEM"])         else "",
            "dealer":      str(row["Dealer Name"]).strip() if pd.notna(row["Dealer Name"]) else "Unknown",
            "model":       str(row["Model Name"]).strip()  if pd.notna(row["Model Name"])  else "",
            "period":      row["Period"],
            "period_sort": int(row["Period_Sort"]),
            "monetary":    None if pd.isna(row["Monetary_Numeric"]) else float(row["Monetary_Numeric"]),
            "lat":         lat,
            "lon":         lon,
        })

    if missing_cities:
        print(f"[data_service] ⚠  No coordinates for: {', '.join(sorted(missing_cities))}")

    return records


# ─────────────────────────────────────────────────────────────────────────────
#  MAP-DATA AGGREGATION  (mirrors the JS render() function in offer_insights.py)
# ─────────────────────────────────────────────────────────────────────────────

def _intensity_color(pct: float) -> str:
    """Map 0-1 intensity percentage to a hex colour (identical to the JS logic)."""
    if pct > 0.75:
        return "#ff2200"
    if pct > 0.50:
        return "#ff8800"
    if pct > 0.25:
        return "#ffee00"
    return "#44cc44"


def aggregate_map_data(
    records:        list[dict],
    allowed_models: set[str],
    cities:         list[str] | None = None,
    oems:           list[str] | None = None,
    models:         list[str] | None = None,
    tml_model:      str | None = None,
    periods:        list[str] | None = None,
    regions:        list[str] | None = None,
) -> dict:
    """
    Applies filters and aggregates records into per-city marker data,
    heatmap points, and summary statistics.

    The aggregation logic (MAX offer per city, radius scaling, colour bands)
    is a direct Python port of the JS render() function in offer_insights.py.

    Returns
    -------
    {
        "markers": [ { city, lat, lon, total, maxOffer, count,
                        oems, models, radius, color,
                        tooltipLabel, popupHtml } ],
        "heatmap":  [ [lat, lon, intensity_0_to_1], … ],
        "stats": { citiesCount, oemsCount, recordsCount, totalMonetary },
    }
    """
    # ── 1. Filter records (mirrors JS filter logic) ───────────────────────────
    target_models = set()
    if tml_model and tml_model in TATA_COMPETITOR_MAP:
        allowed_normalized = set()
        allowed_normalized.add(normalize_model_name(tml_model))
        for comp in TATA_COMPETITOR_MAP[tml_model]:
            allowed_normalized.add(normalize_model_name(comp))
        
        for allowed_mod in allowed_models:
            norm = normalize_model_name(allowed_mod)
            for an in allowed_normalized:
                if an in norm or norm in an:
                    target_models.add(allowed_mod)
                    break
    elif models:
        target_models = set(models)

    def keep(r: dict) -> bool:
        if regions and r["region"] not in regions:
            return False
        if cities  and r["city"]   not in cities:
            return False
        if oems and not tml_model and r["oem"] not in oems:
            return False
        if target_models and r["model"] not in target_models:
            return False
        if periods and r["period"] not in periods:
            return False
        return True

    filtered = [r for r in records if keep(r)]

    # ── 2. Aggregate per city (mirrors JS forEach / byCity logic) ─────────────
    by_city: dict[str, dict] = {}

    for r in filtered:
        # Only count models in the allowed set (identical to JS: if (!ALL_MODELS.includes(r.model)) return)
        if r["model"] not in allowed_models:
            continue

        city = r["city"]
        if city not in by_city:
            by_city[city] = {
                "lat":      r["lat"],
                "lon":      r["lon"],
                "region":   r["region"],
                "total":    0.0,
                "maxOffer": 0.0,
                "count":    0,
                "oems":     set(),
                "models":   set(),
                "dealers_data": {},
            }

        c = by_city[city]

        if r["monetary"] is not None:
            c["maxOffer"] = max(c["maxOffer"], r["monetary"])
            c["total"]    = c["maxOffer"]          # total shown on map = max value (identical to JS)
            c["count"]   += 1

            oem = r["oem"] or "Unknown"
            model_name = r["model"] or "Unknown"
            dk = (oem, model_name)
            if dk not in c["dealers_data"]:
                c["dealers_data"][dk] = {"min": r["monetary"], "max": r["monetary"]}
            else:
                c["dealers_data"][dk]["min"] = min(c["dealers_data"][dk]["min"], r["monetary"])
                c["dealers_data"][dk]["max"] = max(c["dealers_data"][dk]["max"], r["monetary"])

        if r["oem"]:
            c["oems"].add(r["oem"])

        if r["model"] and r["model"] in allowed_models:
            c["models"].add(r["model"])

    if not by_city:
        return {
            "markers": [],
            "heatmap": [],
            "stats": {"citiesCount": 0, "oemsCount": 0, "recordsCount": 0, "totalMonetary": 0.0},
        }

    max_val = max((v["total"] for v in by_city.values()), default=1) or 1

    # ── 3. Build marker list ──────────────────────────────────────────────────
    markers = []
    for city, v in by_city.items():
        val = v["total"]
        if val <= 50000:
            pct = (val / 50000) * 0.25 if val > 0 else 0.0
        elif val <= 150000:
            pct = 0.25 + ((val - 50000) / 100000) * 0.25
        elif val <= 250000:
            pct = 0.50 + ((val - 150000) / 100000) * 0.25
        else:
            pct = min(1.0, 0.75 + ((val - 250000) / 100000) * 0.25)
            
        radius = max(8, min(26, pct * 26))
        color  = _intensity_color(pct)

        tot_l  = v["total"] / 1e5
        oem_list   = sorted(v["oems"])
        model_list = sorted(v["models"])
        
        dealer_rows = []
        for (oem, model_name), vals in v["dealers_data"].items():
            dealer_rows.append({
                "oem": oem,
                "model": model_name,
                "min": vals["min"],
                "max": vals["max"]
            })
            
        dealer_rows.sort(key=lambda x: x["max"], reverse=True)
        
        table_html = (
            '<table style="width:100%; border-collapse: collapse;">'
            '<tr>'
            '<th style="position: sticky; top: 0; background: #fff; z-index: 10; text-align:left; border-bottom:1px solid #ccc; padding:4px;">OEM</th>'
            '<th style="position: sticky; top: 0; background: #fff; z-index: 10; text-align:left; border-bottom:1px solid #ccc; padding:4px;">Model Name</th>'
            '<th style="position: sticky; top: 0; background: #fff; z-index: 10; text-align:right; border-bottom:1px solid #ccc; padding:4px; white-space:nowrap;">Min Offer</th>'
            '<th style="position: sticky; top: 0; background: #fff; z-index: 10; text-align:right; border-bottom:1px solid #ccc; padding:4px; white-space:nowrap;">Max Offer</th>'
            '</tr>'
        )
        for row in dealer_rows:
            min_l = f"₹{row['min']/1e5:.2f}L" if row['min'] else "-"
            max_l = f"₹{row['max']/1e5:.2f}L" if row['max'] else "-"
            table_html += (
                '<tr>'
                f'<td style="padding:4px;">{row["oem"]}</td>'
                f'<td style="padding:4px;">{row["model"]}</td>'
                f'<td style="text-align:right; padding:4px; white-space:nowrap;">{min_l}</td>'
                f'<td style="text-align:right; padding:4px; white-space:nowrap;">{max_l}</td>'
                '</tr>'
            )
        table_html += '</table>'
        
        popup_html = (
            f'<div class="cpop" style="max-height: 250px; overflow-y: auto;">'
            f'<h3>{city}</h3>'
            f'{table_html}'
            f'</div>'
        )

        markers.append({
            "city":         city,
            "region":       v["region"],
            "lat":          v["lat"],
            "lon":          v["lon"],
            "total":        v["total"],
            "pct":          round(pct, 4),
            "maxOffer":     v["maxOffer"],
            "count":        v["count"],
            "oems":         oem_list,
            "models":       model_list,
            "radius":       round(radius, 2),
            "color":        color,
            "tooltipLabel": f"₹{tot_l:.2f}L",
            "popupHtml":    popup_html,
        })

    # ── 4. Heatmap points  [lat, lon, normalised_intensity] ──────────────────
    heatmap = [
        [m["lat"], m["lon"], m["pct"]]
        for m in markers
        if m["total"] > 0
    ]

    # ── 5. Summary statistics ─────────────────────────────────────────────────
    total_monetary    = sum(r["monetary"] or 0 for r in filtered)
    all_oems_in_view  = {r["oem"] for r in filtered if r["oem"]}

    stats = {
        "citiesCount":   len(by_city),
        "oemsCount":     len(all_oems_in_view),
        "recordsCount":  len(filtered),
        "totalMonetary": total_monetary,
    }

    return {"markers": markers, "heatmap": heatmap, "stats": stats}


# ─────────────────────────────────────────────────────────────────────────────
#  FILTER OPTIONS  (all unique values for the four dropdown filters)
# ─────────────────────────────────────────────────────────────────────────────

def get_filter_options(records: list[dict], allowed_models: set[str]) -> dict:
    """
    Returns the four sorted lists that populate the filter dropdowns.
    Mirrors the ALL_CITIES / ALL_OEMS / ALL_MODELS / ALL_PERIODS derivation
    in offer_insights.py.
    """
    all_regions = sorted({r["region"] for r in records if r["region"]})
    all_cities  = sorted({r["city"]   for r in records})
    all_oems    = sorted({r["oem"]    for r in records if r["oem"]})
    all_models  = sorted(
        m for m in allowed_models
        if m and str(m).strip() and str(m).lower() not in ["nan", "none"]
    )

    # Chronological period order (identical to offer_insights.py)
    seen_ps: dict[str, int] = {}
    for r in records:
        seen_ps[r["period"]] = r["period_sort"]
    all_periods = sorted(seen_ps, key=lambda p: seen_ps[p])

    return {
        "regions": all_regions,
        "cities":  all_cities,
        "oems":    all_oems,
        "models":  all_models,
        "periods": all_periods,
    }
