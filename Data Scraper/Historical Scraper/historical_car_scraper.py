"""
HISTORICAL CAR FEATURE SCRAPER (DYNAMIC SITEMAP DISCOVERY + DUAL OUTPUT)
=========================================================================
Dynamically discovers and scrapes ALL historical / discontinued generations
and variants of cars specified in `COMPANY_MODELS` from CarDekho.

Dual Output:
  1. SQLite 4NF Database: historical_cars.db (with model_year_range column)
  2. Formatted Excel:      Historical_Variant_Features.xlsx (100% exact format of Variant_Features_ICE.xlsx)

Usage:
  python main.py
  # or
  python historical_car_scraper.py
"""

import os
import re
import sys
import json
import time
import sqlite3
import argparse
import unicodedata
import urllib.request
from pathlib import Path
from typing import Dict, List, Tuple, Any, Optional

# Ensure UTF-8 output on Windows
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

try:
    import openpyxl
    from openpyxl.styles import Font
    from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
except ImportError:
    openpyxl = None
    Font = None
    ILLEGAL_CHARACTERS_RE = re.compile(r"[\000-\010]|[\013-\014]|[\016-\037]")

# Additional regex to remove any remaining XML-incompatible control characters and surrogates
EXTRA_ILLEGAL_XML_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff]")


def clean_excel_string(val: Any) -> Any:
    """
    Thoroughly sanitizes strings for Excel and SQLite:
    - Normalizes CarDekho ligature characters (e.g. \x1d -> ff, \x1e -> fi, \x1f -> fl, \x1c -> fi)
    - Strips XML-incompatible control characters preventing openpyxl IllegalCharacterError
    - Normalizes Unicode to NFC form
    - Preserves None, numbers, and booleans intact
    """
    if val is None:
        return None
    if not isinstance(val, str):
        return val

    # Ligature replacements commonly found on CarDekho
    v = (
        val.replace("\x1d", "ff")
           .replace("\x1e", "fi")
           .replace("\x1f", "fl")
           .replace("\x1c", "fi")
           .replace("\ufeff", "")
    )

    # Unicode normalization to NFC
    try:
        v = unicodedata.normalize("NFC", v)
    except Exception:
        pass

    # Strip XML 1.0 illegal control characters
    v = ILLEGAL_CHARACTERS_RE.sub("", v)
    v = EXTRA_ILLEGAL_XML_RE.sub("", v)
    return v

from playwright.sync_api import sync_playwright

# Setup paths
SCRIPT_DIR = Path(__file__).resolve().parent
PARENT_DIR = SCRIPT_DIR.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))
if str(PARENT_DIR) not in sys.path:
    sys.path.append(str(PARENT_DIR))

# Import segment normalizer if available
try:
    from segment_normalizer import normalize_segment
except ImportError:
    normalize_segment = lambda s: s.strip()

from historical_db_setup import init_historical_db, DB_FILE

REGISTRY_FILE = SCRIPT_DIR / "historical_models_registry.json"
EXCEL_FILE_ICE = SCRIPT_DIR / "Historical_Variant_Features_ICE.xlsx"
EXCEL_FILE_EV = SCRIPT_DIR / "Historical_Variant_Features_EV.xlsx"
EXCEL_FILE = EXCEL_FILE_ICE  # Default fallback
BASE_URL = "https://www.cardekho.com"

# ===========================================================================
# 1. CAR NAMES ARRAYS & SEGMENT MAPPINGS (SHARED CENTRAL CONFIG)
# ===========================================================================
# All vehicle models, segments, and EV lists are centrally maintained in
# `car_models_config.py`. To add a car or change segments, edit that file only.
from car_models_config import (
    ICE_MODELS,
    COMPANY_MODELS,
    EV_MODELS,
    LIVE_ICE_MODELS,
    LIVE_EV_MODELS,
    HISTORICAL_ONLY_MODELS,
    MODEL_SEGMENT_MAPPING,
    get_segment_for_model
)

# ---------------------------------------------------------------------------
# 2. DYNAMIC LIVE SITEMAP DISCOVERY + BACKUP REGISTRY FALLBACK
# ---------------------------------------------------------------------------

SITEMAP_TARGETS = [
    "https://www.cardekho.com/carreviews-sitemap-1.xml",
    "https://www.cardekho.com/carreviews-sitemap.xml"
]
LIVE_VARIANT_SITEMAP = "https://www.cardekho.com/car-model-variant-sitemap.xml"
SITEMAP_CACHE_FILE = SCRIPT_DIR / "sitemap_slugs_cache.json"

# Populated alongside fetch_live_sitemap_slugs() to discover undated discontinued models cleanly
ALL_REVIEW_SLUGS_CACHE: set = set()
LIVE_ACTIVE_MODELS_CACHE: set = set()

# Known slug aliases where CarDekho's URL slug differs from the display model name
MODEL_SLUG_ALIASES = {
    "konaelectric": {"konaelectric", "kona"},
    "3xo": {"3xo", "xuv3xo"},
    "urbancruiserhyryder": {"urbancruiserhyryder", "hyryder"},
    "urbancruisertaisor": {"urbancruisertaisor", "taisor"},
    "ec3": {"ec3"},
    "dzire": {"dzire", "swiftdzire", "swiftdziretour"},
    "brezza": {"brezza", "vitarabrezza"},
    "i20": {"i20", "elitei20"},
    "scorpioclassic": {"scorpioclassic", "scorpio"},
}

# Discontinued year-range labels for CarDekho slugs that omit -YYYY-YYYY in the URL
UNDATED_DISCONTINUED_YEAR_RANGES = {
    "mahindra-xuv300": "2019-2024",
    "mahindra-xuv500": "2015-2021",
    "tata-safari-storme": "2015-2019",
    "tata-hexa": "2016-2020",
    "hyundai-grand-i10": "2017-2019",
    "hyundai-xcent": "2017-2020",
    "hyundai-kona": "2019-2024",
    "maruti-vitara-brezza": "2020-2022",
    "maruti-s-cross": "2020-2022",
    "toyota-urban-cruiser": "2020-2022",
    "byd-e6": "2021-2024",
    "mahindra-scorpio": "2022-2026",
    "honda-wr-v": "2023-2024",
}


def _normalize_ascii_alnum(text: str) -> str:
    """Normalizes accented characters (e.g. 'ë-C3' -> 'ec3') and strips non-alphanumerics."""
    return re.sub(
        r'[^a-z0-9]', '',
        unicodedata.normalize('NFKD', text or '').encode('ASCII', 'ignore').decode('utf-8').lower()
    )


def _is_excluded_generation(clean_car: str, token_or_url: str, year_range: str) -> bool:
    """Shared isolation guard blocking cross-model bleed, N-Line/NRG trims, and duplicate slugs."""
    y_parts = (year_range or "").split("-")
    if len(y_parts) == 2 and y_parts[0].isdigit() and y_parts[0] == y_parts[1]:
        return True

    tok = (token_or_url or "").lower()
    # Canonical hyphenated tokens for clean word-level matching
    tok_parts = set(re.split(r'[^a-z0-9]+', tok))

    if clean_car == "tiago" and ("nrg" in tok_parts or "jtp" in tok_parts):
        return True
    if clean_car == "tigor" and "jtp" in tok_parts:
        return True
    if clean_car == "altroz" and "racer" in tok_parts:
        return True
    if clean_car == "safari" and "storme" in tok_parts:
        return True
    if clean_car == "swift" and "dzire" in tok_parts:
        return True
    if clean_car == "grandi10" and "nios" in tok_parts:
        return True
    if clean_car == "xcent" and "prime" in tok_parts:
        return True
    if clean_car == "baleno" and "rs" in tok_parts:
        return True
    if clean_car == "celerio" and "x" in tok_parts:
        return True
    if clean_car in ("venue", "i20", "creta") and (("n" in tok_parts and "line" in tok_parts) or "active" in tok_parts):
        return True
    if clean_car == "i20" and "elite-i20-2014-2017" in tok.replace("_", "-"):
        # 100% duplicate of i20-2015-2017 (same 14 trims; i20-2015-2017 also includes Magna AT 1.4)
        return True
    if clean_car == "scorpio":
        if "scorpio-n" in tok or "scorpion" in tok or "lifestyler" in tok_parts or "classic" in tok_parts:
            return True
        if tok == "mahindra-scorpio" or "/mahindra/scorpio" in tok:
            if "2014-2022" not in year_range and "2009-2014" not in year_range:
                return True
    if clean_car == "scorpioclassic" and ("scorpio-n" in tok or bool(re.search(r'(?:19|20)\d{2}-(?:19|20)\d{2}', tok) and "2022-2026" not in year_range)):
        return True
    if clean_car == "hector" and (tok == "mg-hector" or tok.endswith("/mg/hector/variants.htm") or tok.endswith("/mg/hector")):
        return True
    if clean_car == "hectorplus" and (tok == "mg-hector-plus" or tok.endswith("/mg/hector-plus/variants.htm") or tok.endswith("/mg/hector-plus")):
        return True
    if clean_car == "tigor" and (tok == "tata-tigor" or "/tata/tigor/" in tok):
        return True
    if clean_car == "xuv7xo" and "xuv700" in tok.replace("-", ""):
        return True
    # Filter CarDekho 1-variant upcoming/placeholder slugs
    if any(bad in tok for bad in ("s-cross-2022", "xuv500-2024", "kona-electric-2024")):
        return True
    return False


def fetch_live_sitemap_slugs() -> Optional[set]:
    """
    Directly opens CarDekho's live XML sitemaps over HTTP on every run:
      - Dated & undated review slugs from carreviews-sitemap*.xml
      - Active live showroom models from car-model-variant-sitemap.xml (to identify discontinued undated pages)
    Falls back to sitemap_slugs_cache.json if unreachable.
    """
    global ALL_REVIEW_SLUGS_CACHE, LIVE_ACTIVE_MODELS_CACHE
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    all_rev_pattern = re.compile(r'/user-review/([a-z0-9-]+)/', re.I)
    dated_pattern = re.compile(r'^([a-z0-9-]+-(?:19|20)\d{2}-(?:19|20)\d{2})$', re.I)
    all_dated_slugs = set()
    all_review_slugs = set()
    live_active = set()
    success = False

    print("\n>>> Fetching CarDekho live XML sitemaps directly over HTTP...")
    for u in SITEMAP_TARGETS:
        for attempt in range(1, 3):
            try:
                req = urllib.request.Request(u, headers=headers)
                with urllib.request.urlopen(req, timeout=15) as resp:
                    if resp.status == 200:
                        content = resp.read().decode("utf-8", errors="ignore")
                        matches = [m.lower() for m in all_rev_pattern.findall(content)]
                        all_review_slugs.update(matches)
                        dated = [m for m in matches if dated_pattern.match(m)]
                        all_dated_slugs.update(dated)
                        success = True
                        print(f"    [Live Sitemap OK] {u.split('/')[-1]}: {len(dated)} dated / {len(matches)} total review slugs.")
                        break
            except Exception as e:
                if attempt < 2:
                    print(f"    [Live Sitemap Retry] {u.split('/')[-1]} attempt {attempt} failed ({e}). Retrying in 1s...")
                    time.sleep(1)
                else:
                    print(f"    [Live Sitemap Warning] Failed to reach {u.split('/')[-1]}: {e}")

    # Fetch live variant sitemap so we can distinguish discontinued undated slugs from active showroom models
    try:
        req_live = urllib.request.Request(LIVE_VARIANT_SITEMAP, headers=headers)
        with urllib.request.urlopen(req_live, timeout=20) as resp_live:
            if resp_live.status == 200:
                live_xml = resp_live.read().decode("utf-8", errors="ignore")
                for bm in set(re.findall(r'/overview/([^/]+)/', live_xml, re.I)):
                    live_active.add(_normalize_ascii_alnum(bm))
                print(f"    [Live Variant Sitemap OK] Identified {len(live_active)} active showroom models.")
    except Exception as e:
        print(f"    [Live Variant Sitemap Warning] Optional check failed ({e}).")

    ALL_REVIEW_SLUGS_CACHE = all_review_slugs
    if live_active:
        LIVE_ACTIVE_MODELS_CACHE = live_active

    if success and all_dated_slugs:
        try:
            with open(SITEMAP_CACHE_FILE, "w", encoding="utf-8") as f:
                json.dump(sorted(list(all_dated_slugs)), f, indent=2)
        except Exception:
            pass
        return all_dated_slugs

    # Failover: Read from local sitemap cache
    if SITEMAP_CACHE_FILE.exists():
        try:
            with open(SITEMAP_CACHE_FILE, "r", encoding="utf-8") as f:
                cached = json.load(f)
            if isinstance(cached, list) and cached:
                print(f"    [Failover Cache OK] Loaded {len(cached)} historical slugs from local {SITEMAP_CACHE_FILE.name}.")
                return set(cached)
        except Exception as e:
            print(f"    [Cache Warning] Failed reading {SITEMAP_CACHE_FILE.name}: {e}")

    return None

def load_backup_registry() -> Dict[str, Any]:
    """Loads persistent backup registry JSON."""
    if REGISTRY_FILE.exists():
        try:
            with open(REGISTRY_FILE, "r", encoding="utf-8") as f:
                content = f.read().strip()
                if not content:
                    return {}
                data = json.loads(content)
                if isinstance(data, dict):
                    return data
        except Exception as e:
            print(f"    [Registry Warning] Failed reading {REGISTRY_FILE.name}: {e}")
    return {}


def save_backup_registry(registry: Dict[str, Any]):
    """Saves updated backup registry JSON containing only the configured cars and timestamps."""
    try:
        with open(REGISTRY_FILE, "w", encoding="utf-8") as f:
            json.dump(registry, f, indent=2)
    except Exception as e:
        print(f"    [Registry Warning] Failed saving {REGISTRY_FILE.name}: {e}")


def resolve_generations_for_car(
    company: str,
    car_name: str,
    live_slugs: Optional[set],
    backup_registry: Dict[str, Any],
    is_ev: bool = False
) -> List[Dict[str, str]]:
    """
    PRIORITY 1: Searches LIVE CarDekho sitemaps (both dated YYYY-YYYY slugs and undated discontinued slugs).
    PRIORITY 2: Merges seamlessly with verified generations in backup registry.
    Applies strict sub-model isolation guards and alias normalization.
    """
    clean_car = _normalize_ascii_alnum(car_name)
    brand_clean = _normalize_ascii_alnum(company)
    # Canonical brand prefix used in CarDekho URLs
    cd_brand = "maruti" if "maruti" in brand_clean else ("mg" if "mgmotor" in brand_clean else brand_clean)
    target_names = MODEL_SLUG_ALIASES.get(clean_car, {clean_car})
    generations_from_sitemap = []

    def _matches_slug(prefix: str, for_alias_set: set) -> bool:
        if not prefix.startswith(cd_brand + "-"):
            return False
        if _is_excluded_generation(clean_car, prefix, ""):
            return False
        prefix_model = prefix[len(cd_brand) + 1:]
        prefix_model_clean = _normalize_ascii_alnum(prefix_model)
        slug_parts = prefix.lower().split("-")
        slug_has_ev = "ev" in slug_parts or "electric" in slug_parts
        car_has_ev = "ev" in clean_car or "electric" in clean_car
        if not is_ev and slug_has_ev:
            return False
        if prefix_model_clean in for_alias_set:
            return True
        if is_ev and slug_has_ev and any(a in prefix_model_clean for a in for_alias_set):
            return True
        return False

    # ---------------------------------------------------------
    # 1a. LIVE SITEMAP SEARCH (DATED YYYY-YYYY SLUGS)
    # ---------------------------------------------------------
    seen_years = set()
    if live_slugs:
        for s in sorted(list(live_slugs)):
            m_year = re.search(r'((?:19|20)\d{2}-(?:19|20)\d{2})$', s)
            if not m_year:
                continue
            year_range = m_year.group(1)
            prefix = s[:-(len(year_range) + 1)]
            if _is_excluded_generation(clean_car, s, year_range):
                continue
            if _matches_slug(prefix, target_names):
                if year_range not in seen_years:
                    seen_years.add(year_range)
                    sub_slug = prefix[len(cd_brand) + 1:]
                    variants_url = f"{BASE_URL}/{cd_brand}/{sub_slug}-{year_range}/variants.htm"
                    generations_from_sitemap.append({
                        "model_name": car_name,
                        "year_range": year_range,
                        "variants_page_url": variants_url,
                        "source": "sitemap",
                        "last_scraped": None
                    })

    # ---------------------------------------------------------
    # 1b. UNDATED DISCONTINUED SLUGS (ONLY WHEN NOT IN LIVE VARIANT SITEMAP)
    # ---------------------------------------------------------
    if ALL_REVIEW_SLUGS_CACHE and LIVE_ACTIVE_MODELS_CACHE:
        for s in sorted(list(ALL_REVIEW_SLUGS_CACHE)):
            if re.search(r'-(?:19|20)\d{2}-(?:19|20)\d{2}$', s):
                continue
            if _is_excluded_generation(clean_car, s, ""):
                continue
            # Strictly match undated slugs that are explicitly cataloged in UNDATED_DISCONTINUED_YEAR_RANGES
            # to prevent active live showroom cars from being falsely labeled as discontinued.
            if s not in UNDATED_DISCONTINUED_YEAR_RANGES:
                continue
            if not _matches_slug(s, target_names):
                continue
            # Ensure this specific CarDekho slug is NOT currently an active live showroom model (except scorpio classic)
            collapsed_full = _normalize_ascii_alnum(s)
            if collapsed_full in LIVE_ACTIVE_MODELS_CACHE and clean_car != "scorpioclassic":
                continue
            yr_label = UNDATED_DISCONTINUED_YEAR_RANGES[s]
            sub_slug = s[len(cd_brand) + 1:]
            variants_url = f"{BASE_URL}/{cd_brand}/{sub_slug}/variants.htm"
            generations_from_sitemap.append({
                "model_name": car_name,
                "year_range": yr_label,
                "variants_page_url": variants_url,
                "source": "sitemap_discontinued",
                "last_scraped": None
            })

    # ---------------------------------------------------------
    # 2. VERIFIED BACKUP REGISTRY COLLECTION & MERGE
    # ---------------------------------------------------------
    company_key = company.upper()
    registry_gens = []
    if company_key in backup_registry:
        reg_items = backup_registry[company_key]
        if isinstance(reg_items, list):
            for item in reg_items:
                if _normalize_ascii_alnum(item.get("model_name", "")) == clean_car:
                    item_url = item.get("variants_page_url", "") or ""
                    item_yr = item.get("year_range", "") or ""
                    if _is_excluded_generation(clean_car, item_url, item_yr):
                        continue
                    registry_gens.append({
                        "model_name": car_name,
                        "year_range": item_yr,
                        "variants_page_url": item_url,
                        "source": item.get("source", "verified_registry"),
                        "last_scraped": item.get("last_scraped")
                    })

    # Merge both sources deduplicating by URL AND by year_range (prevents /carmodels/ vs /variants.htm dupes)
    combined_by_year = {}
    for g in registry_gens:
        u = g.get("variants_page_url")
        yr = g.get("year_range") or u
        if u:
            combined_by_year[yr] = g
    for g in generations_from_sitemap:
        u = g.get("variants_page_url")
        yr = g.get("year_range") or u
        if u:
            existing = combined_by_year.get(yr)
            if existing:
                # Preserve existing verified /carmodels/ URL & timestamp when year_range already resolved
                if existing.get("last_scraped") or "/carmodels/" in (existing.get("variants_page_url") or ""):
                    continue
            combined_by_year[yr] = g

    final_generations = list(combined_by_year.values())

    def get_start_year(g):
        m = re.search(r'(\d{4})', g.get("year_range", ""))
        return int(m.group(1)) if m else 0

    final_generations.sort(key=get_start_year)

    # Keep backup registry updated
    if final_generations:
        if company_key not in backup_registry or not isinstance(backup_registry[company_key], list):
            backup_registry[company_key] = []
        existing_others = [
            item for item in backup_registry[company_key]
            if _normalize_ascii_alnum(item.get("model_name", "")) != clean_car
        ]
        backup_registry[company_key] = existing_others + final_generations
        save_backup_registry(backup_registry)

    return final_generations

# ---------------------------------------------------------------------------
# 3. DATABASE SAVING (SQLite 4NF with model_year_range)
# ---------------------------------------------------------------------------

def parse_price_lakhs(price_str: Any) -> Optional[float]:
    """Extracts numerical price in Lakhs."""
    if isinstance(price_str, (int, float)):
        return float(price_str)
    if not price_str or not isinstance(price_str, str):
        return None
    p_clean = price_str.replace("₹", "").replace("Rs.", "").replace("*", "").strip()
    m = re.search(r"(\d+\.?\d*)", p_clean)
    if m:
        try:
            val = float(m.group(1))
            if "cr" in p_clean.lower():
                val = val * 100.0
            return val
        except ValueError:
            return None
    return None


def save_to_sqlite(
    company: str,
    model_name: str,
    year_range: str,
    variant_name: str,
    price_lakhs: Optional[float],
    tag: str,
    variant_url: str,
    features: List[Dict[str, str]],
    vehicle_type: str = "ICE",
    db_path: Path = DB_FILE
):
    """Saves a single variant and its features to the SQLite 4NF database with retry and WAL mode."""
    clean_comp = clean_excel_string(company).upper().strip()
    clean_m_name = clean_excel_string(model_name).strip()
    clean_y_range = clean_excel_string(year_range).strip()
    clean_v_name = clean_excel_string(variant_name).strip()
    clean_tag = clean_excel_string(tag).strip()
    clean_url = clean_excel_string(variant_url).strip()
    norm_seg = get_segment_for_model(model_name)
    v_type_norm = vehicle_type.strip().upper() if vehicle_type else "ICE"
    full_display_name = f"{clean_comp} {clean_m_name} ({clean_y_range})" if clean_y_range else f"{clean_comp} {clean_m_name}"

    for attempt in range(1, 4):
        conn = None
        cursor = None
        try:
            conn = sqlite3.connect(str(db_path), timeout=60.0)
            conn.execute("PRAGMA foreign_keys = ON;")
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.execute("PRAGMA busy_timeout = 60000;")
            cursor = conn.cursor()

            # 1. Company
            cursor.execute("INSERT OR IGNORE INTO companies (company_name) VALUES (?)", (clean_comp,))
            cursor.execute("SELECT company_id FROM companies WHERE UPPER(company_name) = UPPER(?)", (clean_comp,))
            company_id = cursor.fetchone()[0]

            # 2. Segment
            cursor.execute("INSERT OR IGNORE INTO segments (segment_name) VALUES (?)", (norm_seg,))
            cursor.execute("SELECT segment_id FROM segments WHERE segment_name = ?", (norm_seg,))
            segment_id = cursor.fetchone()[0]

            # 3. Vehicle Type
            cursor.execute("INSERT OR IGNORE INTO vehicle_types (type_name) VALUES (?)", (v_type_norm,))
            cursor.execute("SELECT vehicle_type_id FROM vehicle_types WHERE UPPER(type_name) = UPPER(?)", (v_type_norm,))
            vehicle_type_id = cursor.fetchone()[0]

            # 4. Historical Car Model
            cursor.execute("""
                INSERT INTO historical_car_models (
                    company_id, segment_id, vehicle_type_id, model_name, model_year_range, full_display_name, is_discontinued
                ) VALUES (?, ?, ?, ?, ?, ?, 1)
                ON CONFLICT(company_id, model_name, model_year_range) DO UPDATE SET
                    full_display_name = excluded.full_display_name
            """, (company_id, segment_id, vehicle_type_id, clean_m_name, clean_y_range, full_display_name))
            
            cursor.execute(
                "SELECT model_id FROM historical_car_models WHERE company_id = ? AND model_name = ? AND model_year_range = ?",
                (company_id, clean_m_name, clean_y_range)
            )
            model_id = cursor.fetchone()[0]

            # 5. Historical Variant
            cursor.execute("""
                INSERT INTO historical_variants (model_id, variant_name, price_lakhs, variant_tag, variant_url)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(model_id, variant_name) DO UPDATE SET
                    price_lakhs = excluded.price_lakhs,
                    variant_tag = excluded.variant_tag,
                    variant_url = excluded.variant_url
            """, (model_id, clean_v_name, price_lakhs, clean_tag, clean_url))
            
            cursor.execute(
                "SELECT variant_id FROM historical_variants WHERE model_id = ? AND variant_name = ?",
                (model_id, clean_v_name)
            )
            variant_id = cursor.fetchone()[0]

            # 6. Historical Features & Specs
            for f in features:
                cat_name = clean_excel_string(f.get("category", "Other")).strip()
                feat_name = clean_excel_string(f.get("feature", "")).strip()
                feat_val = clean_excel_string(f.get("value", "")).strip()

                if not feat_name:
                    continue

                cursor.execute("INSERT OR IGNORE INTO historical_feature_categories (category_name) VALUES (?)", (cat_name,))
                cursor.execute("SELECT category_id FROM historical_feature_categories WHERE category_name = ?", (cat_name,))
                cat_id = cursor.fetchone()[0]

                cursor.execute("INSERT OR IGNORE INTO historical_features (category_id, feature_name) VALUES (?, ?)", (cat_id, feat_name))
                cursor.execute("SELECT feature_id FROM historical_features WHERE category_id = ? AND feature_name = ?", (cat_id, feat_name))
                feat_id = cursor.fetchone()[0]

                cursor.execute("""
                    INSERT INTO historical_variant_features (variant_id, feature_id, feature_value)
                    VALUES (?, ?, ?)
                    ON CONFLICT(variant_id, feature_id) DO UPDATE SET
                        feature_value = excluded.feature_value
                """, (variant_id, feat_id, feat_val))

            conn.commit()
            return
        except sqlite3.OperationalError as e:
            if conn:
                try:
                    conn.rollback()
                except Exception:
                    pass
            if "locked" in str(e).lower() and attempt < 3:
                time.sleep(2 * attempt)
                continue
            print(f"      [DB Error] Could not save {clean_v_name}: {e}")
            break
        except Exception as e:
            if conn:
                try:
                    conn.rollback()
                except Exception:
                    pass
            print(f"      [DB Error] Could not save {clean_v_name}: {e}")
            break
        finally:
            if cursor:
                try:
                    cursor.close()
                except Exception:
                    pass
            if conn:
                try:
                    conn.close()
                except Exception:
                    pass


# ---------------------------------------------------------------------------
# 4. EXCEL EXPORT (100% Exact Parity with Variant_Features_ICE.xlsx)
# ---------------------------------------------------------------------------

def format_price_for_excel(raw_price: Any) -> str:
    """Formats price strings to match Variant_Features_ICE.xlsx format (e.g. '₹8.35 Lakh')."""
    if raw_price is None:
        return "Not Available"
    p_str = clean_excel_string(str(raw_price)).replace("*", "").replace("₹", "").strip()
    if not p_str or p_str.lower() in ("n/a", "none"):
        return "Not Available"
    m = re.search(r"(\d+\.?\d*)", p_str)
    if m:
        num = m.group(1)
        return f"₹{num} Lakh" if "lakh" in p_str.lower() or float(num) < 1000 else f"₹{num}"
    return f"₹{p_str}"


def format_value_for_excel(val: Any) -> str:
    """Converts boolean indicators to checkmark (\u2714) and cross (\u2716), preserving text specs."""
    if val is None:
        return "Not Available"
    v_clean = clean_excel_string(str(val)).strip()
    if v_clean.lower() in ("yes", "true", "available"):
        return "✔"
    if v_clean.lower() in ("no", "false", "not available"):
        return "✖"
    if not v_clean or v_clean.lower() in ("none", "null", "n/a"):
        return "Not Available"
    return v_clean


FORCE_SCRAPE_ALL = "--force" in sys.argv


def get_already_scraped_db_models(db_path: Path = DB_FILE) -> set:
    """Returns a set of (COMPANY, model_display_lower) tuples already present with variants in SQLite DB."""
    scraped = set()
    if not db_path.exists():
        return scraped
    try:
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        cursor.execute("""
            SELECT UPPER(c.company_name), LOWER(m.full_display_name), LOWER(m.model_name), m.model_year_range
            FROM historical_car_models m
            JOIN companies c ON m.company_id = c.company_id
            JOIN historical_variants v ON m.model_id = v.model_id
            GROUP BY m.model_id
            HAVING COUNT(v.variant_id) > 0
        """)
        for r in cursor.fetchall():
            comp = r[0].strip()
            full_d = r[1].strip() if r[1] else ""
            m_name = r[2].strip() if r[2] else ""
            y_range = r[3].strip() if r[3] else ""
            if full_d:
                scraped.add((comp, full_d))
            if m_name and y_range:
                scraped.add((comp, f"{m_name} ({y_range})".lower()))
                scraped.add((comp, f"{comp} {m_name} ({y_range})".lower()))
        cursor.close()
        conn.close()
    except Exception:
        pass
    return scraped


def get_already_scraped_excel_models(excel_path: Path = EXCEL_FILE) -> set:
    """Returns a set of (COMPANY, model_display_lower) tuples already present in Excel."""
    scraped = set()
    if not openpyxl or not excel_path.exists():
        return scraped
    for attempt in range(1, 4):
        try:
            wb = openpyxl.load_workbook(str(excel_path), read_only=True)
            for s_name in wb.sheetnames:
                ws = wb[s_name]
                for row in ws.iter_rows(min_col=1, max_col=1, values_only=True):
                    val = row[0]
                    if val and val != "Model Name":
                        scraped.add((s_name.upper().strip(), str(val).strip().lower()))
            wb.close()
            break
        except PermissionError:
            if attempt < 3:
                time.sleep(1)
            else:
                print(f"    [Resume Notice] '{excel_path.name}' is currently locked. Cannot read pre-existing models.")
        except Exception as e:
            print(f"    [Resume Notice] Could not read existing Excel file: {e}")
            break
    return scraped


def save_model_to_excel(
    company: str,
    model_name: str,
    year_range: str,
    model_data: Dict[str, Dict[str, Any]],
    excel_path: Path = EXCEL_FILE
):
    """
    Saves or updates scraped model variants and features in Excel,
    maintaining 100% exact format parity with Variant_Features_ICE.xlsx:
      - Sheet per Company (uppercase, e.g. TATA, HYUNDAI)
      - Bold Header: ['Model Name', 'Feature Category', 'Feature', <Variant 1>, <Variant 2>, ...]
      - Alphabetical Feature Categories with 'PRICE' in alphabetical position and 'TAG' at the end
      - Category label printed only on the first row of each category (None for subsequent rows)
      - Values: '✔' for Yes, '✖' for No, '₹X.XX Lakh' for Price, exact text specs otherwise
      - Separator blank row after each car model block
      - Updates existing model block in-place or appends if new
      - Built-in retry and emergency backup saving to guarantee 0% data loss
    """
    if not openpyxl:
        print("    [Excel Warning] openpyxl library not installed. Skipping Excel export.")
        return

    model_display = clean_excel_string(f"{model_name} ({year_range})" if year_range else model_name)

    wb = None
    if excel_path.exists():
        try:
            wb = openpyxl.load_workbook(str(excel_path))
        except Exception as e:
            print(f"    [Excel Warning] Could not load '{excel_path.name}' ({e}). Creating clean workbook...")
            wb = openpyxl.Workbook()
            if "Sheet" in wb.sheetnames:
                wb.remove(wb["Sheet"])
    else:
        wb = openpyxl.Workbook()
        if "Sheet" in wb.sheetnames:
            wb.remove(wb["Sheet"])

    # Sanitize sheet title (Excel limits to 31 chars, forbids \ / ? * : [ ])
    sheet_name = re.sub(r'[\\/*?:\[\]]', '', company.upper().strip())[:31]
    if not sheet_name:
        sheet_name = "UNKNOWN"

    if sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
    else:
        if "Sheet" in wb.sheetnames and len(wb.sheetnames) == 1:
            ws = wb["Sheet"]
            ws.title = sheet_name
        else:
            ws = wb.create_sheet(title=sheet_name)

    sorted_variants = sorted([clean_excel_string(v) for v in model_data.keys()])
    if not sorted_variants:
        return

    # 1. Collect all categories, features, and values for this model
    cat_features: Dict[str, set] = {}
    feat_lookup: Dict[Tuple[str, str, str], Any] = {}

    for v_name, v_info in model_data.items():
        v_clean_key = clean_excel_string(v_name)
        price = v_info.get("price_lakhs")
        if price is None:
            price = v_info.get("price", "Not Available")
        tag = v_info.get("tag", "Not Available")

        # PRICE and TAG categories
        cat_features.setdefault("PRICE", set()).add("Price")
        feat_lookup[(v_clean_key, "PRICE", "Price")] = price

        cat_features.setdefault("TAG", set()).add("Tag")
        feat_lookup[(v_clean_key, "TAG", "Tag")] = tag

        for f in v_info.get("features", []):
            cat = clean_excel_string(str(f.get("category", "Other"))).strip()
            feat = clean_excel_string(str(f.get("feature", ""))).strip()
            val = clean_excel_string(f.get("value", "Not Available"))
            if feat:
                cat_features.setdefault(cat, set()).add(feat)
                feat_lookup[(v_clean_key, cat, feat)] = val

    # Sort categories: alphabetical, with TAG placed at the very end
    other_cats = sorted([c for c in cat_features.keys() if c != "TAG"])
    ordered_cats = other_cats + (["TAG"] if "TAG" in cat_features else [])

    # 2. Build rows for this model's block
    block_rows = []
    # Header Row (Bold)
    header_row = [clean_excel_string(c) for c in (["Model Name", "Feature Category", "Feature"] + sorted_variants)]
    block_rows.append((header_row, True))

    # Data Rows
    for cat in ordered_cats:
        sorted_feats = sorted(cat_features[cat])
        first_feat = True
        for feat in sorted_feats:
            cat_label = cat if first_feat else None
            first_feat = False

            row_vals = [clean_excel_string(model_display), clean_excel_string(cat_label), clean_excel_string(feat)]
            for v_name in sorted_variants:
                raw_val = feat_lookup.get((v_name, cat, feat), "Not Available")
                if cat == "PRICE" and feat == "Price":
                    val_formatted = format_price_for_excel(raw_val)
                elif cat == "TAG" and feat == "Tag":
                    val_formatted = clean_excel_string(str(raw_val)).strip() if raw_val and str(raw_val).strip() else "Not Available"
                else:
                    val_formatted = format_value_for_excel(raw_val)
                row_vals.append(clean_excel_string(val_formatted))

            block_rows.append((row_vals, False))

    # Blank separator row after model block
    block_rows.append(([None] * len(header_row), False))

    # 3. Check if model block already exists in sheet
    start_r = None
    end_r = None
    r = 1
    while r <= ws.max_row:
        if ws.cell(r, 1).value == "Model Name":
            next_m = ws.cell(r + 1, 1).value
            if next_m and str(next_m).strip().lower() == str(model_display).strip().lower():
                start_r = r
                scan_r = r + 1
                while scan_r <= ws.max_row:
                    if ws.cell(scan_r, 1).value == "Model Name":
                        break
                    scan_r += 1
                end_r = scan_r - 1
                while end_r > start_r and all(ws.cell(end_r, c).value is None for c in range(1, ws.max_column + 1)):
                    end_r -= 1
                if end_r + 1 <= ws.max_row and all(ws.cell(end_r + 1, c).value is None for c in range(1, min(10, ws.max_column + 1))):
                    end_r += 1
                break
        r += 1

    bold_font = Font(bold=True)
    regular_font = Font(bold=False)

    if start_r is not None and end_r is not None:
        print(f"    [Excel] Updating existing '{model_display}' block in {excel_path.name} (Rows {start_r}-{end_r})...")
        ws.delete_rows(start_r, end_r - start_r + 1)
        insert_at = start_r
    else:
        is_empty = (ws.max_row <= 1 and all(ws.cell(1, col).value is None for col in range(1, 10)))
        if is_empty:
            insert_at = 1
        else:
            insert_at = ws.max_row + 1
            if ws.max_row >= 1 and ws.cell(ws.max_row, 1).value is not None:
                ws.cell(insert_at, 1).value = None
                insert_at += 1
        print(f"    [Excel] Appending new '{model_display}' block in {excel_path.name} at Row {insert_at}...")

    ws.insert_rows(insert_at, amount=len(block_rows))
    for idx, (row_data, is_b) in enumerate(block_rows):
        cur_row = insert_at + idx
        for col_idx, cell_val in enumerate(row_data, start=1):
            cell = ws.cell(cur_row, col_idx)
            cell.value = clean_excel_string(cell_val)
            cell.font = bold_font if is_b else regular_font

    # Ensure no leading blank rows exist at the top of the worksheet
    while ws.max_row > 1 and all(ws.cell(1, col).value is None for col in range(1, min(15, ws.max_column + 1))):
        ws.delete_rows(1, 1)

    # Save with 3-attempt retry loop on PermissionError and emergency backup fallback
    saved = False
    for attempt in range(1, 4):
        try:
            wb.save(str(excel_path))
            saved = True
            print(f"    [Excel Success] Saved '{model_display}' ({len(sorted_variants)} variants, {len(block_rows)} rows) into {excel_path.name} (Sheet: {sheet_name})!")
            break
        except PermissionError:
            print(f"    [Excel Locked Warning] '{excel_path.name}' is open in Excel or another program! Attempt {attempt}/3. Waiting 5s before retrying... Please close the file!")
            time.sleep(5)
        except Exception as e_save:
            print(f"    [Excel Save Error] Could not save {excel_path.name}: {e_save}")
            break

    if not saved:
        try:
            backup_path = excel_path.with_name(f"{excel_path.stem}_backup_{int(time.time())}.xlsx")
            wb.save(str(backup_path))
            print(f"    [Excel Backup Saved] File was locked, so emergency backup copy was saved to '{backup_path.name}' (NO DATA LOST)!")
        except Exception as e_b:
            print(f"    [Excel Critical] Could not write backup copy: {e_b}")


# ---------------------------------------------------------------------------
# 5. CORE SCRAPER CLASS (Playwright Extraction)
# ---------------------------------------------------------------------------

class HistoricalCarScraper:
    def __init__(self, headless: bool = True):
        self.headless = headless
        self.playwright = None
        self.browser = None
        self.page = None

    def start(self):
        """Initializes the Playwright browser session."""
        try:
            self.playwright = sync_playwright().start()
            self.browser = self.playwright.chromium.launch(
                headless=self.headless,
                args=["--disable-blink-features=AutomationControlled", "--no-sandbox"]
            )
            self.page = self.browser.new_page(
                user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
            )
            self.page.route(
                "**/*.{png,jpg,jpeg,svg,gif,webp,woff,woff2,ttf,mp4}",
                lambda route: route.abort()
            )
        except Exception as e:
            print(f"    [Browser Init Error] Could not start browser: {e}")

    def close(self):
        """Closes the browser session."""
        if self.page:
            try:
                self.page.close()
            except Exception:
                pass
            self.page = None
        if self.browser:
            try:
                self.browser.close()
            except Exception:
                pass
            self.browser = None
        if self.playwright:
            try:
                self.playwright.stop()
            except Exception:
                pass
            self.playwright = None

    def ensure_browser_alive(self):
        """Checks browser health and automatically restarts if crashed or disconnected."""
        is_healthy = False
        try:
            if self.browser and self.browser.is_connected() and self.page and not self.page.is_closed():
                # Fast heartbeat ping
                self.page.evaluate("1 + 1")
                is_healthy = True
        except Exception:
            is_healthy = False

        if not is_healthy:
            print("    [Browser Health] Browser crashed or disconnected. Re-initializing browser session...")
            self.close()
            time.sleep(2)
            self.start()

    def extract_variant_links(self, variants_page_url: str) -> List[Dict[str, str]]:
        """Discovers all variant overview links from a generation's variants page with retries."""
        self.ensure_browser_alive()
        print(f"    [Discovery] Loading variants from: {variants_page_url}")

        loaded = False
        for attempt in range(1, 3):
            try:
                self.page.goto(variants_page_url, wait_until="domcontentloaded", timeout=45000)
                time.sleep(2)
                loaded = True
                break
            except Exception as e:
                if attempt < 2:
                    print(f"    [Warning] Timeout loading variants page (attempt {attempt}). Retrying...")
                    self.ensure_browser_alive()
                    time.sleep(2)
                else:
                    print(f"    [Warning] Failed loading variants page after retries: {e}")
                    return []

        if not loaded:
            return []

        current_url = (self.page.url or "").lower()
        if re.search(r'cardekho\.com/(?:cars/[^/]+|[^/]+-cars)/?$', current_url):
            print(f"    [Skip] Broken/redirected URL landed on brand homepage: {self.page.url}")
            return []

        try:
            hrefs = self.page.evaluate("""() => {
                const links = Array.from(document.querySelectorAll("a[href*='/overview/']"));
                return links.map(a => {
                    let h = a.getAttribute('href') || '';
                    if (!h.startsWith('http')) h = 'https://www.cardekho.com' + h;
                    let text = a.innerText.trim();
                    return { href: h, text: text };
                });
            }""")
        except Exception as e:
            print(f"    [Warning] Failed evaluating variant links on page: {e}")
            return []

        seen = set()
        variant_items = []
        for item in hrefs:
            href = item.get("href", "")
            if href and href not in seen and href.endswith(".htm"):
                seen.add(href)
                slug = href.split("/")[-1].replace(".htm", "")
                text_clean = clean_excel_string(item.get("text", "")).strip()
                name = text_clean if text_clean else slug.replace("_", " ")
                variant_items.append({"name": name, "url": href, "slug": slug})

        print(f"    [Found] Discovered {len(variant_items)} unique variants for this generation.")
        return variant_items

    def extract_variant_features(self, variant_url: str, default_name: str) -> Dict[str, Any]:
        """Scrapes specifications, price, and tag for a single variant with full error resilience."""
        self.ensure_browser_alive()
        try:
            self.page.goto(variant_url, wait_until="domcontentloaded", timeout=35000)
            time.sleep(1)
        except Exception as e:
            print(f"      [Failed loading {variant_url}]: {e}")
            return {"name": default_name, "price_lakhs": None, "tag": "Not Available", "features": []}

        try:
            # 1. Price
            price_lakhs = None
            price_selectors = [".priceSection .price", ".vCardPrice", ".price", "span:has-text('Lakh')"]
            for sel in price_selectors:
                try:
                    el = self.page.locator(sel)
                    if el.count() > 0:
                        txt = el.first.inner_text().strip()
                        p_parsed = parse_price_lakhs(txt)
                        if p_parsed is not None:
                            price_lakhs = p_parsed
                            break
                except Exception:
                    continue

            # 2. Tag
            tag = "Not Available"
            try:
                badge_el = self.page.locator(".bestPickBadge, .budgetBadge, [class*='Badge'], [class*='badge']")
                if badge_el.count() > 0 and badge_el.first.is_visible():
                    t_txt = clean_excel_string(badge_el.first.inner_text().strip())
                    if t_txt:
                        tag = t_txt
            except Exception:
                pass

            # 3. Variant Title
            variant_title = default_name
            try:
                title_el = self.page.locator("h1, .vCardTitle, .variantTitle")
                if title_el.count() > 0:
                    vt = clean_excel_string(title_el.first.inner_text().strip())
                    if vt:
                        variant_title = vt
            except Exception:
                pass

            # 4. Technical Specs
            features = []
            try:
                specs_container = self.page.locator("#technicalSpecs, .technicalSpecs, [id*='technicalSpecs']")
                if specs_container.count() > 0:
                    h3_nodes = specs_container.first.locator("h3")
                    for i in range(h3_nodes.count()):
                        try:
                            h3 = h3_nodes.nth(i)
                            category = clean_excel_string(h3.inner_text().strip())
                            if not category:
                                continue

                            tbl = h3.locator("+ table")
                            if tbl.count() == 0:
                                tbl = h3.locator("xpath=following-sibling::table[1]")

                            rows = tbl.locator("tbody tr")
                            for r_idx in range(rows.count()):
                                try:
                                    row = rows.nth(r_idx)
                                    cols = row.locator("td")
                                    if cols.count() < 2:
                                        continue

                                    feat_name = clean_excel_string(cols.nth(0).inner_text().strip())
                                    if not feat_name:
                                        continue

                                    val_cell = cols.nth(1)
                                    if val_cell.locator("i.icon-check").count() > 0:
                                        val = "Yes"
                                    elif val_cell.locator("i.icon-deletearrow").count() > 0:
                                        val = "No"
                                    else:
                                        val = clean_excel_string(val_cell.inner_text().strip())
                                        if not val:
                                            val = "Not Available"

                                    features.append({
                                        "category": category,
                                        "feature": feat_name,
                                        "value": val
                                    })
                                except Exception:
                                    continue
                        except Exception:
                            continue
            except Exception:
                pass

            return {
                "name": variant_title,
                "price_lakhs": price_lakhs,
                "tag": tag,
                "features": features
            }
        except Exception as e_all:
            print(f"      [Scrape Warning] Exception parsing {variant_url}: {e_all}")
            return {
                "name": default_name,
                "price_lakhs": price_lakhs,
                "tag": tag,
                "features": []
            }


# ---------------------------------------------------------------------------
# 6. RUNNER & ORCHESTRATION
# ---------------------------------------------------------------------------

def process_mapping(
    mapping: Dict[str, set],
    vehicle_type: str,
    live_slugs: Optional[set],
    backup_registry: Dict[str, Any],
    scraper: HistoricalCarScraper,
    excel_path: Path
):
    """Processes all active car models (ICE or EV) across companies, saving to vehicle-specific Excel."""
    is_ev = (vehicle_type.upper() == "EV")

    # Detect already scraped generations in this specific Excel file and SQLite DB
    already_scraped_excel = get_already_scraped_excel_models(excel_path)
    already_scraped_db = get_already_scraped_db_models(DB_FILE)
    if already_scraped_excel or already_scraped_db:
        total_found = len(set(already_scraped_excel) | set(already_scraped_db))
        print(f"  [Resume Support] Found {total_found} generation(s) already saved in DB/Excel. Skipping them to save time...")

    for company, cars in mapping.items():
        if not cars:
            continue

        print(f"\n=======================================================")
        print(f"  COMPANY: {company.upper()} ({vehicle_type}) -> {excel_path.name}")
        print(f"=======================================================")

        for car_name in sorted(cars):
            try:
                print(f"\n>>> Resolving historical generations for: {car_name} ({vehicle_type})...")
                generations = resolve_generations_for_car(company, car_name, live_slugs, backup_registry, is_ev=is_ev)

                if not generations:
                    print(f"    [Notice] No historical generations found on CarDekho for '{car_name}'.")
                    continue

                print(f"    Found {len(generations)} historical generation(s) for {car_name}:")
                for g in generations:
                    print(f"      * {car_name} ({g['year_range']}) -> {g['variants_page_url']}")

                # Process each generation
                for gen_idx, g in enumerate(generations, 1):
                    try:
                        year_range = g["year_range"]
                        v_page_url = g["variants_page_url"]
                        model_display = f"{car_name} ({year_range})" if year_range else car_name

                        # Check if this generation is already saved in Excel or DB to resume seamlessly
                        comp_key = company.upper().strip()
                        m_key = model_display.lower().strip()
                        m_full_key = f"{company} {model_display}".lower().strip()

                        is_in_excel = bool(already_scraped_excel and (comp_key, m_key) in already_scraped_excel)
                        is_in_db = bool(already_scraped_db and ((comp_key, m_key) in already_scraped_db or (comp_key, m_full_key) in already_scraped_db))

                        if not FORCE_SCRAPE_ALL and (is_in_excel or is_in_db):
                            source = "Excel" if is_in_excel else "Database"
                            print(f"  --- [{gen_idx}/{len(generations)}] Generation '{model_display}' is already in {source}. Skipping...")
                            continue

                        print(f"\n  --- [{gen_idx}/{len(generations)}] Scraping Generation: {car_name} ({year_range}) ---")

                        variants = scraper.extract_variant_links(v_page_url)
                        if not variants:
                            print(f"      [Skip] No variants loaded from {v_page_url}")
                            continue

                        model_excel_data: Dict[str, Dict[str, Any]] = {}

                        for v_idx, v_item in enumerate(variants, 1):
                            try:
                                v_url = v_item["url"]
                                v_placeholder = v_item["name"]
                                print(f"      [{v_idx}/{len(variants)}] {v_placeholder}")

                                v_data = scraper.extract_variant_features(v_url, v_placeholder)
                                v_clean_name = v_data["name"]
                                p_lakhs = v_data["price_lakhs"]
                                v_tag = v_data["tag"]
                                v_features = v_data["features"]

                                # 1. Save to SQLite 4NF (Unified in historical_cars.db)
                                save_to_sqlite(
                                    company=company,
                                    model_name=car_name,
                                    year_range=year_range,
                                    variant_name=v_clean_name,
                                    price_lakhs=p_lakhs,
                                    tag=v_tag,
                                    variant_url=v_url,
                                    features=v_features,
                                    vehicle_type=vehicle_type
                                )

                                # 2. Add to Excel batch
                                model_excel_data[v_clean_name] = {
                                    "price_lakhs": p_lakhs,
                                    "tag": v_tag,
                                    "features": v_features
                                }

                                time.sleep(1)
                            except Exception as e_var:
                                print(f"      [Variant Warning] Could not process variant {v_item.get('name', '')}: {e_var}")
                                continue

                        # Save this generation block into the vehicle-specific Excel file
                        if model_excel_data:
                            try:
                                save_model_to_excel(
                                    company=company,
                                    model_name=car_name,
                                    year_range=year_range,
                                    model_data=model_excel_data,
                                    excel_path=excel_path
                                )
                            except Exception as e_xls:
                                print(f"    [Excel Save Failure] Error saving {model_display}: {e_xls}")

                        # Record verified scrape timestamp once variants are saved
                        g["last_scraped"] = time.strftime("%Y-%m-%d %H:%M:%S")
                        save_backup_registry(backup_registry)
                    except Exception as e_gen:
                        print(f"    [Generation Warning] Failed generation {g.get('variants_page_url', '')}: {e_gen}")
                        continue
            except Exception as e_car:
                print(f"  [Car Warning] Failed processing {car_name}: {e_car}")
                continue


def run_historical_scraper(clean_db: bool = False):
    """
    Executes the historical scraper for all active cars in COMPANY_MODELS (ICE) and EV_MODELS (EV).
    - Database: Single SQLite 4NF database (historical_cars.db)
    - Excel: Separate files for ICE and EV (Historical_Variant_Features_ICE.xlsx & Historical_Variant_Features_EV.xlsx)
    """
    print("=" * 70)
    print("  HISTORICAL CAR FEATURE SCRAPER (ALL ACTIVE MODELS)")
    print(f"  - Database:  {DB_FILE.name} (Single Unified Database)")
    print(f"  - ICE Excel: {EXCEL_FILE_ICE.name}")
    print(f"  - EV Excel:  {EXCEL_FILE_EV.name}")
    print("=" * 70)

    # Initialize SQLite database (single unified DB for both ICE and EV)
    init_historical_db(clean_if_exists=clean_db)

    # Discover historical generations from live sitemaps
    live_slugs = fetch_live_sitemap_slugs()
    backup_registry = load_backup_registry()

    scraper = HistoricalCarScraper(headless=True)
    scraper.start()

    try:
        # 1. Process ICE models -> saved into Historical_Variant_Features_ICE.xlsx
        print("\n" + "#" * 60)
        print("  STEP 1: Processing ICE Models (COMPANY_MODELS)")
        print(f"  Target Excel: {EXCEL_FILE_ICE.name}")
        print("#" * 60)
        process_mapping(
            mapping=COMPANY_MODELS,
            vehicle_type="ICE",
            live_slugs=live_slugs,
            backup_registry=backup_registry,
            scraper=scraper,
            excel_path=EXCEL_FILE_ICE
        )

        # 2. Process EV models -> saved into Historical_Variant_Features_EV.xlsx
        print("\n" + "#" * 60)
        print("  STEP 2: Processing EV Models (EV_MODELS)")
        print(f"  Target Excel: {EXCEL_FILE_EV.name}")
        print("#" * 60)
        process_mapping(
            mapping=EV_MODELS,
            vehicle_type="EV",
            live_slugs=live_slugs,
            backup_registry=backup_registry,
            scraper=scraper,
            excel_path=EXCEL_FILE_EV
        )

    finally:
        scraper.close()
        print("\n" + "=" * 70)
        print("  HISTORICAL SCRAPING EXECUTION COMPLETED")
        print(f"  - Database:   {DB_FILE.resolve()} (Single Unified DB)")
        print(f"  - ICE Excel:  {EXCEL_FILE_ICE.resolve()}")
        print(f"  - EV Excel:   {EXCEL_FILE_EV.resolve()}")
        print("=" * 70)


def main():
    run_historical_scraper()


if __name__ == "__main__":
    main()
