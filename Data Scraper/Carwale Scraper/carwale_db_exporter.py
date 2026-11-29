"""
CarWale Database Exporter Module
================================
Exports scraped live and historical car specifications and features from CarWale
into SQLite database `car_scrapping_export.db`.

Preserves and uses existing master records:
- `companies`
- `segments`
- `vehicle_types`
- `car_models` / `historical_car_models`
- `feature_categories` / `historical_feature_categories`
- `features` / `historical_features`

Populates mapping tables:
- `variants`
- `variant_features`
- `historical_variants`
- `historical_variant_features`
"""

import os
import re
import sqlite3
from typing import Dict, List, Any, Optional, Tuple

try:
    from car_models_config import MODEL_SEGMENT_MAPPING
except ImportError:
    MODEL_SEGMENT_MAPPING = {}

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(CURRENT_DIR, "car_scrapping_export.db")

# Standard 12 Master Feature Categories mapping
CARWALE_TO_MASTER_CATEGORY: Dict[str, str] = {
    # Engine & Transmission
    "engine performance": "Engine & Transmission",
    "transmission & drivetrain": "Engine & Transmission",
    "engine and transmission": "Engine & Transmission",
    "engine & transmission": "Engine & Transmission",
    
    # Fuel & Performance
    "fuel & performance": "Fuel & Performance",
    "fuel and performance": "Fuel & Performance",
    
    # Suspension, Steering & Brakes
    "suspension": "Suspension, Steering & Brakes",
    "steering": "Suspension, Steering & Brakes",
    "brakes": "Suspension, Steering & Brakes",
    "tyre & wheels": "Suspension, Steering & Brakes",
    "tyres & wheels": "Suspension, Steering & Brakes",
    "suspension, steering & brakes": "Suspension, Steering & Brakes",
    
    # Dimensions & Capacity
    "capacity & dimensions": "Dimensions & Capacity",
    "dimensions & capacity": "Dimensions & Capacity",
    "dimensions and capacity": "Dimensions & Capacity",
    "dimensions and weight": "Dimensions & Capacity",
    
    # Comfort & Convenience
    "comfort & convenience": "Comfort & Convenience",
    "comfort and convenience": "Comfort & Convenience",
    "ac & climate control": "Comfort & Convenience",
    "doors, mirrors & wipers": "Comfort & Convenience",
    "sunroof & windows": "Comfort & Convenience",
    "driver assistance (park assist, cruise control, etc.)": "Comfort & Convenience",
    "driver assistance": "Comfort & Convenience",
    "storage": "Comfort & Convenience",
    "warranty": "Comfort & Convenience",
    
    # Interior
    "interior": "Interior",
    "seating & ergonomics": "Interior",
    "instrument cluster": "Interior",
    
    # Exterior
    "exterior": "Exterior",
    "design & styling": "Exterior",
    "lighting & visibilty": "Exterior",
    "lighting & visibility": "Exterior",
    
    # Safety
    "safety": "Safety",
    "passive safety (airbags, ncap ratings, etc.)": "Safety",
    "passive safety": "Safety",
    "warning & alerts": "Safety",
    
    # ADAS Feature
    "adas feature": "ADAS Feature",
    "adas features": "ADAS Feature",
    "adas & active safety": "ADAS Feature",
    "adas": "ADAS Feature",
    
    # Entertainment & Communication
    "entertainment & communication": "Entertainment & Communication",
    "entertainment, information & communication": "Entertainment & Communication",
    "infotainment & entertainment": "Entertainment & Communication",
    
    # Advance Internet Feature
    "advance internet feature": "Advance Internet Feature",
    "advance internet features": "Advance Internet Feature",
    "connected car": "Advance Internet Feature",
    "mobile app & remote controls": "Advance Internet Feature",
    
    # Charging
    "charging": "Charging",
    "battery charging & range": "Charging",
    "battery & charging": "Charging",
}


def parse_price_lakhs(price_str: Optional[str]) -> Optional[float]:
    """Parse raw price string into float (value in Lakhs)."""
    if not price_str or not isinstance(price_str, str):
        return None
    s = price_str.strip().replace(",", "")
    if s.upper() in ["NOT AVAILABLE", "PRICE", "NA", "N/A", "-"]:
        return None

    # Check Crore
    m_cr = re.search(r'([\d.]+)\s*(?:cr|crore)', s, re.IGNORECASE)
    if m_cr:
        try:
            return round(float(m_cr.group(1)) * 100.0, 2)
        except ValueError:
            pass

    # Check Lakh
    m_lakh = re.search(r'([\d.]+)\s*(?:lakh|lakhs|l)', s, re.IGNORECASE)
    if m_lakh:
        try:
            return round(float(m_lakh.group(1)), 2)
        except ValueError:
            pass

    # Raw rupees (e.g. 612900 or 1500000)
    m_num = re.search(r'(\d{5,9})', s)
    if m_num:
        try:
            return round(float(m_num.group(1)) / 100000.0, 2)
        except ValueError:
            pass

    # Simple float fallback
    m_flt = re.search(r'([\d.]+)', s)
    if m_flt:
        try:
            val = float(m_flt.group(1))
            if val < 500:
                return round(val, 2)
        except ValueError:
            pass

    return None


class CarWaleDBExporter:
    def __init__(self, db_path: str = DEFAULT_DB_PATH):
        self.db_path = db_path
        self.conn = sqlite3.connect(self.db_path)
        self.conn.execute("PRAGMA foreign_keys = ON;")
        self.cursor = self.conn.cursor()

        # In-memory caches for fast lookups
        self.companies: Dict[str, int] = {}
        self.segments: Dict[str, int] = {}
        self.vehicle_types: Dict[str, int] = {}
        self.car_models: Dict[Tuple[int, str], int] = {}
        self.historical_car_models: Dict[Tuple[int, str, str], int] = {}
        
        self.categories: Dict[str, int] = {}
        self.features: Dict[Tuple[int, str], int] = {}
        self.hist_categories: Dict[str, int] = {}
        self.hist_features: Dict[Tuple[int, str], int] = {}

        self._load_caches()

    def _load_caches(self):
        """Preload master table IDs into memory."""
        # Companies
        self.cursor.execute("SELECT company_id, company_name FROM companies")
        for cid, name in self.cursor.fetchall():
            self.companies[name.strip().upper()] = cid

        # Segments
        self.cursor.execute("SELECT segment_id, segment_name FROM segments")
        for sid, name in self.cursor.fetchall():
            self.segments[name.strip().lower()] = sid

        # Vehicle Types
        self.cursor.execute("SELECT vehicle_type_id, type_name FROM vehicle_types")
        for vtid, name in self.cursor.fetchall():
            self.vehicle_types[name.strip().upper()] = vtid

        # Car Models (Live)
        self.cursor.execute("SELECT model_id, company_id, model_name FROM car_models")
        for mid, cid, name in self.cursor.fetchall():
            self.car_models[(cid, name.strip().lower())] = mid

        # Historical Car Models
        self.cursor.execute("SELECT model_id, company_id, model_name, model_year_range FROM historical_car_models")
        for mid, cid, name, yrange in self.cursor.fetchall():
            self.historical_car_models[(cid, name.strip().lower(), yrange.strip())] = mid

        # Feature Categories (Live)
        self.cursor.execute("SELECT category_id, category_name FROM feature_categories")
        for cat_id, name in self.cursor.fetchall():
            self.categories[name.strip().lower()] = cat_id

        # Features (Live)
        self.cursor.execute("SELECT feature_id, category_id, feature_name FROM features")
        for fid, cid, name in self.cursor.fetchall():
            self.features[(cid, name.strip().lower())] = fid

        # Historical Feature Categories
        self.cursor.execute("SELECT category_id, category_name FROM historical_feature_categories")
        for cat_id, name in self.cursor.fetchall():
            self.hist_categories[name.strip().lower()] = cat_id

        # Historical Features
        self.cursor.execute("SELECT feature_id, category_id, feature_name FROM historical_features")
        for fid, cid, name in self.cursor.fetchall():
            self.hist_features[(cid, name.strip().lower())] = fid

    def get_or_create_company(self, company_name: str) -> int:
        norm = company_name.strip().upper()
        if norm in self.companies:
            return self.companies[norm]

        self.cursor.execute("INSERT INTO companies (company_name) VALUES (?)", (norm,))
        cid = self.cursor.lastrowid
        self.companies[norm] = cid
        self.conn.commit()
        return cid

    def get_or_create_segment(self, segment_name: Optional[str]) -> Optional[int]:
        if not segment_name:
            return None
        norm = segment_name.strip().lower()
        if norm in self.segments:
            return self.segments[norm]

        self.cursor.execute("INSERT INTO segments (segment_name) VALUES (?)", (segment_name.strip(),))
        sid = self.cursor.lastrowid
        self.segments[norm] = sid
        self.conn.commit()
        return sid

    def get_vehicle_type_id(self, vehicle_type: str = "ICE") -> int:
        norm = vehicle_type.strip().upper()
        if norm in self.vehicle_types:
            return self.vehicle_types[norm]
        # Default fallback
        return 1 if "EV" not in norm else 2

    def get_or_create_live_model(self, company_id: int, model_name: str, vehicle_type: str = "ICE") -> int:
        norm_name = model_name.strip()
        key = (company_id, norm_name.lower())
        if key in self.car_models:
            return self.car_models[key]

        # Determine segment from MODEL_SEGMENT_MAPPING
        seg_name = MODEL_SEGMENT_MAPPING.get(norm_name)
        seg_id = self.get_or_create_segment(seg_name)
        vtype_id = self.get_vehicle_type_id(vehicle_type)

        self.cursor.execute(
            """INSERT INTO car_models (company_id, segment_id, vehicle_type_id, model_name)
               VALUES (?, ?, ?, ?)""",
            (company_id, seg_id, vtype_id, norm_name)
        )
        mid = self.cursor.lastrowid
        self.car_models[key] = mid
        self.conn.commit()
        return mid

    def get_or_create_historical_model(
        self,
        company_id: int,
        model_name: str,
        year_range: str,
        full_display_name: str,
        vehicle_type: str = "ICE"
    ) -> int:
        norm_name = model_name.strip()
        norm_year = year_range.strip()
        key = (company_id, norm_name.lower(), norm_year)
        if key in self.historical_car_models:
            return self.historical_car_models[key]

        seg_name = MODEL_SEGMENT_MAPPING.get(norm_name)
        seg_id = self.get_or_create_segment(seg_name)
        vtype_id = self.get_vehicle_type_id(vehicle_type)

        self.cursor.execute(
            """INSERT INTO historical_car_models
               (company_id, segment_id, vehicle_type_id, model_name, model_year_range, full_display_name, is_discontinued)
               VALUES (?, ?, ?, ?, ?, ?, 1)""",
            (company_id, seg_id, vtype_id, norm_name, norm_year, full_display_name.strip())
        )
        mid = self.cursor.lastrowid
        self.historical_car_models[key] = mid
        self.conn.commit()
        return mid

    def get_or_create_category(self, raw_category_name: str, is_historical: bool = False) -> int:
        # Check canonical mapping first
        norm_raw = raw_category_name.strip().lower()
        target_name = CARWALE_TO_MASTER_CATEGORY.get(norm_raw, raw_category_name.strip())
        target_norm = target_name.lower()

        cache = self.hist_categories if is_historical else self.categories
        table = "historical_feature_categories" if is_historical else "feature_categories"

        if target_norm in cache:
            return cache[target_norm]

        self.cursor.execute(f"INSERT INTO {table} (category_name) VALUES (?)", (target_name,))
        cat_id = self.cursor.lastrowid
        cache[target_norm] = cat_id
        self.conn.commit()
        return cat_id

    def get_or_create_feature(self, category_id: int, feature_name: str, is_historical: bool = False) -> int:
        norm_name = feature_name.strip()
        key = (category_id, norm_name.lower())

        cache = self.hist_features if is_historical else self.features
        table = "historical_features" if is_historical else "features"

        if key in cache:
            return cache[key]

        self.cursor.execute(f"INSERT INTO {table} (category_id, feature_name) VALUES (?, ?)", (category_id, norm_name))
        fid = self.cursor.lastrowid
        cache[key] = fid
        self.conn.commit()
        return fid

    def format_feature_value(self, val: Any) -> str:
        """Format feature value into standard DB representation."""
        if val is None:
            return "No"
        vstr = str(val).strip()
        if vstr in ["✔", "✓", "True", "true"]:
            return "Yes"
        if vstr in ["✖", "✗", "False", "false", "-", ""]:
            return "No"
        return vstr

    def export_live_model_data(
        self,
        company_name: str,
        model_data: Dict[str, Any],
        vehicle_type: str = "ICE"
    ) -> int:
        """
        Export a scraped live model and all its variants into SQLite.
        Returns the number of variants ingested.
        """
        model_name = model_data.get("model") or model_data.get("model_name", "")
        variants = model_data.get("variants", {})
        if not model_name or not variants:
            return 0

        company_id = self.get_or_create_company(company_name)
        model_id = self.get_or_create_live_model(company_id, model_name, vehicle_type)

        var_count = 0
        for vname, vdata in variants.items():
            price_raw = vdata.get("price")
            price_lakhs = parse_price_lakhs(price_raw)
            variant_tag = vdata.get("tag", "Not Available")

            # Insert or replace variant
            self.cursor.execute(
                """INSERT INTO variants (model_id, variant_name, price_lakhs, variant_tag)
                   VALUES (?, ?, ?, ?)
                   ON CONFLICT(model_id, variant_name) DO UPDATE SET
                   price_lakhs = excluded.price_lakhs,
                   variant_tag = excluded.variant_tag""",
                (model_id, vname, price_lakhs, variant_tag)
            )

            # Retrieve variant_id
            self.cursor.execute(
                "SELECT variant_id FROM variants WHERE model_id = ? AND variant_name = ?",
                (model_id, vname)
            )
            row = self.cursor.fetchone()
            if not row:
                continue
            variant_id = row[0]

            # Ingest features
            categories_dict = vdata.get("categories", {})
            vf_records = []
            for cat_name, feat_dict in categories_dict.items():
                cat_id = self.get_or_create_category(cat_name, is_historical=False)
                for f_name, f_val in feat_dict.items():
                    if not f_name or f_name.strip().upper() == "PRICE":
                        continue
                    feat_id = self.get_or_create_feature(cat_id, f_name, is_historical=False)
                    formatted_val = self.format_feature_value(f_val)
                    vf_records.append((variant_id, feat_id, formatted_val))

            if vf_records:
                self.cursor.executemany(
                    """INSERT INTO variant_features (variant_id, feature_id, feature_value)
                       VALUES (?, ?, ?)
                       ON CONFLICT(variant_id, feature_id) DO UPDATE SET
                       feature_value = excluded.feature_value""",
                    vf_records
                )
            var_count += 1

        self.conn.commit()
        return var_count

    def export_historical_generation_data(
        self,
        company_name: str,
        base_model_name: str,
        generation_data: Dict[str, Any],
        vehicle_type: str = "ICE"
    ) -> int:
        """
        Export a single historical generation into historical SQLite tables.
        """
        year_range = generation_data.get("year_range")
        if not year_range:
            m = re.search(r'\[(\d{4}-\d{4})\]', generation_data.get("model", "") or generation_data.get("gen_name", ""))
            year_range = m.group(1) if m else "Historical"

        full_display_name = generation_data.get("full_name") or f"{company_name} {base_model_name} ({year_range})"
        variants = generation_data.get("variants", {})
        if not variants:
            return 0

        company_id = self.get_or_create_company(company_name)
        model_id = self.get_or_create_historical_model(
            company_id, base_model_name, year_range, full_display_name, vehicle_type
        )

        var_count = 0
        for vname, vdata in variants.items():
            price_raw = vdata.get("price")
            price_lakhs = parse_price_lakhs(price_raw)
            variant_tag = vdata.get("tag", "Not Available")
            variant_url = vdata.get("url")

            # Insert or replace historical variant
            self.cursor.execute(
                """INSERT INTO historical_variants (model_id, variant_name, price_lakhs, variant_tag, variant_url)
                   VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(model_id, variant_name) DO UPDATE SET
                   price_lakhs = excluded.price_lakhs,
                   variant_tag = excluded.variant_tag,
                   variant_url = excluded.variant_url""",
                (model_id, vname, price_lakhs, variant_tag, variant_url)
            )

            # Retrieve variant_id
            self.cursor.execute(
                "SELECT variant_id FROM historical_variants WHERE model_id = ? AND variant_name = ?",
                (model_id, vname)
            )
            row = self.cursor.fetchone()
            if not row:
                continue
            variant_id = row[0]

            # Ingest features
            categories_dict = vdata.get("categories", {})
            vf_records = []
            for cat_name, feat_dict in categories_dict.items():
                cat_id = self.get_or_create_category(cat_name, is_historical=True)
                for f_name, f_val in feat_dict.items():
                    if not f_name or f_name.strip().upper() == "PRICE":
                        continue
                    feat_id = self.get_or_create_feature(cat_id, f_name, is_historical=True)
                    formatted_val = self.format_feature_value(f_val)
                    vf_records.append((variant_id, feat_id, formatted_val))

            if vf_records:
                self.cursor.executemany(
                    """INSERT INTO historical_variant_features (variant_id, feature_id, feature_value)
                       VALUES (?, ?, ?)
                       ON CONFLICT(variant_id, feature_id) DO UPDATE SET
                       feature_value = excluded.feature_value""",
                    vf_records
                )
            var_count += 1

        self.conn.commit()
        return var_count

    def close(self):
        try:
            self.conn.close()
        except Exception:
            pass
