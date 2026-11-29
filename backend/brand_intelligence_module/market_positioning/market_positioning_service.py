"""
Car Variant Comparator — Complete Backend
==========================================
Reads features.xlsx  (OEM sheets → model blocks → variant feature matrix)
      pricing.xlsx   (OEM sheets → model rows  → variant prices)

Root-cause fix included:
  TATA & Hyundai sheets use Title Case category names ("Safety Features")
  while all other OEMs use sentence case ("Safety features").
  All categories are normalised to lowercase before storage so scoring
  and comparison work uniformly across every OEM.

Public API  →  CarComparatorBackend
  .list_oems()
  .list_models(oem)
  .list_variants(oem, model)
  .get_price_range(oem, model)
  .get_variant_prices(oem, model)      → {short_variant: price_lakh}
  .get_feature_matrix(oem, model)
  .compare(tata_model, tata_variant,
           rival1_model, rival1_variant,
           rival2_model=None, rival2_variant=None,
           hide_common=False)

Usage:
    python car_comparator_backend.py features.xlsx pricing.xlsx

Dependencies:
    pip install openpyxl
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Optional
try:
    from .db import get_db_connection, DB_PATH
except (ImportError, ValueError):
    try:
        from db import get_db_connection, DB_PATH
    except (ImportError, ValueError):
        from db_utils import get_db_connection, DB_PATH
import pandas as pd


# ─────────────────────────────────────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────────────────────────────────────

AVAILABLE = "Available"

# Keys are LOWERCASE — categories from the sheet are lowercased before lookup
CATEGORY_WEIGHTS: dict[str, float] = {
    "safety":                           0.20,
    "adas feature":                     0.10,
    "comfort & convenience":            0.15,
    "entertainment & communication":    0.10,
    "advance internet feature":         0.08,
    "exterior":                         0.05,
    "interior":                         0.05,
    "charging":                         0.05,
    "dimensions & capacity":            0.05,
    "engine & transmission":            0.07,
    "fuel & performance":               0.05,
    "suspension, steering & brakes":    0.05,
}

# Display names (Title Case) for the scorecard
CATEGORY_DISPLAY: dict[str, str] = {
    "safety":                           "Safety",
    "adas feature":                     "ADAS Feature",
    "comfort & convenience":            "Comfort & Convenience",
    "entertainment & communication":    "Entertainment & Communication",
    "advance internet feature":         "Advance Internet Feature",
    "exterior":                         "Exterior",
    "interior":                         "Interior",
    "charging":                         "Charging",
    "dimensions & capacity":            "Dimensions & Capacity",
    "engine & transmission":            "Engine & Transmission",
    "fuel & performance":               "Fuel & Performance",
    "suspension, steering & brakes":    "Suspension, Steering & Brakes",
}

# Canonical order for output
CATEGORY_ORDER = list(CATEGORY_WEIGHTS.keys())

# features.xlsx sheet name → canonical OEM key
FEAT_SHEET_TO_OEM: dict[str, str] = {
    "TATA":          "TATA",
    "HYUNDAI":       "Hyundai",
    "RENAULT":       "Renault",
    "NISSAN":        "Nissan",
    "TOYOTA":        "Toyota",
    "MAHINDRA":      "Mahindra",
    "KIA":           "KIA",
    "SKODA":         "Skoda",
    "VOLKSWAGEN":    "Volkswagen",
    "JEEP":          "Jeep",
    "MG MOTOR":      "MG Motors",
    "HONDA":         "Honda",
    "MARUTI SUZUKI": "Maruti Suzuki",
    "VINFAST":       "VinFast",
    "BYD":           "BYD",
}


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _parse_price(raw) -> Optional[float]:
    if not raw:
        return None
    m = re.search(r"[\d.]+", str(raw))
    return float(m.group()) if m else None


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", str(text).strip().lower())


def _normalise_category(raw: str) -> str:
    """
    Normalise category names to lowercase so Title Case ("Safety Features")
    and sentence case ("Safety features") are treated identically.
    """
    return raw.strip().lower()


def _best_price_match(short_variant: str,
                      pricing_rows: list[tuple]) -> Optional[float]:
    """
    Match a short variant name (e.g. "Adventure") against full pricing names
    (e.g. "Punch Adventure").  Returns the first matched price or None.

    Strategy (in order):
      1. Exact match on full name
      2. Full name ends with " <short_variant>"
      3. Short variant appears as a word-sequence inside full name
      4. All tokens of short variant are a subset of full name tokens
    """
    sv = _norm(short_variant)
    sv_tokens = set(sv.split())
    stop = {"the", "a", "an", "and", "or", "for", "with", "of"}

    for full_name, price in pricing_rows:
        fn = _norm(full_name)
        fn_tokens = set(fn.split())

        if fn == sv:
            return price
        if fn.endswith(" " + sv):
            return price
        if (" " + sv + " ") in (" " + fn + " "):
            return price
        sig = sv_tokens - stop
        if sig and sig.issubset(fn_tokens):
            return price

    return None


FALSY_VALUES = {'no', 'not available', 'false', 'none', '-', 'x', '✖', '', '0', 'null', 'undefined'}

LOWER_IS_BETTER_KEYWORDS = [
    '0-100', 'turning radius', 'quarter mile', '100-0', '80-0', '60-0', 'braking distance'
]

def _parse_spec_number(val_str) -> Optional[float]:
    if val_str is None:
        return None
    s = str(val_str).strip()
    m = re.search(r'([0-9]+(?:\.[0-9]+)?)', s)
    if m:
        try:
            return float(m.group(1))
        except:
            return None
    return None

def _is_feature_truthy(v) -> bool:
    if v is None:
        return False
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return v > 0
    s = str(v).strip().lower()
    return s not in FALSY_VALUES

def _get_feature_tier(feat_name: str, val_str: str) -> Optional[int]:
    f = feat_name.lower()
    s = str(val_str).lower()
    if 'transmission' in f:
        if any(x in s for x in ['auto', 'amt', 'dct', 'dca', 'cvt', 'at']):
            return 2
        if 'manual' in s:
            return 1
    if 'gearbox' in f:
        is_auto = any(x in s for x in ['amt', 'dct', 'dca', 'auto', 'cvt', 'at'])
        num = _parse_spec_number(s) or 5
        return (2 if is_auto else 1) * 10 + int(num)
    if any(k in f for k in ['sensor', 'window', 'charger', 'cup holder', 'headrest', 'power outlet']):
        if 'front & rear' in s or 'front and rear' in s or 'all windows' in s:
            return 2
        if 'front' in s or 'rear' in s or 'driver' in s:
            return 1
    if 'steering' in f:
        if 'reach' in s or 'telescopic' in s:
            return 2
        if 'height' in s or 'tilt' in s:
            return 1
    if 'brake' in f:
        if 'disc' in s:
            return 2
        if 'drum' in s:
            return 1
    if 'fold' in f:
        if 'split' in s:
            return 2
        if 'bench' in s:
            return 1
    return None

def _compare_feature(feat: str, cat: str, valA, valB) -> int:
    sA = str(valA).strip() if valA is not None else ''
    sB = str(valB).strip() if valB is not None else ''
    if sA.lower() == sB.lower():
        return 0
    tA = _is_feature_truthy(valA)
    tB = _is_feature_truthy(valB)
    if tA and not tB:
        return 1
    if not tA and tB:
        return -1
    if not tA and not tB:
        return 0
    f_lower = feat.lower()
    tierA = _get_feature_tier(feat, sA)
    tierB = _get_feature_tier(feat, sB)
    if tierA is not None and tierB is not None:
        if tierA > tierB:
            return 1
        if tierA < tierB:
            return -1
        return 0
    if not any(k in f_lower for k in ['emission', 'engine type', 'fuel supply', 'battery type', 'suspension']):
        nA = _parse_spec_number(sA)
        nB = _parse_spec_number(sB)
        if nA is not None and nB is not None and nA != nB:
            is_lower_better = any(k in f_lower for k in LOWER_IS_BETTER_KEYWORDS)
            if is_lower_better:
                return 1 if nA < nB else -1
            else:
                return 1 if nA > nB else -1
    return 0



# ─────────────────────────────────────────────────────────────────────────────
# Data Loader
# ─────────────────────────────────────────────────────────────────────────────

class CarDataLoader:
    """
    self.features  →  {oem: {model: {normalised_category: {feature: {variant: bool}}}}}
    self.variants  →  {oem: {model: [variant, ...]}}   ordered
    self.pricing   →  {oem: {pricing_model_key: [(full_variant_name, price)]}}
    """

    def __init__(self, vehicle_type: str = "ICE") -> None:
        self.features: dict = {}
        self.variants: dict = {}
        self.pricing:  dict = {}
        
        self.vehicle_type = vehicle_type
                
        self._load_from_mysql()

    def _get_db_connection(self):
        return get_db_connection()

    def _load_from_mysql(self) -> None:
        conn = self._get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # 1. Load Variants and Pricing
        query_variants = """
            SELECT 
                c.company_name as oem,
                m.model_name,
                v.variant_name,
                v.price_lakhs,
                v.variant_tag
            FROM variants v
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE vt.type_name = ?
        """
        cursor.execute(query_variants, (self.vehicle_type,))
        for row in cursor.fetchall():
            raw_oem = str(row['oem']).upper()
            oem = FEAT_SHEET_TO_OEM.get(raw_oem, row['oem'])
            model = row['model_name']
            variant = row['variant_name']
            price = row['price_lakhs']
            
            vlist = self.variants.setdefault(oem, {}).setdefault(model, [])
            if variant not in vlist:
                vlist.append(variant)
                
            if price is not None:
                parsed_price = float(price)
                (self.pricing
                 .setdefault(oem, {})
                 .setdefault(model, [])
                 .append((variant, parsed_price)))
                 
            tag = row.get('variant_tag')
            if tag and str(tag).strip().lower() != "not available":
                (self.features
                 .setdefault(oem, {})
                 .setdefault(model, {})
                 .setdefault("tag", {})
                 .setdefault("tag", {}))[variant] = str(tag).strip()
                 
        # 2. Load Features
        query_features = """
            SELECT 
                c.company_name as oem,
                m.model_name,
                fc.category_name,
                f.feature_name,
                v.variant_name,
                vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
            WHERE vt.type_name = ?
        """
        cursor.execute(query_features, (self.vehicle_type,))
        for row in cursor.fetchall():
            raw_oem = str(row['oem']).upper()
            oem = FEAT_SHEET_TO_OEM.get(raw_oem, row['oem'])
            model = row['model_name']
            cat = row['category_name']
            feature = row['feature_name']
            variant = row['variant_name']
            val = row['feature_value']
            
            if not feature or str(feature).strip().upper() == "PRICE":
                continue
                
            cur_category = _normalise_category(str(cat))
            feature_str = str(feature).strip()
            
            (self.features
             .setdefault(oem, {})
             .setdefault(model, {})
             .setdefault(cur_category, {})
             .setdefault(feature_str, {}))
             
            if val is not None:
                val_str = str(val).strip()
                val_lower = val_str.lower()
                temp_val = val_lower.replace("✔", "yes").replace("✓", "yes").replace("✖", "no").replace("x", "no")
                
                if temp_val in ["no", "not available", "n", "0"]:
                    stored_val = False
                elif temp_val in ["yes", "available", "y", "1", "standard", "s"]:
                    stored_val = True
                else:
                    stored_val = val_str
            else:
                stored_val = False
                
            self.features[oem][model][cur_category][feature_str][variant] = stored_val
            
        cursor.close()
        conn.close()

    # (Removed standalone pricing loaders since prices are now inline)


# ─────────────────────────────────────────────────────────────────────────────
# Scoring Engine — Improved
# ─────────────────────────────────────────────────────────────────────────────
#
# Problems fixed vs the original flat-count approach:
#
#  1. FEATURE IMPORTANCE WEIGHTS
#     Not all features are equal.  A 360-degree camera matters more than a
#     rear defogger.  ADAS L2 matters more than hill-hold.  A 10.25" screen
#     matters more than a 7" screen.  Hand-curated multipliers (1–3×) encode
#     this domain knowledge.  For features not in the list, scarcity is used.
#
#  2. SCARCITY / RARITY BONUS
#     Features that only a few variants across the whole dataset have are more
#     differentiating than features every car ships with.  Scarcity weight =
#     1 + 2 × (1 − prevalence)².  Range: 1.0 (ubiquitous) → 3.0 (unique).
#     This is blended 40 % with the importance override (60 %).
#
#  3. DEDUPLICATION OF EQUIVALENT FEATURES
#     OEMs name the same thing differently across sheets, and many features
#     within a sheet are functionally equivalent upgrades of each other
#     (e.g. 7 airbags vs 6 airbags vs dual airbags; panoramic vs electric
#     vs single-pane sunroof; wireless CarPlay vs wired CarPlay).
#     Within each dedup group, only the BEST available feature earns its
#     full weight.  Weaker alternatives in the same group are zeroed out,
#     so a car can't score higher just because its sheet has more rows.
#
# ─────────────────────────────────────────────────────────────────────────────

# Hand-curated feature importance multipliers (1–3×).
# Keys are feature names lowercased.  Features not listed fall back to
# pure scarcity weighting.
FEATURE_IMPORTANCE: dict[str, float] = {
    # ── SAFETY ────────────────────────────────────────────────────────────
    "dual front airbags":                              1.0,
    "2 airbags":                                       1.0,
    "4 airbags":                                       1.5,
    "6 airbags":                                       2.0,
    "6 airbags (front, side & curtain)":               2.0,
    "7 airbags":                                       2.5,
    "7 airbags (includes knee airbag)":                2.5,
    "7th airbag (driver knee)":                        1.3,
    "adas (level 2)":                                  3.0,
    "adas level 2 features":                           3.0,
    "advanced driver assistance systems (adas l2)":    3.0,
    "adas (11 key features)":                          3.0,
    "advanced driver assistance systems (adas l1)":    2.0,
    "adas (advanced driver assistance)":               2.5,
    "360-degree camera":                               1.8,
    "360-degree camera with blind view monitor":       2.0,
    "360-degree / 540-degree camera":                  1.8,
    "blind spot monitor":                              2.0,
    "blind view monitor":                              1.8,
    "electronic stability control (esc)":              1.5,
    "electronic stability program (esp)":              1.5,
    "esc, vsm & hill start assist":                    1.5,
    "tyre pressure monitoring system (tpms)":          1.3,
    "anti-lock braking system (abs) with ebd":         0.8,
    "rear parking sensors":                            0.8,
    "rear parking sensors & camera":                   1.0,
    "reverse parking sensors":                         0.8,
    "reverse parking camera":                          1.0,
    "reverse parking camera (with guidelines)":        1.0,
    "rear parking camera":                             1.0,
    "hill start assist":                               0.8,
    "hill start assist (hsa)":                         0.8,
    "hill start assist control (hac)":                 0.8,
    "hill hold assist":                                0.8,
    "hill-descent control":                            1.2,
    "speed sensing auto door lock":                    0.7,
    "front fog lamps":                                 0.6,
    "led fog lamps with cornering":                    0.9,
    "lanewatch camera":                                1.6,
    "electronic parking brake with auto hold":         1.5,
    "isofix child seat mounts":                        1.3,
    # ── INFOTAINMENT ──────────────────────────────────────────────────────
    "7-inch touchscreen infotainment":                 1.0,
    "7-inch smartplay studio touchscreen":             1.0,
    "8-inch touchscreen infotainment":                 1.2,
    "8-inch touchscreen infotainment system":          1.2,
    "8.4-inch touchscreen infotainment":               1.3,
    "9-inch touchscreen infotainment":                 1.5,
    "10-inch touchscreen infotainment":                1.7,
    "10.1-inch touchscreen infotainment":              1.7,
    "10.25-inch touchscreen infotainment":             1.8,
    "10.25-inch hd touchscreen infotainment":          1.9,
    "10.25-inch touchscreen upgrade":                  1.8,
    "10.25-inch touchscreen infotainment":             1.8,
    "12.3-inch triple-screen setup":                   2.5,
    "triple screen setup":                             2.5,
    "12.3-inch touchscreen upgrade":                   2.5,
    "harman kardon premium audio":                     2.2,
    "16-speaker harman kardon audio":                  2.5,
    "12-speaker jbl sound system":                     2.2,
    "10-speaker jbl sound system":                     2.0,
    "bose premium sound system (7 speakers)":          2.0,
    "bose premium sound system (8 speakers)":          2.0,
    "8-speaker bose premium audio":                    2.0,
    "7-speaker bose premium audio":                    2.0,
    "bose premium 7-speaker system":                   2.0,
    "9-speaker alpine premium audio":                  2.0,
    "sony 3d 12-speaker audio system":                 2.2,
    "12-speaker sony premium audio":                   2.2,
    "infinity premium audio system":                   1.8,
    "8-speaker infinity premium audio":                1.8,
    "6-speaker premium audio system":                  1.3,
    "6-speaker audio system":                          1.3,
    "arkamys sound system":                            1.5,
    "arkamys 3d sound system (8 speakers)":            1.7,
    "arkamys premium sound system":                    1.7,
    "premium arkamys sound system":                    1.7,
    "4 speakers":                                      0.6,
    "4-speaker audio system":                          0.6,
    "wireless apple carplay & android auto":           1.3,
    "apple carplay & android auto":                    1.0,
    "connected car tech (adrenox)":                    1.5,
    "connected car tech":                              1.5,
    "touchscreen infotainment system":                 0.9,
    # ── COMFORT ───────────────────────────────────────────────────────────
    "panoramic sunroof":                               2.0,
    "electric sunroof":                                1.5,
    "single-pane sunroof":                             1.3,
    "ventilated front seats":                          1.8,
    "ventilated front & second-row seats":             2.2,
    "rear seat massage function":                      2.0,
    "dual zone automatic climate control":             1.8,
    "dual-zone automatic climate control":             1.8,
    "dual-zone climate control":                       1.8,
    "fully automatic dual-zone climate control":       1.9,
    "fully automatic climate control":                 1.5,
    "automatic climate control":                       1.3,
    "manual air conditioning":                         0.7,
    "8-way power adjustable driver seat":              1.8,
    "8-way power adjustable co-driver seat":           1.6,
    "6-way power adjustable driver seat":              1.6,
    "6-way power adjustable front seats":              1.5,
    "4-way power adjustable driver seat":              1.3,
    "4-way powered driver seat":                       1.3,
    "power adjustable driver seat":                    1.2,
    "height adjustable driver seat":                   0.9,
    "power liftgate":                                  1.5,
    "rear ac vents":                                   1.0,
    "front power windows":                             0.6,
    "rear power windows":                              0.8,
    "air purifier":                                    1.2,
    # ── ADVANCE INTERNET FEATURE ──────────────────────────────────────────
    "heads-up display (hud)":                          2.0,
    "electronic parking brake with auto hold":         1.8,
    "drive modes":                                     1.3,
    "multi-drive modes (eco, city, sport)":            1.5,
    "connected car tech (bluelink)":                   1.3,
    "connected car tech (suzuki connect)":             1.2,
    "digital instrument cluster":                      1.5,
    "10.25-inch digital instrument cluster":           1.8,
    "wireless phone charger":                          1.3,
    "paddle shifters":                                 1.4,
    "ev mode (electric drive)":                        2.0,
    "ev mode (strong hybrid)":                         2.5,
    # ── EXTERIOR ──────────────────────────────────────────────────────────
    "19-inch diamond-cut alloy wheels":                2.5,
    "18-inch diamond-cut alloy wheels":                2.3,
    "18-inch diamond cut alloy wheels":                2.3,
    "18-inch alloy wheels":                            2.0,
    "18-inch / 19-inch alloy wheels":                  2.2,
    "17-inch alloy wheels":                            1.7,
    "17-inch dual-tone alloy wheels":                  1.8,
    "17-inch all-black alloy wheels":                  1.8,
    "17-inch precision-cut alloy wheels":              1.9,
    "16-inch alloy wheels":                            1.4,
    "16-inch precision cut alloy wheels":              1.6,
    "16-inch precision-cut alloy wheels":              1.6,
    "16-inch diamond cut alloy wheels":                1.6,
    "16-inch painted alloy wheels":                    1.4,
    "16-inch steel wheels":                            0.7,
    "16-inch steel wheels with covers":                0.8,
    "15-inch alloy wheels":                            1.2,
    "15-inch diamond cut alloy wheels":                1.4,
    "14-inch alloy wheels":                            1.0,
    "14-inch steel wheels":                            0.6,
    "14-inch steel wheels with covers":                0.7,
    "led projector headlamps":                         1.5,
    "bi-led projector headlamps":                      1.8,
    "dual led projector headlamps":                    1.8,
    "halogen headlamps":                               0.7,
    "halogen projector headlamps":                     0.9,
    "panoramic sunroof":                               2.0,
    # ── INTERIOR ──────────────────────────────────────────────────────────
    "64-colour ambient lighting":                      2.0,
    "multi-zone ambient lighting":                     1.8,
    "multi-colour ambient lighting":                   1.6,
    "multi-color ambient lighting":                    1.6,
    "leatherette seat upholstery":                     1.5,
    "leatherette upholstery":                          1.5,
    "leatherette / leather seat upholstery":           1.8,
    "10.25-inch digital instrument cluster":           1.8,
    "10.25-inch full digital instrument cluster":      1.8,
    "8-inch digital instrument cluster":               1.4,
    "7-inch digital instrument cluster":               1.3,
    "fabric seat upholstery":                          0.8,
    "fabric + leatherette upholstery":                 1.2,
    "semi-digital instrument cluster":                 0.9,
    "dual-tone interior":                              0.8,
    "leather-wrapped steering wheel":                  1.3,
}

# Dedup groups: ordered best → worst.
# Within each group, only the highest-ranked available feature earns its weight.
# All others are zeroed to prevent double-counting equivalent features.
DEDUP_GROUPS: list[list[str]] = [
    # Airbag count — best count only
    ["7 airbags (includes knee airbag)", "7 airbags", "7th airbag (driver knee)",
     "6 airbags (front, side & curtain)", "6 airbags", "4 airbags", "2 airbags",
     "dual front airbags"],
    # 360 camera
    ["360-degree camera with blind view monitor", "360-degree / 540-degree camera",
     "360-degree camera"],
    # ADAS
    ["adas (11 key features)", "adas (level 2)", "adas level 2 features",
     "advanced driver assistance systems (adas l2)", "adas (advanced driver assistance)",
     "advanced driver assistance systems (adas l1)"],
    # ESC / ESP
    ["esc, vsm & hill start assist", "electronic stability control (esc)",
     "electronic stability program (esp)"],
    # Hill start / hold
    ["hill start assist control (hac)", "hill start assist (hsa)", "hill start assist",
     "hill hold assist", "esc, vsm & hill start assist"],
    # Parking camera
    ["rear parking sensors & camera", "reverse parking camera (with guidelines)",
     "reverse parking camera", "rear parking camera"],
    # Parking sensors
    ["rear parking sensors & camera", "rear parking sensors", "reverse parking sensors"],
    # CarPlay: wireless > wired
    ["wireless apple carplay & android auto", "apple carplay & android auto"],
    # Touchscreen — biggest wins
    ["12.3-inch triple-screen setup", "triple screen setup", "12.3-inch touchscreen upgrade",
     "10.25-inch hd touchscreen infotainment", "10.25-inch touchscreen infotainment",
     "10.25-inch touchscreen upgrade", "10.1-inch touchscreen infotainment",
     "10-inch touchscreen infotainment", "9-inch touchscreen infotainment",
     "8.4-inch touchscreen infotainment", "8-inch touchscreen infotainment",
     "8-inch touchscreen infotainment system", "7-inch touchscreen infotainment",
     "7-inch smartplay studio touchscreen", "touchscreen infotainment system",
     "infotainment system"],
    # Climate control — best wins
    ["fully automatic dual-zone climate control", "dual zone automatic climate control",
     "dual-zone automatic climate control", "dual-zone climate control",
     "fully automatic climate control", "automatic climate control",
     "manual air conditioning"],
    # Sunroof — best wins
    ["panoramic sunroof", "electric sunroof", "single-pane sunroof"],
    # Driver seat power adjustment
    ["8-way power adjustable driver seat", "6-way power adjustable driver seat",
     "6-way powered driver seat with memory", "4-way power adjustable driver seat",
     "4-way powered driver seat", "power adjustable driver seat",
     "height adjustable driver seat"],
    # Steering controls
    ["steering-mounted controls", "steering mounted audio controls",
     "steering mounted controls"],
    # Auto headlamps / rain wipers
    ["automatic headlamps & rain-sensing wipers", "auto headlamps & rain sensing wipers",
     "auto headlamps", "rain sensing wipers"],
    # ORVMs — best folding wins
    ["electrically adjustable & foldable orvms", "electrically adjustable & folding orvms",
     "auto-folding orvms", "auto folding orvms", "electrically adjustable orvms"],
    # Tailgate power
    ["gesture controlled powered tailgate", "powered tailgate with gesture control",
     "powered tailgate with swipe gesture", "powered tailgate"],
    # Instrument cluster — best wins
    ["10.25-inch full digital instrument cluster", "10.25-inch digital instrument cluster",
     "8-inch digital instrument cluster", "7-inch digital instrument cluster (tft)",
     "7-inch digital instrument cluster", "fully digital instrument cluster",
     "full digital instrument cluster", "semi-digital instrument cluster",
     "digital instrument cluster", "led instrument cluster"],
    # Ambient lighting — best wins
    ["64-colour ambient lighting", "multi-zone ambient lighting",
     "multi-colour ambient lighting", "multi-color ambient lighting",
     "ambient interior lighting", "ambient lighting / footwell illumination",
     "ambient lighting", "footwell lighting", "front footwell illumination"],
    # Upholstery — premium wins
    ["leatherette / leather seat upholstery", "leatherette upholstery",
     "leatherette seat upholstery", "fabric + leatherette upholstery",
     "fabric seat upholstery"],
]

# Build lookup: feature_lower → (rank_in_group, group_ref)
_DEDUP_RANK: dict[str, tuple[int, list]] = {}
for _grp in DEDUP_GROUPS:
    for _rank, _feat in enumerate(_grp):
        _key = _feat.lower().strip()
        if _key not in _DEDUP_RANK or _DEDUP_RANK[_key][0] > _rank:
            _DEDUP_RANK[_key] = (_rank, _grp)


class ScoringEngine:
    """
    Improved scoring engine with three enhancements over the flat count:

    1. Feature importance weights — hand-curated multipliers encoding domain
       knowledge (ADAS L2 >> fog lamp, 10.25" screen >> 7" screen, etc.)
    2. Scarcity bonus — rarer features (across all variants in the dataset)
       get higher weight because they are more differentiating.
    3. Deduplication — functionally equivalent features are grouped, and only
       the best available one in each group earns its weight, preventing
       double-counting (e.g. a car can't score higher just because its spec
       sheet lists both "Wireless CarPlay" and "Apple CarPlay" separately).
    """

    # Precomputed global scarcity: (normalised_cat, feat) → weight 1.0–3.0
    _scarcity: dict[tuple, float] = {}

    @classmethod
    def build_scarcity(cls, all_features: dict) -> None:
        """
        Call once after loading data.
        all_features = {oem: {model: {cat: {feat: {variant: bool}}}}}
        """
        counts: dict[tuple, dict] = {}
        for oem, models in all_features.items():
            for model, cats in models.items():
                for cat, feats in cats.items():
                    for feat, vm in feats.items():
                        key = (cat, feat)
                        if key not in counts:
                            counts[key] = {"yes": 0, "total": 0}
                        for val in vm.values():
                            counts[key]["total"] += 1
                            if val:
                                counts[key]["yes"] += 1
        cls._scarcity = {}
        for (cat, feat), d in counts.items():
            if d["total"] == 0:
                cls._scarcity[(cat, feat)] = 1.0
            else:
                prevalence = d["yes"] / d["total"]
                cls._scarcity[(cat, feat)] = round(1.0 + 2.0 * (1 - prevalence) ** 2, 3)

    @classmethod
    def _feat_weight(cls, cat: str, feat: str) -> float:
        """Blend importance override (60%) with scarcity (40%)."""
        fk   = feat.lower().strip()
        imp  = FEATURE_IMPORTANCE.get(fk)
        scar = cls._scarcity.get((cat, feat), 1.0)
        if imp is None:
            return scar
        return round(0.6 * imp + 0.4 * scar, 3)

    @staticmethod
    def _dedup_ok(feat: str, variant_avail: dict) -> bool:
        """
        Return False if a better feature in the same dedup group is also
        available for this variant — meaning this feature is redundant.
        variant_avail = {feature_name: bool}  for the entire category.
        """
        fk = feat.lower().strip()
        if fk not in _DEDUP_RANK:
            return True
        my_rank, group = _DEDUP_RANK[fk]
        lower_avail = {k.lower().strip(): v for k, v in variant_avail.items()}
        for better in group[:my_rank]:
            if lower_avail.get(better.lower().strip(), False):
                return False
        return True

    @classmethod
    def score(cls, feature_data: dict, variant: str) -> dict:
        """
        feature_data = {normalised_category: {feature: {variant: bool}}}
        Returns category_scores, overall (0-100), feature_count.
        """
        cat_scores:    dict[str, int] = {}
        feature_count: int            = 0

        for norm_cat, _cat_weight in CATEGORY_WEIGHTS.items():
            display = CATEGORY_DISPLAY[norm_cat]
            feats   = feature_data.get(norm_cat, {})
            if not feats:
                cat_scores[display] = 0
                continue

            # Availability for this variant across the whole category (strings or True count as available)
            variant_avail = {f: vm.get(variant, False) for f, vm in feats.items()}

            total_w  = 0.0
            earned_w = 0.0

            for feat, is_avail in variant_avail.items():
                w = cls._feat_weight(norm_cat, feat)
                # Zero out weight if a better feature in the same group is present
                if not cls._dedup_ok(feat, variant_avail):
                    w = 0.0
                total_w += w
                if is_avail: # True or a non-empty string
                    earned_w      += w
                    feature_count += 1

            cat_scores[display] = (
                round(earned_w / total_w * 100) if total_w > 0 else 0
            )

        overall = round(sum(
            cat_scores.get(CATEGORY_DISPLAY[c], 0) * w
            for c, w in CATEGORY_WEIGHTS.items()
        ))
        return {
            "category_scores": cat_scores,
            "overall":         overall,
            "feature_count":   feature_count,
        }

    @staticmethod
    def fpp(feature_count: int, price: Optional[float]) -> Optional[float]:
        if not price or not feature_count:
            return None
        return round(price / feature_count, 2)

    @staticmethod
    def best_dim(cat_scores: dict) -> str:
        return max(cat_scores, key=lambda k: cat_scores[k])


# ─────────────────────────────────────────────────────────────────────────────
# Public API
# ─────────────────────────────────────────────────────────────────────────────

_SHARED_LOADERS: dict[str, "CarDataLoader"] = {}

def get_shared_car_data_loader(vehicle_type: str = "ICE") -> "CarDataLoader":
    vtype = (vehicle_type or "ICE").upper()
    if vtype not in _SHARED_LOADERS:
        _SHARED_LOADERS[vtype] = CarDataLoader(vtype)
    return _SHARED_LOADERS[vtype]

class CarComparatorBackend:
    """Main entry point — instantiate once, call repeatedly."""

    def __init__(self, vehicle_type: str = "ICE") -> None:
        self.vehicle_type = (vehicle_type or "ICE").upper()
        self._d  = get_shared_car_data_loader(self.vehicle_type)
        self._sc = ScoringEngine()
        ScoringEngine.build_scarcity(self._d.features)

    # ── Discovery ─────────────────────────────────────────────────────────────

    def list_oems(self) -> list[str]:
        return sorted(self._d.features)

    def list_models(self, oem: str) -> list[str]:
        return list(self._d.features.get(oem, {}))

    def list_tata_models(self) -> list[str]:
        return self.list_models("TATA")

    def list_variants(self, oem: str, model: str) -> list[str]:
        return self._d.variants.get(oem, {}).get(model, [])

    def get_price_range(self, oem: str, model: str) -> Optional[dict]:
        prices = [p for _, p in self._pricing_rows(oem, model) if p is not None]
        if not prices:
            return None
        return {"min": min(prices), "max": max(prices), "currency": "Lakh"}

    def get_variant_prices(self, oem: str, model: str) -> dict[str, Optional[float]]:
        """Returns {short_variant: price_lakh} for every variant in features sheet."""
        rows = self._pricing_rows(oem, model)
        return {v: _best_price_match(v, rows) for v in self.list_variants(oem, model)}

    def get_feature_matrix(self, oem: str, model: str) -> dict:
        return {
            "variants":   self.list_variants(oem, model),
            "categories": self._d.features.get(oem, {}).get(model, {}),
        }

    def _get_base_variant_and_price(self, oem: str, model: str) -> tuple[Optional[str], Optional[float]]:
        prices = self.get_variant_prices(oem, model)
        valid_prices = {v: p for v, p in prices.items() if p is not None}
        if not valid_prices:
            variants = self.list_variants(oem, model)
            return (variants[0] if variants else None), None
        base_v = min(valid_prices, key=valid_prices.get)
        return base_v, valid_prices[base_v]

    # ── Internal helpers ──────────────────────────────────────────────────────

    def _oem_for_model(self, model: str) -> Optional[str]:
        for oem, models in self._d.features.items():
            if model in models:
                return oem
        return None

    def _pricing_rows(self, oem: str, model: str) -> list[tuple]:
        return self._d.pricing.get(oem, {}).get(model, [])

    def _lookup_price(self, oem: str, model: str, variant: str) -> Optional[float]:
        return _best_price_match(variant, self._pricing_rows(oem, model))

    def _build_profile(self, oem: str, model: str, variant: str) -> dict:
        fd     = self._d.features.get(oem, {}).get(model, {})
        # fd keys are already normalised lowercase
        flat   = {cat: {f: vm.get(variant, False) for f, vm in feats.items()}
                  for cat, feats in fd.items()}
        scores = self._sc.score(fd, variant)
        price  = self._lookup_price(oem, model, variant)
        return {
            "oem":               oem,
            "model":             model,
            "variant":           variant,
            "features":          flat,          # keys = normalised category names
            "scores":            scores,
            "price_lakh":        price,
            "price_per_feature": self._sc.fpp(scores["feature_count"], price),
        }

    # ── Buyer tags ────────────────────────────────────────────────────────────

    def _buyer_tags(self, profile: dict) -> list[str]:
        """
        Derive 1–3 plain-language buyer persona tags from a variant profile.
        Logic is entirely data-driven — no hard-coded position arrays.

        Sources used:
          price_lakh          → price tier tag  (always 1)
          category_scores     → dominant use-case tags  (up to 2)
          flat feature flags  → specific feature tags   (up to 1 override)
        """
        price   = profile.get("price_lakh")
        scores  = profile["scores"]["category_scores"]
        feats   = profile["features"]   # {norm_cat: {feature: bool}}
        overall = profile["scores"]["overall"]

        # ── helpers ───────────────────────────────────────────────────────────
        def has_any(cat: str, *keywords) -> bool:
            """True if any available feature in cat contains any keyword."""
            for f, v in feats.get(cat, {}).items():
                if v and any(kw in f.lower() for kw in keywords):
                    return True
            return False

        def best_airbags() -> int:
            mapping = {"7 airbag": 7, "6 airbag": 6, "4 airbag": 4, "2 airbag": 2}
            top = 2
            for f, v in feats.get("safety features", {}).items():
                if v:
                    fl = f.lower()
                    for token, n in mapping.items():
                        if token in fl and n > top:
                            top = n
            return top

        # ── 1. Price tier tag (always present) ────────────────────────────────
        if price is None:
            price_tag = "Price N/A"
        elif price < 7:
            price_tag = "Budget pick"
        elif price < 9:
            price_tag = "Value buy"
        elif price < 13:
            price_tag = "Mid-range"
        elif price < 20:
            price_tag = "Premium"
        else:
            price_tag = "Flagship"

        # ── 2. Special override for fully loaded / entry level ─────────────────
        if overall >= 90:
            return [price_tag, "Fully loaded", "Top-spec"]
        if overall <= 15:
            return [price_tag, "Entry level"]

        # ── 3. Specific feature flags (checked first, highest priority) ────────
        tags: list[str] = [price_tag]

        has_adas    = has_any("adas feature", "adas")
        has_pano    = has_any("comfort & convenience", "panoramic")
        has_sunroof = has_pano or has_any("comfort & convenience", "sunroof")
        has_vented  = has_any("comfort & convenience", "ventilated")
        has_awd     = has_any("safety", "4x4","awd","allgrip","terrain","jeep active")
        has_7seat   = has_any("interior", "captain seat") or \
                      has_any("comfort & convenience", "7str","7 str") or \
                      has_any("comfort & convenience", "7 seat","seven seat")
        has_hud     = has_any("safety", "hud","heads-up")
        has_premium_audio = has_any("entertainment & communication",
                                    "bose","jbl","harman","sony","alpine","arkamys","infinity")
        has_360     = has_any("safety", "360")
        airbags     = best_airbags()

        # ── 4. Derive up to 2 use-case tags using score + feature signals ──────
        s_safe  = scores.get("Safety", 0)
        s_comf  = scores.get("Comfort", 0)
        s_tech  = scores.get("Advance Internet Feature", 0)
        s_info  = scores.get("Infotainment", 0)
        s_conv  = scores.get("Comfort", 0) # Mapped to same since Excel consolidated them
        s_ext   = scores.get("Exterior", 0)

        # Build candidate (tag, priority_score) pairs — highest priority wins
        candidates: list[tuple[str, float]] = []

        # Safety-focused family
        if has_adas:
            candidates.append(("ADAS equipped", s_safe * 1.5))
        if airbags >= 6 and s_safe >= 55:
            candidates.append(("Family safe", s_safe * 1.2))

        # Adventure / off-road
        if has_awd:
            candidates.append(("Adventure ready", 90))
        if has_360 and s_safe >= 50:
            candidates.append(("City navigator", 70))

        # Comfort / open air
        if has_pano and s_comf >= 50:
            candidates.append(("Open-air lover", s_comf * 1.3))
        elif has_sunroof and s_comf >= 50:
            candidates.append(("Sunroof seeker", s_comf * 1.1))
        if has_vented and s_comf >= 60:
            candidates.append(("Executive comfort", s_comf * 1.4))

        # 7-seater
        if has_7seat:
            candidates.append(("7-seater family", 85))

        # Tech / infotainment
        if has_hud and s_tech >= 50:
            candidates.append(("Tech enthusiast", s_tech * 1.5))
        if has_premium_audio and s_info >= 60:
            candidates.append(("Audio lover", s_info * 1.2))
        if s_tech >= 60:
            candidates.append(("Tech forward", s_tech))
        if s_info >= 80:
            candidates.append(("Infotainment rich", s_info))

        # Daily / commuter
        if s_conv >= 75:
            candidates.append(("Daily commuter", s_conv))
        if s_comf >= 70 and not has_sunroof:
            candidates.append(("Comfort seeker", s_comf))

        # Road trip / long distance
        if s_comf >= 70 and has_sunroof:
            candidates.append(("Road tripper", s_comf * 1.2))
        if s_comf >= 55 and s_safe >= 55 and price and price >= 9:
            candidates.append(("Highway cruiser", (s_comf + s_safe) / 2))

        # Feature-count value
        fc = profile["scores"]["feature_count"]
        fpp = profile.get("price_per_feature")
        if fpp and fpp >= 2.5:
            candidates.append(("Value hunter", fpp * 20))

        # Sort by priority score descending, deduplicate, take top 2
        seen: set[str] = set()
        chosen: list[str] = []
        for tag, _ in sorted(candidates, key=lambda x: -x[1]):
            if tag not in seen:
                seen.add(tag)
                chosen.append(tag)
            if len(chosen) == 2:
                break

        # Fall-back if nothing matched
        if not chosen:
            if overall >= 50:
                chosen = ["Well-rounded"]
            else:
                chosen = ["Starter pick"]

        tags.extend(chosen)
        return tags

    def _extract_variant_tag(self, profile: dict) -> Optional[str]:
        feats = profile.get("features", {})
        for cat, f_dict in feats.items():
            for f_name, f_val in f_dict.items():
                if str(f_name).strip().lower() == "tag" and isinstance(f_val, str) and f_val:
                    return f_val
        return None

    # ── Core Compare ──────────────────────────────────────────────────────────

    def compare(
        self,
        tata_model:     str,
        tata_variant:   str,
        rival1_model:   str,
        rival1_variant: str,
        rival2_model:   Optional[str] = None,
        rival2_variant: Optional[str] = None,
        hide_common:    bool = False,
        rival1_oem:     Optional[str] = None,
        rival2_oem:     Optional[str] = None,
    ) -> dict:
        """
        Compare Tata (fixed left column) against 1 or 2 rivals.

        Returns
        -------
        {
          "profiles"      : [tata_profile, r1_profile, (r2_profile)],
          "feature_table" : [{"category", "feature", "values", "winner_index"}, ...],
          "scorecard"     : [{"label","oem","model","variant","overall",
                              "category_scores","feature_count",
                              "price_lakh","price_per_feature",
                              "is_recommended"}, ...],
          "recommendation": {"winner_index","winner_label","reason"},
        }
        """
        r1_oem = rival1_oem or self._oem_for_model(rival1_model)
        if not r1_oem:
            raise ValueError(f"'{rival1_model}' not found in features data.")

        profiles = [
            self._build_profile("TATA", tata_model, tata_variant),
            self._build_profile(r1_oem, rival1_model, rival1_variant),
        ]
        if rival2_model and rival2_variant:
            r2_oem = rival2_oem or self._oem_for_model(rival2_model)
            if not r2_oem:
                raise ValueError(f"'{rival2_model}' not found in features data.")
            profiles.append(self._build_profile(r2_oem, rival2_model, rival2_variant))

        n = len(profiles)

        for p in profiles:
            base_v, base_p = self._get_base_variant_and_price(p["oem"], p["model"])
            p["base_variant"] = base_v
            p["base_price_lakh"] = base_p
            p["base_features"] = {}
            if base_v:
                base_prof = self._build_profile(p["oem"], p["model"], base_v)
                p["base_features"] = base_prof["features"]

        # ── feature table ─────────────────────────────────────────────────────
        # Union all (normalised_category, feature) pairs across profiles
        all_cat_feats: dict[str, set] = {}
        for p in profiles:
            for cat, feats in p["features"].items():
                all_cat_feats.setdefault(cat, set()).update(feats)

        # ── Pre-compute new-feature counts for per-feature price splitting ────
        for p in profiles:
            new_feat_count = 0
            for cat, feats in p["features"].items():
                for feat_name, feat_val in feats.items():
                    if bool(feat_val):
                        base_has = bool(p["base_features"].get(cat, {}).get(feat_name, False))
                        if not base_has:
                            # Only count non-optional features as pack features
                            if not (isinstance(feat_val, str) and feat_val.strip().lower() == "optional"):
                                new_feat_count += 1
            p["_new_feat_count"] = max(new_feat_count, 1)  # avoid division by zero

        feature_table = []
        for norm_cat in CATEGORY_ORDER:          # canonical order
            display = CATEGORY_DISPLAY[norm_cat]
            for feat in sorted(all_cat_feats.get(norm_cat, [])):
                vals = []
                for p in profiles:
                    has_feature = p["features"].get(norm_cat, {}).get(feat, False)
                    has_feature_bool = bool(has_feature)
                    
                    sop_type = None
                    sop_price = None
                    pack_name = None
                    
                    if has_feature_bool:
                        base_has_feature = bool(p["base_features"].get(norm_cat, {}).get(feat, False))
                        if base_has_feature:
                            sop_type = 'S'
                            sop_price = 0
                        else:
                            if isinstance(has_feature, str) and has_feature.strip().lower() == "optional":
                                sop_type = 'O'
                                sop_price = 15000
                            else:
                                sop_type = 'P'
                                if p["price_lakh"] is not None and p["base_price_lakh"] is not None:
                                    diff_lakh = p["price_lakh"] - p["base_price_lakh"]
                                    total_diff_rupees = diff_lakh * 100000
                                    # Divide total upgrade cost by number of new features
                                    sop_price = int(round(total_diff_rupees / p["_new_feat_count"]))
                                else:
                                    sop_price = 0
                                pack_name = p["variant"]
                    
                    vals.append({
                        "hasFeature": has_feature_bool, "rawValue": has_feature,
                        "sopType": sop_type,
                        "sopPrice": sop_price,
                        "packName": pack_name
                    })

                if hide_common:
                    is_common = all(
                        _compare_feature(feat, display, vals[0]["rawValue"], v["rawValue"]) == 0
                        and str(v["rawValue"]).strip().lower() == str(vals[0]["rawValue"]).strip().lower()
                        for v in vals[1:]
                    )
                    if is_common:
                        continue

                winner = None
                if n == 2:
                    cmp = _compare_feature(feat, display, vals[0]["rawValue"], vals[1]["rawValue"])
                    if cmp > 0:
                        winner = 0
                    elif cmp < 0:
                        winner = 1
                elif n > 2:
                    for candidate_idx in range(n):
                        is_w = all(
                            j == candidate_idx or _compare_feature(feat, display, vals[candidate_idx]["rawValue"], vals[j]["rawValue"]) > 0
                            for j in range(n)
                        )
                        if is_w:
                            winner = candidate_idx
                            break

                feature_table.append({
                    "category":     display,
                    "feature":      feat,
                    "values":       vals,
                    "winner_index": winner,
                })

        # ── scorecard ─────────────────────────────────────────────────────────
        overalls   = [p["scores"]["overall"] for p in profiles]
        winner_idx = overalls.index(max(overalls))

        scorecard = [
            {
                "label":             f"{p['model']} – {p['variant']}",
                "oem":               p["oem"],
                "model":             p["model"],
                "variant":           p["variant"],
                "overall":           p["scores"]["overall"],
                "category_scores":   p["scores"]["category_scores"],
                "feature_count":     p["scores"]["feature_count"],
                "price_lakh":        p["price_lakh"],
                "price_per_feature": p["price_per_feature"],
                "is_recommended":    (i == winner_idx),
                "buyer_tags":        self._buyer_tags(p),
                "variant_tag":       self._extract_variant_tag(p),
            }
            for i, p in enumerate(profiles)
        ]

        # ── recommendation ────────────────────────────────────────────────────
        wp     = profiles[winner_idx]
        wsc    = scorecard[winner_idx]
        top    = self._sc.best_dim(wp["scores"]["category_scores"])
        others = [scorecard[i]["label"] for i in range(n) if i != winner_idx]
        reason = (
            f"{wsc['label']} scores highest overall "
            f"({wsc['overall']}/100) with a strong lead in "
            f"{top} ({wsc['category_scores'][top]}/100). "
        )
        if wsc["price_per_feature"]:
            reason += (
                f"It also offers the best price-per-feature ratio "
                f"({wsc['price_per_feature']:.1f} features/lakh) "
                f"compared to {' and '.join(others)}."
            )
        else:
            reason += (
                f"Compared to {' and '.join(others)}, "
                f"it offers the best overall feature balance."
            )

        return {
            "profiles":       profiles,
            "feature_table":  feature_table,
            "scorecard":      scorecard,
            "recommendation": {
                "winner_index": winner_idx,
                "winner_label": wsc["label"],
                "reason":       reason,
            },
        }

    # ── JSON export ───────────────────────────────────────────────────────────

    def export_all_data(self, out_path: str = "car_data_export.json") -> None:
        """Dump full features + variants + pricing to JSON (frontend seed)."""
        enriched: dict = {}
        for oem, models in self._d.features.items():
            enriched[oem] = {}
            for model, cats in models.items():
                variant_prices = self.get_variant_prices(oem, model)
                enriched[oem][model] = {
                    "variants":       self._d.variants.get(oem, {}).get(model, []),
                    "variant_prices": variant_prices,
                    "categories": {
                        cat: {feat: {v: bool(val) for v, val in vm.items()}
                              for feat, vm in feats.items()}
                        for cat, feats in cats.items()
                    },
                }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(enriched, f, indent=2, ensure_ascii=False)
        print(f"Exported to {out_path}")


# ─────────────────────────────────────────────────────────────────────────────
# CLI demo
# ─────────────────────────────────────────────────────────────────────────────

def _hr(title: str = "", w: int = 80) -> None:
    if title:
        print(f"\n{'─'*w}\n  {title}\n{'─'*w}")
    else:
        print("─" * w)


def _print_result(result: dict) -> None:
    sc     = result["scorecard"]
    labels = [s["label"] for s in sc]
    col    = 34

    _hr("PRICES + FEATURE-PER-PRICE")
    print(f"  {'Variant':<{col}}  {'Price':>10}  {'FPP':>8}  Features")
    _hr()
    for s in sc:
        price = f"₹{s['price_lakh']} L" if s["price_lakh"] else "N/A"
        fpp   = f"{s['price_per_feature']:.2f}" if s["price_per_feature"] else "N/A"
        star  = " ★ RECOMMENDED" if s["is_recommended"] else ""
        print(f"  {s['label']:<{col}}  {price:>10}  {fpp:>8}  {s['feature_count']}{star}")

    _hr("FEATURE TABLE  (differences only)")
    print(f"  {'Feature':<{col}}  " + "  ".join(f"{l[:20]:<20}" for l in labels))
    _hr()
    prev_cat = None
    for row in result["feature_table"]:
        if row["winner_index"] is None:
            continue
        if row["category"] != prev_cat:
            print(f"\n  [{row['category']}]")
            prev_cat = row["category"]
        vals = "  ".join(f"{'✓' if v else '–':<20}" for v in row["values"])
        print(f"  {row['feature']:<{col}}  {vals}")

    _hr("SCORECARD")
    dim_col = 16
    print(f"  {'Dimension':<{dim_col}}", "  ".join(f"{l[:26]:<26}" for l in labels))
    _hr()
    print(f"  {'Overall':<{dim_col}}", "  ".join(
        f"{s['overall']:>3}/100{'  ★' if s['is_recommended'] else '   ':<6}" for s in sc
    ))
    for dim in list(sc[0]["category_scores"]):
        print(f"  {dim:<{dim_col}}", "  ".join(
            f"{s['category_scores'].get(dim, 0):>3}/100       " for s in sc
        ))

    _hr("RECOMMENDATION")
    print(f"  {result['recommendation']['reason']}")
    print()


def main() -> None:
    feat_file  = sys.argv[1] if len(sys.argv) > 1 else "features.xlsx"
    price_file = sys.argv[2] if len(sys.argv) > 2 else "pricing.xlsx"

    print("Loading …")
    api = CarComparatorBackend()

    # ── Discovery ─────────────────────────────────────────────────────────────
    print("\nAll Tata models, price ranges & variants:")
    for m in api.list_tata_models():
        vs = api.list_variants("TATA", m)
        pr = api.get_price_range("TATA", m)
        price_str = f"₹{pr['min']}–{pr['max']} L" if pr else "N/A"
        print(f"  {m:<22} {price_str:<18} {vs}")

    # ── Variant price tables ───────────────────────────────────────────────────
    print("\n--- Tata Punch — per-variant prices ---")
    for v, p in api.get_variant_prices("TATA", "TATA Punch").items():
        print(f"  {v:<35} {'₹'+str(p)+' L' if p else 'N/A'}")

    print("\n--- Tata Nexon — per-variant prices ---")
    for v, p in api.get_variant_prices("TATA", "TATA Nexon").items():
        print(f"  {v:<35} {'₹'+str(p)+' L' if p else 'N/A'}")

    # ── Comparison 1 ──────────────────────────────────────────────────────────
    print("\n" + "=" * 80)
    print("COMPARISON 1: Tata Punch Adventure  vs  Hyundai Exter SX  vs  Mahindra XUV 3XO AX5")
    print("=" * 80)
    r1 = api.compare(
        tata_model="TATA Punch",         tata_variant="Adventure",
        rival1_model="Hyundai Exter",    rival1_variant="SX",
        rival2_model="Mahindra XUV 3XO", rival2_variant="AX5",
        hide_common=True,
    )
    _print_result(r1)

    # ── Comparison 2 ──────────────────────────────────────────────────────────
    print("=" * 80)
    print("COMPARISON 2: Tata Nexon Creative  vs  Maruti Fronx Zeta  vs  Kia Sonet HTX")
    print("=" * 80)
    r2 = api.compare(
        tata_model="TATA Nexon",             tata_variant="Creative",
        rival1_model="Maruti Suzuki Fronx",  rival1_variant="Zeta",
        rival2_model="Kia Sonet",            rival2_variant="HTX",
        hide_common=True,
    )
    _print_result(r2)

    # ── Comparison 3: 2-way ────────────────────────────────────────────────────
    print("=" * 80)
    print("COMPARISON 3 (2-way): Tata Harrier Adventure X  vs  MG Hector Plus Sharp")
    print("=" * 80)
    r3 = api.compare(
        tata_model="TATA Harrier",     tata_variant="Adventure X",
        rival1_model="MG Hector Plus", rival1_variant="Sharp",
        hide_common=True,
    )
    _print_result(r3)

    # ── Export ────────────────────────────────────────────────────────────────
    print("=" * 80)
    api.export_all_data("car_data_export.json")
    print("Done.")


if __name__ == "__main__":
    main()
