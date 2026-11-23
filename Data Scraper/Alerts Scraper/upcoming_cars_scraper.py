"""
UPCOMING CARS & MARKET ALERTS SCRAPER
======================================
Part of the Competitive Gaps & Alerts Intelligence Pipeline.
Extracts upcoming vehicle intelligence, forecast pricing, and launch timelines
from CarDekho, normalizes against 4NF database entities, detects market shifts,
generates actionable competitor alerts, and exports to both SQLite (.db) and Excel (.xlsx).

Target Data Sources & Outputs:
  - Database (Master): backend/brand_intelligence_module/car_scrapping_export.db
  - Database (Local):  Data Scraper/Alerts Scraper/upcoming_cars_alerts.db
  - Excel Export:      Data Scraper/Alerts Scraper/Upcoming_Cars_Alerts.xlsx
"""

import os
import re
import sys
import json
import sqlite3
import urllib.request
import urllib.error
from datetime import datetime, date
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any

# Ensure stdout handles UTF-8 on Windows
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

try:
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter
except ImportError:
    openpyxl = None

# Ensure sibling utilities can be imported
SCRIPT_DIR = Path(__file__).resolve().parent
PARENT_DIR = SCRIPT_DIR.parent
if str(PARENT_DIR) not in sys.path:
    sys.path.insert(0, str(PARENT_DIR))

try:
    from segment_normalizer import normalize_segment, get_or_create_segment_id
except ImportError:
    normalize_segment = None
    get_or_create_segment_id = None

# -------------------------------------------------------------
# FILE PATHS & CONFIGURATION
# -------------------------------------------------------------

BASE_URL = "https://www.cardekho.com"
UPCOMING_URL = "https://www.cardekho.com/upcomingcars"

# Master Database in Backend
MASTER_DB_PATH = PARENT_DIR.parent / "backend" / "brand_intelligence_module" / "car_scrapping_export.db"
# Local Database copy in the Alerts Scraper folder
LOCAL_DB_PATH = SCRIPT_DIR / "upcoming_cars_alerts.db"
# Excel output in the Alerts Scraper folder
EXCEL_OUTPUT_PATH = SCRIPT_DIR / "Upcoming_Cars_Alerts.xlsx"
# Persistent URL Registry JSON (like model_urls_registry.json in the main scraper)
REGISTRY_PATH = SCRIPT_DIR / "upcoming_urls_registry.json"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)

DEFAULT_UPCOMING_REGISTRY = {
    "main_upcoming_directory": {
        "url": "https://www.cardekho.com/upcomingcars",
        "source": "sitemap",
        "status": "verified",
        "sitemap_url": "https://www.cardekho.com/upcoming-model-variant-sitemap.xml",
        "last_checked": "",
        "total_models_detected": 0
    }
}


def load_url_registry() -> Dict[str, Any]:
    """Loads persistent upcoming URL registry JSON. Seeds with defaults if missing."""
    reg = dict(DEFAULT_UPCOMING_REGISTRY)
    if REGISTRY_PATH.exists():
        try:
            with open(REGISTRY_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    reg.update(data)
        except Exception as e:
            print(f"    [Registry Warning] Failed reading {REGISTRY_PATH.name}: {e}")
    return reg


def save_url_registry(registry: Dict[str, Any]):
    """Persists updated registry to JSON with last_checked timestamps."""
    try:
        with open(REGISTRY_PATH, "w", encoding="utf-8") as f:
            json.dump(registry, f, indent=4)
    except Exception as e:
        print(f"    [Registry Warning] Failed writing {REGISTRY_PATH.name}: {e}")

# -------------------------------------------------------------
# TATA COMPETITOR RIVAL & SEGMENT INFERENCE MAPPING
# -------------------------------------------------------------

RIVAL_KEYWORDS = [
    # (Keywords in car name/brand, Tata ICE Rival, Tata EV Rival, Segment)
    (["exter", "fronx", "kiger", "magnite", "taisor", "bayon", "c3", "punch", "inster"], "Punch", "Punch.ev", "Sub compact SUV"),
    (["brezza", "venue", "sonet", "3xo", "xuv300", "nexon", "kylaq"], "Nexon", "Nexon.ev", "Compact SUV"),
    (["creta", "seltos", "grand vitara", "hyryder", "elevate", "kushaq", "taigun", "astor", "victoris", "curvv", "basalt"], "Curvv", "Curvv.ev", "Mid SUV"),
    (["duster", "sierra", "terrano"], "Sierra", "Sierra.ev", "Mid SUV"),
    (["baleno", "i20", "glanza", "altroz", "swift", "celerio", "wagon r", "nios", "tiago", "ignis"], "Altroz", "Tiago.ev", "Mid Hatch"),
    (["harrier", "compass", "tucson", "xev", "be 6", "atto 3", "thar", "jetour", "rubicon"], "Harrier", "Harrier.ev", "High SUV"),
    (["safari", "alcazar", "hector", "xuv700", "xuv 7xo", "scorpio", "innova", "carens", "carnival", "glc", "denza"], "Safari", "Safari.ev", "High SUV"),
    (["dzire", "aura", "amaze", "tigor", "aeris", "slavia", "virtus", "city", "verna", "ciaz", "superb", "camry"], "Tigor", "Tigor.ev", "Entry Sedan")
]

# -------------------------------------------------------------
# DATABASE SCHEMA SETUP (4NF COMPLIANT)
# -------------------------------------------------------------

UPCOMING_CARS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS upcoming_cars (
    upcoming_id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    segment_id INTEGER,
    vehicle_type_id INTEGER NOT NULL,
    model_name TEXT NOT NULL,
    badge TEXT,                        -- 'Facelift', 'New Gen', 'Electric', etc.
    expected_price_min REAL,           -- Numeric in Lakhs
    expected_price_max REAL,           -- Numeric in Lakhs
    expected_price_raw TEXT,           -- e.g. "Rs 10.50 - 18.50 Lakh Estimated"
    expected_launch_raw TEXT,          -- e.g. "Oct 06, 2026"
    expected_launch_date TEXT,         -- ISO format "YYYY-MM-DD" or "YYYY-MM"
    source_url TEXT,
    image_url TEXT,
    status TEXT DEFAULT 'UPCOMING',    -- 'UPCOMING', 'LAUNCHED', 'DELAYED', 'CANCELLED'
    tata_rival TEXT,                   -- Target Tata Rival model (e.g. 'Punch', 'Nexon', etc.)
    first_detected_at TEXT NOT NULL,   -- Timestamp when first scraped
    last_updated_at TEXT NOT NULL,     -- Timestamp when last confirmed
    UNIQUE(company_id, model_name, vehicle_type_id),
    FOREIGN KEY (company_id) REFERENCES companies(company_id),
    FOREIGN KEY (segment_id) REFERENCES segments(segment_id),
    FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(vehicle_type_id)
);
"""

UPCOMING_CAR_ALERTS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS upcoming_car_alerts (
    alert_id INTEGER PRIMARY KEY AUTOINCREMENT,
    upcoming_id INTEGER NOT NULL,
    alert_type TEXT NOT NULL,          -- 'NEW_MODEL', 'LAUNCH_DATE_CHANGED', 'PRICE_REVISED', 'OFFICIALLY_LAUNCHED'
    title TEXT NOT NULL,               -- e.g. "New Competitor Announced: Skoda Slavia Facelift"
    description TEXT NOT NULL,         -- Detailed diff of what changed
    old_value TEXT,                    -- e.g. Old price or Old date
    new_value TEXT,                    -- e.g. New price or New date
    severity TEXT DEFAULT 'MEDIUM',    -- 'HIGH' (imminent launch <30d), 'MEDIUM', 'INFO'
    created_at TEXT NOT NULL,          -- Timestamp
    is_read INTEGER DEFAULT 0,         -- 0 = unread, 1 = read
    FOREIGN KEY (upcoming_id) REFERENCES upcoming_cars(upcoming_id) ON DELETE CASCADE
);
"""

INDEXES_SQL = [
    "CREATE INDEX IF NOT EXISTS idx_upcoming_company ON upcoming_cars(company_id);",
    "CREATE INDEX IF NOT EXISTS idx_upcoming_vtype ON upcoming_cars(vehicle_type_id);",
    "CREATE INDEX IF NOT EXISTS idx_upcoming_segment ON upcoming_cars(segment_id);",
    "CREATE INDEX IF NOT EXISTS idx_alerts_upcoming ON upcoming_car_alerts(upcoming_id);",
    "CREATE INDEX IF NOT EXISTS idx_alerts_type ON upcoming_car_alerts(alert_type);",
    "CREATE INDEX IF NOT EXISTS idx_alerts_created ON upcoming_car_alerts(created_at);"
]


def init_database(db_path: Path):
    """Initializes tables and indexes in the target SQLite database."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = ON;")
    cursor = conn.cursor()

    # Ensure parent reference tables exist if creating a standalone DB
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS companies (
        company_id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_name TEXT UNIQUE NOT NULL
    );
    """)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS segments (
        segment_id INTEGER PRIMARY KEY AUTOINCREMENT,
        segment_name TEXT UNIQUE NOT NULL
    );
    """)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS vehicle_types (
        vehicle_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
        type_name TEXT UNIQUE NOT NULL
    );
    """)

    # Seed core vehicle types & segments if empty
    cursor.execute("SELECT COUNT(*) FROM vehicle_types")
    if cursor.fetchone()[0] == 0:
        cursor.executemany("INSERT OR IGNORE INTO vehicle_types (type_name) VALUES (?)", [("ICE",), ("EV",)])

    cursor.execute("SELECT COUNT(*) FROM segments")
    if cursor.fetchone()[0] == 0:
        cursor.executemany("INSERT OR IGNORE INTO segments (segment_name) VALUES (?)", [
            ("Sub compact SUV",),
            ("Compact SUV",),
            ("Mid SUV",),
            ("High SUV",),
            ("Mid Hatch",),
            ("Entry Sedan",)
        ])

    # Create Upcoming Cars and Alerts tables
    cursor.execute(UPCOMING_CARS_TABLE_SQL)
    cursor.execute(UPCOMING_CAR_ALERTS_TABLE_SQL)

    for idx_sql in INDEXES_SQL:
        cursor.execute(idx_sql)

    conn.commit()
    conn.close()


# -------------------------------------------------------------
# PARSING & NORMALIZATION HELPERS
# -------------------------------------------------------------

def parse_price_str(price_str: Optional[str]) -> Optional[float]:
    """Converts price strings like '20 Lakh' or '1.10 Cr' into float Lakh values."""
    if not price_str or not isinstance(price_str, str):
        return None
    p = price_str.lower().strip()
    is_cr = "cr" in p
    nums = re.findall(r"(\d+\.?\d*)", p)
    if not nums:
        return None
    try:
        val = float(nums[0])
        if is_cr:
            val = val * 100.0  # 1 Crore = 100 Lakhs
        return round(val, 2)
    except (ValueError, TypeError):
        return None


def parse_price_range(min_str: Optional[str], max_str: Optional[str], range_str: Optional[str]) -> Tuple[Optional[float], Optional[float], str]:
    """Extracts numeric min and max Lakh prices and generates a clean raw string."""
    p_min = parse_price_str(min_str)
    p_max = parse_price_str(max_str)

    if p_min is None and range_str:
        nums = re.findall(r"(\d+\.?\d*)", str(range_str))
        is_cr = "cr" in str(range_str).lower()
        if len(nums) >= 2:
            p_min = float(nums[0]) * (100.0 if is_cr else 1.0)
            p_max = float(nums[1]) * (100.0 if is_cr else 1.0)
        elif len(nums) == 1:
            p_min = float(nums[0]) * (100.0 if is_cr else 1.0)
            p_max = p_min

    if p_max is None:
        p_max = p_min
    if p_min is None:
        p_min = p_max

    if p_min is not None and p_max is not None:
        if p_min == p_max:
            raw = f"Rs {p_min:.2f} Lakh Estimated" if p_min < 100 else f"Rs {p_min/100:.2f} Cr Estimated"
        else:
            raw = f"Rs {p_min:.2f} - {p_max:.2f} Lakh Estimated"
    else:
        raw = str(range_str or "Price Not Disclosed")

    return (round(p_min, 2) if p_min else None), (round(p_max, 2) if p_max else None), raw


def parse_launch_date(launched_at: Optional[str], start_date: Optional[str]) -> Tuple[Optional[str], str]:
    """Parses date string to ISO YYYY-MM-DD or YYYY-MM format and retains raw text."""
    raw_str = launched_at or start_date or "To Be Announced"
    for s in [launched_at, start_date]:
        if not s:
            continue
        clean = re.sub(r",?\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?", "", str(s)).strip()
        for fmt in ("%b %d, %Y", "%B %d, %Y", "%d %b %Y", "%b %Y", "%B %Y", "%Y"):
            try:
                dt = datetime.strptime(clean, fmt)
                if fmt in ("%b %Y", "%B %Y"):
                    return dt.strftime("%Y-%m"), str(launched_at or start_date)
                elif fmt == "%Y":
                    return dt.strftime("%Y"), str(launched_at or start_date)
                return dt.strftime("%Y-%m-%d"), str(launched_at or start_date)
            except ValueError:
                pass
    return None, str(raw_str)


def extract_badge(name: str, brand: str, item: Dict[str, Any]) -> str:
    """Extracts badges like 'Facelift', 'New Gen', 'Electric'."""
    text = f"{brand} {name}".lower()
    if "facelift" in text:
        return "Facelift"
    if "electric" in text or " ev" in text or text.endswith("ev"):
        return "Electric"
    if "new gen" in text or "2026" in text or "2027" in text or "next gen" in text:
        return "New Generation"
    if item.get("isVariant"):
        return "New Variant"
    return "New Car"


def infer_rival_and_segment(model_name: str, brand_name: str, price_min: Optional[float], price_max: Optional[float], v_type: str) -> Tuple[str, str]:
    """Maps upcoming car to the target Tata rival and canonical segment."""
    full_str = f"{brand_name} {model_name}".lower()

    for keywords, ice_rival, ev_rival, segment in RIVAL_KEYWORDS:
        if any(kw in full_str for kw in keywords):
            rival = ev_rival if v_type == "EV" else ice_rival
            return rival, segment

    avg_price = (price_min + price_max) / 2.0 if (price_min and price_max) else (price_min or price_max or 15.0)

    if "sedan" in full_str:
        return ("Tigor.ev" if v_type == "EV" else "Tigor"), "Entry Sedan"
    if "hatch" in full_str:
        return ("Tiago.ev" if v_type == "EV" else "Tiago"), "Mid Hatch"

    if avg_price <= 10.0:
        return ("Punch.ev" if v_type == "EV" else "Punch"), "Sub compact SUV"
    elif avg_price <= 15.5:
        return ("Nexon.ev" if v_type == "EV" else "Nexon"), "Compact SUV"
    elif avg_price <= 24.0:
        return ("Curvv.ev" if v_type == "EV" else "Curvv"), "Mid SUV"
    else:
        return ("Harrier.ev" if v_type == "EV" else "Harrier"), "High SUV"


def normalize_company_name(brand_name: str) -> str:
    """Normalizes brand names to match the companies table (e.g., 'Hyundai' -> 'HYUNDAI')."""
    b = (brand_name or "").strip()
    b_upper = b.upper()
    synonyms = {
        "MARUTI": "MARUTI SUZUKI",
        "MARUTI SUZUKI": "MARUTI SUZUKI",
        "MG": "MG MOTOR",
        "MG MOTOR": "MG MOTOR",
        "MERCEDES": "MERCEDES-BENZ",
        "MERCEDES BENZ": "MERCEDES-BENZ",
        "MERCEDES-BENZ": "MERCEDES-BENZ",
        "VW": "VOLKSWAGEN",
        "VOLKSWAGEN": "VOLKSWAGEN"
    }
    return synonyms.get(b_upper, b_upper)


# -------------------------------------------------------------
# SCRAPING ENGINE
# -------------------------------------------------------------

class UpcomingCarsScraper:
    """Scrapes CarDekho /upcomingcars and handles normalization and persistence."""

    def __init__(self, db_paths: Optional[List[Path]] = None, excel_path: Optional[Path] = None):
        self.db_paths = db_paths or [MASTER_DB_PATH, LOCAL_DB_PATH]
        self.excel_path = excel_path or EXCEL_OUTPUT_PATH
        self.scraped_cars: List[Dict[str, Any]] = []
        self.generated_alerts: List[Dict[str, Any]] = []

    def resolve_upcoming_url(self) -> str:
        """
        SITEMAP-FIRST DYNAMIC URL RESOLUTION:
        1. Always checks robots.txt -> master sitemap.xml -> discovers active upcoming sitemaps.
        2. Inspects live CarDekho navigation for the active main upcoming directory URL.
        3. Updates and persists upcoming_urls_registry.json with 'source': 'sitemap' and 'last_checked' datetime.
        4. Returns the verified active URL from the registry for scraping.
        """
        registry = load_url_registry()
        main_entry = registry.get("main_upcoming_directory", {})
        cached_url = main_entry.get("url", UPCOMING_URL)
        now_ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        print(">>> [Sitemap First] Resolving upcoming URLs from robots.txt and master sitemap...")
        headers = {"User-Agent": USER_AGENT}

        discovered_sitemap = None
        discovered_main_url = None

        # Step 1: Query robots.txt for active master sitemap
        try:
            req = urllib.request.Request(f"{BASE_URL}/robots.txt", headers=headers)
            with urllib.request.urlopen(req, timeout=10) as resp:
                robots_txt = resp.read().decode("utf-8", errors="ignore")
                sitemaps = re.findall(r"Sitemap:\s*(.*)", robots_txt, re.IGNORECASE)
                if sitemaps:
                    master_sitemap = sitemaps[0].strip()
                    # Query master sitemap for upcoming sitemaps
                    req2 = urllib.request.Request(master_sitemap, headers=headers)
                    with urllib.request.urlopen(req2, timeout=10) as resp2:
                        master_xml = resp2.read().decode("utf-8", errors="ignore")
                        upcoming_sitemaps = re.findall(r"<loc>([^<]*upcoming[^<]*)</loc>", master_xml, re.IGNORECASE)
                        if upcoming_sitemaps:
                            discovered_sitemap = upcoming_sitemaps[0].strip()
                            print(f"    [Sitemap Discovery] Active upcoming sitemap: {discovered_sitemap}")
        except Exception as e:
            print(f"    [Sitemap Warning] Error checking sitemaps: {e}")

        # Step 2: Query homepage navigation to verify active upcoming directory URL
        try:
            req3 = urllib.request.Request(BASE_URL, headers=headers)
            with urllib.request.urlopen(req3, timeout=10) as resp3:
                hp_html = resp3.read().decode("utf-8", errors="ignore")
                nav_links = re.findall(r'href="([^"]*upcoming[^"]*)"', hp_html, re.IGNORECASE)
                if nav_links:
                    cand = nav_links[0].strip()
                    discovered_main_url = cand if cand.startswith("http") else f"{BASE_URL}{cand}"
                    print(f"    [Navigation Discovery] Active upcoming portal: {discovered_main_url}")
        except Exception as e:
            print(f"    [Navigation Warning] Error checking navigation: {e}")

        # Step 3: Update registry JSON and update last_checked timestamp
        active_url = discovered_main_url or cached_url or UPCOMING_URL
        main_entry["url"] = active_url
        main_entry["source"] = "sitemap" if discovered_sitemap else "registry"
        main_entry["sitemap_url"] = discovered_sitemap or main_entry.get("sitemap_url")
        main_entry["status"] = "verified"
        main_entry["last_checked"] = now_ts
        registry["main_upcoming_directory"] = main_entry
        save_url_registry(registry)

        print(f"    [Registry Synced] {REGISTRY_PATH.name} (Active: {active_url}, Last Checked: {now_ts})")
        return active_url

    def extract_from_html(self, html: str) -> Tuple[List[Dict[str, Any]], int]:
        """
        Multi-tier extraction engine:
          Tier 1: window.__INITIAL_STATE__ JSON
          Tier 2: window.__CD_DATA__ JSON
          Tier 3: DOM HTML Regex Fallback
        """
        # Tier 1: __INITIAL_STATE__
        marker = "window.__INITIAL_STATE__ = "
        idx = html.find(marker)
        if idx != -1:
            try:
                start = idx + len(marker)
                decoder = json.JSONDecoder()
                data, _ = decoder.raw_decode(html[start:])
                items = data.get("items", [])
                page_count = data.get("pages", {}).get("pageCount", 1)
                if items:
                    return items, page_count
            except Exception as e:
                print(f"    [Fallback Parser] __INITIAL_STATE__ parse error: {e}")

        # Tier 2: __CD_DATA__
        cd_marker = "window.__CD_DATA__ = "
        cd_idx = html.find(cd_marker)
        if cd_idx != -1:
            try:
                start = cd_idx + len(cd_marker)
                decoder = json.JSONDecoder()
                data, _ = decoder.raw_decode(html[start:])
                if isinstance(data, dict) and "mmv" in data:
                    fallback_items = []
                    for oem_obj in data.get("mmv", []):
                        oem = oem_obj.get("oemDisplayName") or oem_obj.get("oem")
                        for cm in oem_obj.get("CM", []):
                            fallback_items.append({
                                "brandName": oem,
                                "name": cm.get("M"),
                                "modelName": f"{oem} {cm.get('M')}",
                                "minPrice": "Price Not Disclosed",
                                "maxPrice": "Price Not Disclosed",
                                "launchedAt": "Expected Launch",
                                "fuelType": "Petrol"
                            })
                    if fallback_items:
                        return fallback_items, 1
            except Exception as e:
                print(f"    [Fallback Parser] __CD_DATA__ parse error: {e}")

        # Tier 3: DOM HTML Regex Fallback (Direct card tags)
        print("    [Fallback Parser] Attempting DOM HTML card pattern extraction...")
        card_matches = re.findall(r'<a[^>]*href="(/[^"]+)"[^>]*title="([^"]+)"', html)
        dom_items = []
        for href, title in card_matches:
            if any(term in href.lower() for term in ["upcoming", "newcars", "carmodels", "/tata/", "/hyundai/", "/maruti/"]):
                dom_items.append({
                    "brandName": title.split()[0] if title.split() else "Unknown",
                    "name": " ".join(title.split()[1:]) if len(title.split()) > 1 else title,
                    "modelName": title,
                    "modelUrl": href,
                    "minPrice": "Price Not Disclosed",
                    "maxPrice": "Price Not Disclosed",
                    "launchedAt": "Expected Launch",
                    "fuelType": "Petrol"
                })
        return dom_items, 1

    def fetch_page_items(self, page_num: int = 1, base_url: str = UPCOMING_URL) -> Tuple[List[Dict[str, Any]], int]:
        """Fetches items and total pageCount using active base URL with multi-tier parsing."""
        url = f"{base_url}/{page_num}" if page_num > 1 else base_url
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9"
        }
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                html = resp.read().decode("utf-8", errors="ignore")
        except Exception as e:
            print(f"    [Scraper Error] Failed to fetch {url}: {e}")
            return [], 1

        return self.extract_from_html(html)

    def scrape_all_upcoming(self) -> List[Dict[str, Any]]:
        """Scrapes all upcoming cars across all available pages with dynamic URL resolution."""
        active_url = self.resolve_upcoming_url()
        print(f"\n>>> [Upcoming Scraper] Fetching upcoming cars from {active_url}...")
        all_raw_items = []

        # Fetch page 1
        items_p1, page_count = self.fetch_page_items(1, base_url=active_url)
        all_raw_items.extend(items_p1)
        print(f"    Page 1: Extracted {len(items_p1)} models (Total Pages: {page_count})")

        # Fetch remaining pages if any
        for p in range(2, page_count + 1):
            items_pn, _ = self.fetch_page_items(p, base_url=active_url)
            all_raw_items.extend(items_pn)
            print(f"    Page {p}: Extracted {len(items_pn)} models")

        print(f"    Total Raw Models Harvested: {len(all_raw_items)}")

        # Process and normalize each entity
        processed = []
        for it in all_raw_items:
            brand_raw = it.get("brandName") or ""
            model_raw = it.get("name") or it.get("modelName") or ""
            if not brand_raw or not model_raw:
                continue

            company_norm = normalize_company_name(brand_raw)
            model_clean = model_raw.strip()

            fuel = (it.get("fuelType") or "").lower()
            v_type = "EV" if fuel == "electric" or " ev" in model_clean.lower() or "electric" in model_clean.lower() else "ICE"

            p_min, p_max, p_raw = parse_price_range(it.get("minPrice"), it.get("maxPrice"), it.get("priceRange"))
            l_iso, l_raw = parse_launch_date(it.get("launchedAt"), it.get("startDate"))
            badge = extract_badge(model_clean, company_norm, it)
            tata_rival, segment_name = infer_rival_and_segment(model_clean, company_norm, p_min, p_max, v_type)

            model_url = it.get("modelUrl") or ""
            if model_url and not model_url.startswith("http"):
                model_url = f"{BASE_URL}{model_url}"

            img_url = it.get("webpImage") or it.get("image") or ""

            processed.append({
                "company_name": company_norm,
                "model_name": model_clean,
                "badge": badge,
                "vehicle_type": v_type,
                "segment_name": segment_name,
                "tata_rival": tata_rival,
                "expected_price_min": p_min,
                "expected_price_max": p_max,
                "expected_price_raw": p_raw,
                "expected_launch_raw": l_raw,
                "expected_launch_date": l_iso,
                "source_url": model_url,
                "image_url": img_url,
                "status": "UPCOMING"
            })

        self.scraped_cars = processed
        print(f"    [SUCCESS] [Upcoming Scraper] Parsed & normalized {len(self.scraped_cars)} upcoming car entities.")

        # Update persistent registry JSON with main directory info and timestamps
        try:
            registry = load_url_registry()
            now_ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            registry["main_upcoming_directory"]["total_models_detected"] = len(processed)
            registry["main_upcoming_directory"]["last_checked"] = now_ts
            save_url_registry(registry)
            print(f"    [Registry] Synced {REGISTRY_PATH.name} (last_checked: {now_ts}, total_models: {len(processed)})")
        except Exception as e:
            print(f"    [Registry Warning] Failed updating registry: {e}")

        return self.scraped_cars

    # ---------------------------------------------------------
    # DATABASE PERSISTENCE & ALERT DIFFING
    # ---------------------------------------------------------

    def save_and_diff_database(self, db_path: Path):
        """
        Saves scraped cars to the target database and generates alerts
        for new models, price changes, or timeline shifts.
        """
        print(f"\n>>> [Database Sync] Syncing with {db_path.name} ({db_path})...")
        init_database(db_path)

        conn = sqlite3.connect(str(db_path))
        conn.execute("PRAGMA foreign_keys = ON;")
        cursor = conn.cursor()

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        today = date.today()

        new_models_count = 0
        timeline_shifts_count = 0
        price_revisions_count = 0
        unchanged_count = 0

        for car in self.scraped_cars:
            company = car["company_name"]
            model = car["model_name"]
            v_type = car["vehicle_type"]

            # 1. Company ID
            cursor.execute("INSERT OR IGNORE INTO companies (company_name) VALUES (?)", (company,))
            cursor.execute("SELECT company_id FROM companies WHERE company_name = ?", (company,))
            company_id = cursor.fetchone()[0]

            # 2. Segment ID
            segment_name = car["segment_name"]
            cursor.execute("INSERT OR IGNORE INTO segments (segment_name) VALUES (?)", (segment_name,))
            cursor.execute("SELECT segment_id FROM segments WHERE segment_name = ?", (segment_name,))
            seg_row = cursor.fetchone()
            segment_id = seg_row[0] if seg_row else 1

            # 3. Vehicle Type ID
            cursor.execute("SELECT vehicle_type_id FROM vehicle_types WHERE type_name = ?", (v_type,))
            vt_row = cursor.fetchone()
            vt_id = vt_row[0] if vt_row else (2 if v_type == "EV" else 1)

            # 4. Check existing record
            cursor.execute("""
                SELECT upcoming_id, expected_price_min, expected_price_max,
                       expected_price_raw, expected_launch_raw, expected_launch_date, status
                FROM upcoming_cars
                WHERE company_id = ? AND model_name = ? AND vehicle_type_id = ?
            """, (company_id, model, vt_id))
            existing = cursor.fetchone()

            if not existing:
                # ── CASE 1: NEW MODEL DETECTED ──
                cursor.execute("""
                    INSERT INTO upcoming_cars (
                        company_id, segment_id, vehicle_type_id, model_name, badge,
                        expected_price_min, expected_price_max, expected_price_raw,
                        expected_launch_raw, expected_launch_date, source_url, image_url,
                        status, tata_rival, first_detected_at, last_updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    company_id, segment_id, vt_id, model, car["badge"],
                    car["expected_price_min"], car["expected_price_max"], car["expected_price_raw"],
                    car["expected_launch_raw"], car["expected_launch_date"], car["source_url"], car["image_url"],
                    "UPCOMING", car["tata_rival"], now_str, now_str
                ))
                new_id = cursor.lastrowid
                new_models_count += 1

                # Calculate severity: HIGH if launch within 30 days
                severity = "MEDIUM"
                if car["expected_launch_date"]:
                    try:
                        target_dt = datetime.strptime(car["expected_launch_date"][:10], "%Y-%m-%d").date()
                        days_diff = (target_dt - today).days
                        if 0 <= days_diff <= 30:
                            severity = "HIGH"
                    except ValueError:
                        pass

                alert_title = f"New Competitor Pipeline: {company} {model}"
                alert_desc = (
                    f"New upcoming {v_type} entrant detected in {segment_name} "
                    f"({car['expected_price_raw']}, Launch: {car['expected_launch_raw']}). "
                    f"Direct competitive pressure on Tata {car['tata_rival']}."
                )

                cursor.execute("""
                    INSERT INTO upcoming_car_alerts (
                        upcoming_id, alert_type, title, description,
                        old_value, new_value, severity, created_at, is_read
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    new_id, "NEW_MODEL", alert_title, alert_desc,
                    None, car["expected_launch_raw"], severity, now_str, 0
                ))

                self.generated_alerts.append({
                    "alert_id": cursor.lastrowid,
                    "upcoming_id": new_id,
                    "company_name": company,
                    "model_name": model,
                    "alert_type": "NEW_MODEL",
                    "severity": severity,
                    "title": alert_title,
                    "description": alert_desc,
                    "old_value": "None",
                    "new_value": car["expected_launch_raw"],
                    "created_at": now_str,
                    "is_read": 0
                })

            else:
                # ── CASE 2: EXISTING MODEL (DIFF CHECK) ──
                up_id, old_p_min, old_p_max, old_p_raw, old_l_raw, old_l_date, old_status = existing
                has_diff = False

                # Timeline change check
                if old_l_raw and car["expected_launch_raw"] and old_l_raw != car["expected_launch_raw"]:
                    has_diff = True
                    timeline_shifts_count += 1
                    shift_title = f"Launch Timeline Shift: {company} {model}"
                    shift_desc = f"Expected launch date changed from '{old_l_raw}' to '{car['expected_launch_raw']}'."

                    severity = "MEDIUM"
                    if car["expected_launch_date"]:
                        try:
                            target_dt = datetime.strptime(car["expected_launch_date"][:10], "%Y-%m-%d").date()
                            if 0 <= (target_dt - today).days <= 30:
                                severity = "HIGH"
                        except ValueError:
                            pass

                    cursor.execute("""
                        INSERT INTO upcoming_car_alerts (
                            upcoming_id, alert_type, title, description,
                            old_value, new_value, severity, created_at, is_read
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (
                        up_id, "LAUNCH_DATE_CHANGED", shift_title, shift_desc,
                        old_l_raw, car["expected_launch_raw"], severity, now_str, 0
                    ))

                # Price revision check (>= 5% variance)
                if old_p_min and car["expected_price_min"]:
                    pct_change = abs(car["expected_price_min"] - old_p_min) / old_p_min
                    if pct_change >= 0.05:
                        has_diff = True
                        price_revisions_count += 1
                        price_title = f"Price Band Revision: {company} {model}"
                        price_desc = f"Estimated price revised from {old_p_raw} to {car['expected_price_raw']}."

                        cursor.execute("""
                            INSERT INTO upcoming_car_alerts (
                                upcoming_id, alert_type, title, description,
                                old_value, new_value, severity, created_at, is_read
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, (
                            up_id, "PRICE_REVISED", price_title, price_desc,
                            old_p_raw, car["expected_price_raw"], "HIGH", now_str, 0
                        ))

                # Update current state
                cursor.execute("""
                    UPDATE upcoming_cars SET
                        segment_id = ?,
                        badge = ?,
                        expected_price_min = ?,
                        expected_price_max = ?,
                        expected_price_raw = ?,
                        expected_launch_raw = ?,
                        expected_launch_date = ?,
                        source_url = ?,
                        image_url = ?,
                        tata_rival = ?,
                        last_updated_at = ?
                    WHERE upcoming_id = ?
                """, (
                    segment_id, car["badge"], car["expected_price_min"], car["expected_price_max"],
                    car["expected_price_raw"], car["expected_launch_raw"], car["expected_launch_date"],
                    car["source_url"], car["image_url"], car["tata_rival"], now_str, up_id
                ))

                if not has_diff:
                    unchanged_count += 1

        conn.commit()
        conn.close()

        print(f"    [DB Stats] New Models: {new_models_count} | Timeline Shifts: {timeline_shifts_count} | Price Revisions: {price_revisions_count} | Confirmed Unchanged: {unchanged_count}")

    # ---------------------------------------------------------
    # EXCEL EXPORT (FORMATTED WITH OPENPYXL)
    # ---------------------------------------------------------

    def export_to_excel(self):
        """Exports upcoming cars and alerts into a beautifully formatted Excel workbook."""
        if not openpyxl:
            print("    [Excel Warning] openpyxl not installed. Skipping Excel export.")
            return

        print(f"\n>>> [Excel Export] Generating formatted workbook: {self.excel_path.name}...")
        self.excel_path.parent.mkdir(parents=True, exist_ok=True)

        wb = openpyxl.Workbook()
        if "Sheet" in wb.sheetnames:
            wb.remove(wb["Sheet"])

        # Design Styling Tokens
        header_fill = PatternFill(start_color="1B365D", end_color="1B365D", fill_type="solid")  # Navy Blue
        sub_header_fill = PatternFill(start_color="335C67", end_color="335C67", fill_type="solid")
        header_font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
        regular_font = Font(name="Segoe UI", size=10)
        bold_font = Font(name="Segoe UI", size=10, bold=True)
        zebra_fill = PatternFill(start_color="F7F9FC", end_color="F7F9FC", fill_type="solid")

        thin_border = Border(
            left=Side(style='thin', color='E0E0E0'),
            right=Side(style='thin', color='E0E0E0'),
            top=Side(style='thin', color='E0E0E0'),
            bottom=Side(style='thin', color='E0E0E0')
        )

        align_center = Alignment(horizontal="center", vertical="center")
        align_left = Alignment(horizontal="left", vertical="center")
        align_right = Alignment(horizontal="right", vertical="center")

        # ── SHEET 1: UPCOMING CARS ──
        ws_cars = wb.create_sheet(title="Upcoming Cars")

        headers_cars = [
            "ID", "Brand / OEM", "Model Name", "Badge", "Powertrain",
            "Segment", "Target Tata Rival", "Min Price (Lakh)", "Max Price (Lakh)",
            "Price Band (Raw)", "Expected Launch", "Launch ISO Date",
            "Status", "Source URL", "Image URL"
        ]

        ws_cars.append(headers_cars)
        for col_idx in range(1, len(headers_cars) + 1):
            cell = ws_cars.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = align_center

        for idx, car in enumerate(self.scraped_cars, start=1):
            row_vals = [
                idx,
                car["company_name"],
                car["model_name"],
                car["badge"],
                car["vehicle_type"],
                car["segment_name"],
                car["tata_rival"],
                car["expected_price_min"] if car["expected_price_min"] is not None else "N/A",
                car["expected_price_max"] if car["expected_price_max"] is not None else "N/A",
                car["expected_price_raw"],
                car["expected_launch_raw"],
                car["expected_launch_date"] or "TBD",
                car["status"],
                car["source_url"],
                car["image_url"]
            ]
            ws_cars.append(row_vals)
            row_idx = idx + 1
            is_zebra = (idx % 2 == 0)

            for col_idx, val in enumerate(row_vals, start=1):
                cell = ws_cars.cell(row=row_idx, column=col_idx)
                cell.font = regular_font
                cell.border = thin_border
                if is_zebra:
                    cell.fill = zebra_fill
                if col_idx in (1, 4, 5, 6, 7, 12, 13):
                    cell.alignment = align_center
                elif col_idx in (8, 9):
                    cell.alignment = align_right
                else:
                    cell.alignment = align_left

        # Auto-fit column widths for Sheet 1
        for col in ws_cars.columns:
            max_len = max(len(str(cell.value or "")) for cell in col)
            col_letter = get_column_letter(col[0].column)
            ws_cars.column_dimensions[col_letter].width = min(max(max_len + 3, 12), 40)

        # ── SHEET 2: MARKET ALERTS ──
        ws_alerts = wb.create_sheet(title="Market Alerts Feed")
        headers_alerts = [
            "Alert ID", "Company", "Model", "Alert Type", "Severity",
            "Title", "Description", "Old Value", "New Value", "Detected At"
        ]

        ws_alerts.append(headers_alerts)
        for col_idx in range(1, len(headers_alerts) + 1):
            cell = ws_alerts.cell(row=1, column=col_idx)
            cell.fill = sub_header_fill
            cell.font = header_font
            cell.alignment = align_center

        # Load alerts from database to ensure complete history is exported
        db_for_export = self.db_paths[0] if self.db_paths else MASTER_DB_PATH
        alerts_rows = []
        if db_for_export.exists():
            try:
                c_conn = sqlite3.connect(str(db_for_export))
                c_cur = c_conn.cursor()
                c_cur.execute("""
                    SELECT a.alert_id, c.company_name, u.model_name, a.alert_type,
                           a.severity, a.title, a.description, a.old_value, a.new_value, a.created_at
                    FROM upcoming_car_alerts a
                    JOIN upcoming_cars u ON a.upcoming_id = u.upcoming_id
                    JOIN companies c ON u.company_id = c.company_id
                    ORDER BY a.created_at DESC
                """)
                alerts_rows = c_cur.fetchall()
                c_conn.close()
            except Exception as e:
                print(f"    [Excel Error] Failed reading alerts from DB: {e}")

        for idx, a_row in enumerate(alerts_rows, start=1):
            ws_alerts.append(list(a_row))
            row_idx = idx + 1
            is_zebra = (idx % 2 == 0)

            for col_idx in range(1, len(headers_alerts) + 1):
                cell = ws_alerts.cell(row=row_idx, column=col_idx)
                cell.font = regular_font
                cell.border = thin_border
                if is_zebra:
                    cell.fill = zebra_fill
                if col_idx in (1, 4, 5, 10):
                    cell.alignment = align_center
                else:
                    cell.alignment = align_left

        for col in ws_alerts.columns:
            max_len = max(len(str(cell.value or "")) for cell in col)
            col_letter = get_column_letter(col[0].column)
            ws_alerts.column_dimensions[col_letter].width = min(max(max_len + 3, 12), 45)

        try:
            wb.save(str(self.excel_path))
            print(f"    [SUCCESS] [Excel Export] Saved {len(self.scraped_cars)} upcoming models and {len(alerts_rows)} alerts into {self.excel_path.name}!")
        except PermissionError:
            print(f"    [Excel Warning] Permission denied for '{self.excel_path.name}'. Please close the file in Excel!")

    # ---------------------------------------------------------
    # MAIN PIPELINE RUNNER
    # ---------------------------------------------------------

    def run(self):
        """Executes full scraping, dual-database synchronization, and Excel export."""
        print("=" * 65)
        print("  UPCOMING CARS & MARKET ALERTS PIPELINE EXECUTION")
        print("=" * 65)

        # 1. Scrape all upcoming cars
        self.scrape_all_upcoming()

        # 2. Sync to databases (Master and Local)
        for db in self.db_paths:
            self.save_and_diff_database(db)

        # 3. Export to Excel
        self.export_to_excel()

        print("\n" + "=" * 65)
        print("  ALL UPCOMING CAR SCRAPING & EXPORT TASKS FINISHED SUCCESSFULLY")
        print("=" * 65)


if __name__ == "__main__":
    scraper = UpcomingCarsScraper()
    scraper.run()
