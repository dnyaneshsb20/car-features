"""
CAR FEATURE SCRAPER -- PRODUCTION VERSION (AUTO URL)
------------------------------------------------------------
This version includes the sitemap caching and dynamic discovery logic.
If the hardcoded sitemap URL fails, it will attempt to read robots.txt
and find the master sitemap, then look for the car-model-variant sitemap.
It also caches the sitemap results locally for 24 hours to prevent
IP blocks and speed up execution.
"""

import re
import sys
import time
import os
import json
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

import sqlite3
import urllib.request
import urllib.error

try:
    import openpyxl
    from openpyxl.styles import Font
except ImportError:
    openpyxl = None
    Font = None

try:
    import requests
except ImportError:
    requests = None

from playwright.sync_api import sync_playwright

try:
    from segment_normalizer import normalize_segment, get_or_create_segment_id
except ImportError:
    _CURRENT_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
    if _CURRENT_SCRIPT_DIR not in sys.path:
        sys.path.insert(0, _CURRENT_SCRIPT_DIR)
    from segment_normalizer import normalize_segment, get_or_create_segment_id

BASE_URL = "https://www.cardekho.com"
DEBUG_DIR = Path("debug_captures")

# -------------------------------------------------------------
# SMART RESUME / SKIP CONFIGURATION
# -------------------------------------------------------------
# By default, already scraped variants in DB are skipped to save hours of time.
# Pass `--force` CLI flag or set to True to re-scrape all variants.
FORCE_SCRAPE_ALL = "--force" in sys.argv

# -------------------------------------------------------------
# EXCEL EXPORT MASTER SWITCH
# -------------------------------------------------------------
# Set to True  -> Scrapes and saves directly into Variant_Features_ICE.xlsx (or EV)
# ENABLE_EXCEL_EXPORT = True
ENABLE_EXCEL_EXPORT = True
EXCEL_ICE_FILE = "Variant_Features_ICE.xlsx"
EXCEL_EV_FILE = "Variant_Features_EV.xlsx"

# ---------------------------------------
# CAR NAMES TO SCRAPE
# ---------------------------------------

COMPANY_MODELS = {
    "TATA": {
        "Punch", 
        "Nexon", 
        "Sierra", 
        "Altroz", 
        "Harrier", 
        "Safari", 
        "Tiago", 
        "Tigor", 
        "Curvv", 
        "Aeris"
    },
    "HYUNDAI": {
        "Exter", "Venue", "Creta", "i20", "i20 N Line", "Alcazar", "Grand i10 Nios", "Aura", "Bayon"
    },
    "MARUTI SUZUKI": {
        "Fronx", "Brezza", "Grand Vitara", "Baleno", "Wagon R", "Celerio", "Swift", "Dzire", "Victoris"
    },
    "RENAULT": {
        "Kiger", "Duster"
    },
    "NISSAN": {
        "Magnite", "Tekton"
    },
    "TOYOTA": {
        "Urban Cruiser Taisor", "Urban Cruiser Hyryder", "Glanza"
    },
    "KIA": {
        "Sonet", "Seltos", "Syros", "Carens Clavis"
    },
    "MAHINDRA": {
        "3XO", "Scorpio-N", "XUV 7XO"
    },
    "SKODA": {
        "Kushaq", "Kylaq"
    },
    "VOLKSWAGEN": {
        "Taigun"
    },
    "JEEP": {
        "Compass", "Meridian"
    },
    "MG MOTOR": {
        "Hector Plus", "Astor", "Hector"
    },
    "HONDA": {
        "Amaze", "Elevate"
    },
    "CITROEN": {
        "Basalt", "C5 Aircross"
    }
}

# ---------------------------------------
# FULL MODELS LIST (EV)
# ---------------------------------------

EV_MODELS = {
    "TATA": {
        "Punch.ev", 
        "Nexon.ev", 
        "Curvv.ev", 
        "Tiago.ev", 
        "Harrier.ev", 
        "Tigor.ev", 
        "Sierra.ev"
    },
    "CITROEN": {
        "ë-C3"
    },
    "MAHINDRA": {
        "XUV400 EV", "XUV 3XO EV", "BE 6", "XEV 9e", "XEV 9s"
    },
    "MG MOTOR": {
        "ZS EV", "Windsor EV", "Comet EV"
    },
    "HYUNDAI": {
        "Creta Electric"
    },
    "MARUTI SUZUKI": {
        "e Vitara"
    },
    "VINFAST": {
        "VF7", "VF6"
    },
    "TOYOTA": {
        "Urban Cruiser Ebella"
    },
    "BYD": {
        "Atto 3"
    }
    "KIA": {
        "Syros EV"
    }
}

# ---------------------------------------
# MODEL TO SEGMENT MAPPING (MANAGEMENT STANDARD)
# ---------------------------------------
# Explicit mapping of each vehicle model to its canonical segment as defined
# by management. Bypasses error-prone webpage text scraping and guarantees
# consistent segment classification without duplicates.

MODEL_SEGMENT_MAPPING = {
    # 1. Sub compact SUV
    "Punch": "Sub compact SUV",
    "Punch.ev": "Sub compact SUV",
    "Exter": "Sub compact SUV",
    "Fronx": "Sub compact SUV",
    "Kiger": "Sub compact SUV",
    "Magnite": "Sub compact SUV",
    "Urban Cruiser Taisor": "Sub compact SUV",
    "ë-C3": "Sub compact SUV",
    "e-C3": "Sub compact SUV",
    "Citroën ë-C3": "Sub compact SUV",
    "Citroen e-C3": "Sub compact SUV",

    # 2. Compact SUV
    "Nexon": "Compact SUV",
    "Nexon.ev": "Compact SUV",
    "Brezza": "Compact SUV",
    "Venue": "Compact SUV",
    "Sonet": "Compact SUV",
    "3XO": "Compact SUV",
    "XUV 3XO": "Compact SUV",
    "Mahindra 3XO": "Compact SUV",
    "XUV 3XO EV": "Compact SUV",
    "XUV400 EV": "Compact SUV",
    "ZS EV": "Compact SUV",
    "Syros": "Compact SUV",
    "Kylaq": "Compact SUV",

    # 3. Mid SUV
    "Sierra": "Mid SUV",
    "Sierra.ev": "Mid SUV",
    "Curvv": "Mid SUV",
    "Curvv.ev": "Mid SUV",
    "Creta": "Mid SUV",
    "Creta Electric": "Mid SUV",
    "Seltos": "Mid SUV",
    "Kushaq": "Mid SUV",
    "Taigun": "Mid SUV",
    "Grand Vitara": "Mid SUV",
    "e Vitara": "Mid SUV",
    "Victoris": "Mid SUV",
    "Urban Cruiser Hyryder": "Mid SUV",
    "Urban Cruiser Ebella": "Mid SUV",
    "Elevate": "Mid SUV",
    "Astor": "Mid SUV",
    "Windsor EV": "Mid SUV",
    "Basalt": "Mid SUV",
    "Duster": "Mid SUV",
    "BE 6": "Mid SUV",
    "Kona Electric": "Mid SUV",
    "VF6": "Mid SUV",
    "Tekton": "Mid SUV"

    # 4. High SUV
    "Harrier": "High SUV",
    "Harrier.ev": "High SUV",
    "Safari": "High SUV",
    "XUV700": "High SUV",
    "Scorpio-N": "High SUV",
    "XUV 7XO": "High SUV",
    "XEV 9e": "High SUV",
    "Hector Plus": "High SUV",
    "Compass": "High SUV",
    "Tucson": "High SUV",
    "Alcazar": "High SUV",
    "VF7": "High SUV",
    "Atto 3": "High SUV",
    "Meridian": "High SUV",
    "C5 Aircross": "High SUV",
    "Hector": "High SUV",
    "XEV 9s": "High SUV"
    "Carens Clavis": "High SUV"

    # 5. Mid Hatch
    "Tiago": "Mid Hatch",
    "Tiago.ev": "Mid Hatch",
    "Altroz": "Mid Hatch",
    "Swift": "Mid Hatch",
    "Baleno": "Mid Hatch",
    "Wagon R": "Mid Hatch",
    "Celerio": "Mid Hatch",
    "Grand i10 Nios": "Mid Hatch",
    "i20": "Mid Hatch",
    "i20 N Line": "Mid Hatch",
    "Glanza": "Mid Hatch",
    "Comet EV": "Mid Hatch",

    # 6. Entry Sedan
    "Tigor": "Entry Sedan",
    "Tigor.ev": "Entry Sedan",
    "Aeris": "Entry Sedan",
    "Dzire": "Entry Sedan",
    "Aura": "Entry Sedan",
    "Amaze": "Entry Sedan"
}

def get_segment_for_model(model_name: str) -> str:
    """Returns the canonical segment for a given model name using predefined business mapping."""
    if not model_name:
        return "Other"
    clean_name = model_name.strip()
    if clean_name in MODEL_SEGMENT_MAPPING:
        return MODEL_SEGMENT_MAPPING[clean_name]
    
    # Case-insensitive lookup
    lower_name = clean_name.lower()
    for k, v in MODEL_SEGMENT_MAPPING.items():
        if k.lower() == lower_name:
            return v
            
    # Strip brand prefixes (e.g. 'Tata Nexon' -> 'Nexon', 'Hyundai Creta' -> 'Creta')
    stripped = re.sub(
        r'^(Tata|Maruti Suzuki|Maruti|Hyundai|Renault|Nissan|Toyota|Kia|Mahindra|Skoda|Volkswagen|Jeep|MG Motor|MG|Citroën|Citroen|VinFast|BYD|Honda)\s+',
        '',
        clean_name,
        flags=re.IGNORECASE
    ).strip()
    if stripped in MODEL_SEGMENT_MAPPING:
        return MODEL_SEGMENT_MAPPING[stripped]
    for k, v in MODEL_SEGMENT_MAPPING.items():
        if k.lower() == stripped.lower():
            return v
            
    return normalize_segment(clean_name)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

def http_get(url, headers=None, timeout=30):
    """Unified HTTP GET helper that uses requests if installed, or urllib.request fallback."""
    if requests is not None:
        try:
            return requests.get(url, headers=headers or HEADERS, timeout=timeout, allow_redirects=True)
        except Exception:
            pass
    req = urllib.request.Request(url, headers=headers or HEADERS)
    try:
        resp = urllib.request.urlopen(req, timeout=timeout)
        content = resp.read().decode('utf-8', errors='ignore')
        class FakeResponse:
            def __init__(self, text, status_code, final_url):
                self.text = text
                self.status_code = status_code
                self.url = final_url
            def raise_for_status(self):
                if self.status_code >= 400:
                    raise Exception(f"HTTP Error {self.status_code}")
        return FakeResponse(content, resp.status, resp.geturl())
    except urllib.error.HTTPError as e:
        class FakeResponse:
            def __init__(self, code, final_url):
                self.status_code = code
                self.text = ""
                self.url = final_url
            def raise_for_status(self):
                raise e
        return FakeResponse(e.code, url)
    except Exception as e:
        raise e

SITEMAP_URL = "https://www.cardekho.com/car-model-variant-sitemap.xml"

KNOWN_BRANDS = {
    "tata", "hyundai", "maruti", "suzuki", "kia", "mahindra", "toyota",
    "honda", "renault", "nissan", "skoda", "volkswagen", "jeep", "mg",
    "citroen", "vinfast", "byd", "mgmotor", "toyota",
}


# =========================================================
# SITEMAP-BASED URL FINDER
# =========================================================

def normalize_text(text):
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return text.lower()


def strip_ev_marker(normalized_text):
    had_ev = bool(re.search(r"\bev\b|\belectric\b", normalized_text))
    cleaned = re.sub(r"\bev\b|\belectric\b", " ", normalized_text)
    return cleaned, had_ev


def collapse(text):
    return re.sub(r"[^a-z0-9]", "", text)


def core_and_ev(raw_text):
    """Given a raw name or URL slug, returns (collapsed_core_no_ev, had_ev)."""
    norm = normalize_text(re.sub(r"[-_/]", " ", raw_text))
    no_ev, had_ev = strip_ev_marker(norm)
    words = [w for w in no_ev.split() if w]
    words_no_brand = [w for w in words if w not in KNOWN_BRANDS]
    chosen = words_no_brand if words_no_brand else words
    return collapse("".join(chosen)), had_ev


def fetch_sitemap_locs(url, depth=0, seen=None):
    """Fetches a sitemap URL and returns all <loc> entries, recursing into
    child sitemaps if this is a <sitemapindex>."""
    if seen is None:
        seen = set()
    if url in seen or depth > 3:
        return []
    seen.add(url)

    resp = http_get(url, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    text = resp.text

    locs = re.findall(r"<loc>(.*?)</loc>", text)

    if "<sitemapindex" in text:
        all_locs = []
        for child in locs:
            all_locs.extend(fetch_sitemap_locs(child.strip(), depth + 1, seen))
        return all_locs

    return [l.strip() for l in locs]


def discover_variant_sitemap():
    """
    Fallback method: Reads robots.txt to find the master sitemap, downloads it,
    and searches for a child sitemap containing 'car', 'model', and 'variant'.
    """
    print("    Attempting to find sitemap dynamically via robots.txt...")
    robots_url = f"{BASE_URL}/robots.txt"
    try:
        resp = http_get(robots_url, headers=HEADERS, timeout=15)
        resp.raise_for_status()
        sitemaps = re.findall(r"Sitemap:\s*(.*)", resp.text, re.IGNORECASE)
        master_sitemap = None
        for sm in sitemaps:
            if "sitemap" in sm.lower():
                master_sitemap = sm.strip()
                break
                
        if not master_sitemap:
            master_sitemap = f"{BASE_URL}/sitemap.xml"
            print(f"    [Discovery] No sitemap found in robots.txt. Defaulting to standard location: {master_sitemap}")
        else:
            print(f"    [Discovery] Successfully extracted master sitemap directly from robots.txt: {master_sitemap}")
        
        m_resp = http_get(master_sitemap, headers=HEADERS, timeout=30)
        m_resp.raise_for_status()
        locs = re.findall(r"<loc>(.*?)</loc>", m_resp.text)
        
        variant_sitemap = None
        for loc in locs:
            low = loc.lower()
            if "car" in low and "model" in low and "variant" in low:
                variant_sitemap = loc.strip()
                break
                
        if variant_sitemap:
            print(f"    [Discovery] Success! Found new variant sitemap: {variant_sitemap}")
            return fetch_sitemap_locs(variant_sitemap)
        else:
            print("    [Discovery] Could not find a sitemap matching 'car', 'model', and 'variant'.")
            return []
    except Exception as e:
        print(f"    [Discovery] Failed: {e}")
        return []


def fetch_model_groups():
    """Downloads the variant sitemap (or loads from cache) and groups every real, 
    live variant URL by its Brand_Model token."""
    CACHE_FILE = Path(__file__).resolve().parent / "sitemap_cache.json"
    CACHE_EXPIRY = 24 * 60 * 60  # 24 hours
    
    # 1. Cache Check
    if CACHE_FILE.exists():
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                cached_data = json.load(f)
            if time.time() - cached_data.get("timestamp", 0) < CACHE_EXPIRY:
                print(f"Using cached sitemap data from {CACHE_FILE.name}...")
                return cached_data.get("model_groups", {})
        except Exception as e:
            print(f"    [Cache read failed]: {e}")

    # print(f"Fetching {SITEMAP_URL} (this may take a moment, it can be large)...")
    
    # 2. Direct Attempt & 3. Dynamic Discovery Fallback (COMMENTED OUT FOR TESTING)
    # try:
    #     locs = fetch_sitemap_locs(SITEMAP_URL)
    # except requests.exceptions.HTTPError as e:
    #     if e.response.status_code == 404:
    #         print(f"    [Error] Direct sitemap URL failed (404).")
    locs = discover_variant_sitemap()
    if not locs:
        print("    [Error] Dynamic discovery also failed. Returning empty models.")
        return {}
    #     else:
    #         raise

    print(f"Sitemap returned {len(locs)} total URLs (all languages/domains).")

    groups = {}
    for loc in locs:
        parsed = urlparse(loc)
        if parsed.netloc not in ("www.cardekho.com", "cardekho.com"):
            continue

        path = parsed.path.strip("/")
        parts = path.split("/")
        if len(parts) < 2 or parts[0].lower() != "overview":
            continue

        brand_model = parts[1]
        groups.setdefault(brand_model, []).append(loc)

    print(f"Found {len(groups)} distinct models on www.cardekho.com.\n")
    
    # 4. Save Cache
    try:
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump({
                "timestamp": time.time(),
                "model_groups": groups
            }, f)
        print(f"Saved sitemap data to cache ({CACHE_FILE.name}).")
    except Exception as e:
        print(f"    [Cache write failed]: {e}")
        
    return groups


def derive_candidate_main_urls(brand_model_key):
    """Builds plausible "main" model-page URL candidates to verify via HTTP."""
    parts = brand_model_key.split("_")
    if len(parts) < 2:
        return []
    brand = parts[0]
    model_words = parts[1:]

    brand_lower = brand.lower()
    model_slug_hyphen = "-".join(w.lower() for w in model_words)

    candidates = [
        f"{BASE_URL}/{brand_lower}/{model_slug_hyphen}",
        f"{BASE_URL}/carmodels/{brand}/{brand_model_key}",
    ]
    return candidates


def verify_main_url(url, expected_core, expected_ev):
    """Issues a real HTTP GET and only accepts the URL if it 200s AND the
    final landed URL's last path segment still matches the expected model."""
    time.sleep(0.5)  # avoid bursting requests at CarDekho back-to-back
    try:
        resp = http_get(url, headers=HEADERS, timeout=15)
    except Exception as e:
        print(f"    [Verify] Request failed for {url}: {e}")
        return None

    if resp.status_code != 200:
        return None

    final_url = resp.url
    last_segment = urlparse(final_url).path.strip("/").split("/")[-1]
    if not last_segment:
        return None

    final_core, final_ev = core_and_ev(last_segment)
    if final_core == expected_core and final_ev == expected_ev:
        return final_url

    return None


def resolve_main_page_url(brand_model_key, fallback_variant_url):
    """Tries each candidate "main" model-page URL shape and HTTP-verifies it.
    Falls back to the sitemap-confirmed variant URL if no main page shape
    verifies."""
    expected_core, expected_ev = core_and_ev(brand_model_key)

    for candidate in derive_candidate_main_urls(brand_model_key):
        verified = verify_main_url(candidate, expected_core, expected_ev)
        if verified:
            return verified, "main_page"

    return fallback_variant_url, "variant_fallback"


def find_best_model_match(car_name, model_groups):
    """Matches car_name against the Brand_Model keys from the sitemap using
    strict EV-aware core-name matching. Returns (matched_brand_model_key,
    representative_url) or (None, None)."""
    query_core, query_ev = core_and_ev(car_name)
    if not query_core:
        return None, None

    exact_matches = []
    loose_matches = []

    for brand_model in model_groups:
        slug_core, slug_ev = core_and_ev(brand_model)
        if not slug_core or slug_ev != query_ev:
            continue

        if slug_core == query_core:
            exact_matches.append(brand_model)
        else:
            shorter, longer = (
                (query_core, slug_core) if len(query_core) <= len(slug_core)
                else (slug_core, query_core)
            )
            if len(shorter) >= 3 and shorter in longer and (len(longer) - len(shorter)) >= 2:
                loose_matches.append(brand_model)

    chosen = None
    if len(exact_matches) == 1:
        chosen = exact_matches[0]
    elif len(exact_matches) > 1:
        print(f"    [Sitemap] Ambiguous exact matches for '{car_name}': {exact_matches} -- skipping.")
        return None, None
    elif len(loose_matches) == 1:
        chosen = loose_matches[0]
    elif len(loose_matches) > 1:
        print(f"    [Sitemap] Ambiguous loose matches for '{car_name}': {loose_matches} -- skipping.")
        return None, None
    else:
        return None, None

    candidate_urls = sorted(model_groups[chosen], key=len)
    return chosen, candidate_urls[0]


REGISTRY_FILE = Path(__file__).resolve().parent / "model_urls_registry.json"

DEFAULT_MANUAL_REGISTRY = {
    "Aeris": {
        "url": "https://www.cardekho.com/tata/aeris",
        "source": "manual",
        "last_updated": datetime.now().strftime("%Y-%m-%d")
    }
}

def load_url_registry():
    """Loads persistent model URL registry. Seeds with defaults if missing."""
    registry = dict(DEFAULT_MANUAL_REGISTRY)
    if REGISTRY_FILE.exists():
        try:
            with open(REGISTRY_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    registry.update(data)
        except Exception as e:
            print(f"    [Registry] Warning reading registry: {e}")
    return registry

def save_url_registry(registry):
    """Saves updated URL registry to disk so verified and auto-synced URLs are preserved."""
    try:
        with open(REGISTRY_FILE, "w", encoding="utf-8") as f:
            json.dump(registry, f, indent=4)
    except Exception as e:
        print(f"    [Registry] Warning saving registry: {e}")

def resolve_car_url(car_name, model_groups, registry=None):
    """
    Full name -> URL resolution pipeline for one car name.
    
    PRIORITY 1: Always check the live sitemap first!
      - If found in sitemap and was previously marked as manual in registry,
        it auto-syncs and upgrades the entry to 'sitemap' source.
    PRIORITY 2: If NOT found in sitemap, checks the manual registry as fallback.
    """
    # 1. LIVE SITEMAP (ALWAYS FIRST)
    matched_key, variant_url = find_best_model_match(car_name, model_groups)
    if variant_url:
        url, source = resolve_main_page_url(matched_key, variant_url)
        if url:
            if registry is not None:
                prev = registry.get(car_name)
                if prev and (prev.get("source") != "sitemap" or prev.get("url") != url):
                    print(f"    [Sitemap Sync] '{car_name}' URL/source updated! ({prev.get('source')} -> sitemap)")
                
                # ALWAYS update URL, source, and last_updated timestamp on every run
                registry[car_name] = {
                    "url": url,
                    "source": "sitemap",
                    "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                }
                save_url_registry(registry)
            return url

    # 2. FALLBACK: Registry check (only if not found in sitemap)
    if registry and car_name in registry:
        entry = registry[car_name]
        fallback_url = entry.get("url") if isinstance(entry, dict) else str(entry)
        source = entry.get("source", "manual") if isinstance(entry, dict) else "manual"
        
        # ALWAYS update last_updated timestamp on every run
        registry[car_name] = {
            "url": fallback_url,
            "source": source,
            "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
        save_url_registry(registry)
        print(f"    [Registry Fallback] '{car_name}' verified via {source} link (checked now): {fallback_url}")
        return fallback_url

    return None


def build_resolved_mapping(mapping, model_groups):
    """
    Takes a {company: [car names]} mapping and returns a
    {company: {car name: resolved_url}} mapping, using the sitemap-based
    finder with registry fallback. Names that can't be confidently resolved
    are skipped and reported.
    """
    registry = load_url_registry()
    resolved = {}
    for company, names in mapping.items():
        resolved[company] = {}
        for name in names:
            url = resolve_car_url(name, model_groups, registry)
            if url:
                resolved[company][name] = url
                print(f"  {name} -> {url}")
            else:
                print(f"  [NOT FOUND] {name} -- skipping this model.")
    save_url_registry(registry)
    return resolved


# ---------------------------------------
# HELPER
# ---------------------------------------

def slugify(text):
    return text.lower().replace(" ", "-")


def show_loading(message, duration=3):
    for _ in range(duration):
        for dots in [".", "..", "..."]:
            sys.stdout.write(f"\r{message}{dots}   ")
            sys.stdout.flush()
            time.sleep(0.4)


# ---------------------------------------
# Segment Extraction Helpers
# ---------------------------------------

BODY_TYPES = [
    "suv", "sedan", "hatchback", "muv", "mpv", "crossover",
    "pickup truck", "pickup", "coupe", "convertible",
]
SIZE_QUALIFIERS = [
    "sub-compact", "subcompact", "sub compact",
    "compact", "mid-size", "midsize", "mid size",
    "full-size", "full size", "premium", "luxury",
    "micro", "entry-level", "entry level",
    "small", "mid", "large", "big",
]

def extract_description_paragraph(page):
    candidate_selectors = [
        "div.carSummary p",
        ".gs_readmore.carSummary p",
        ".model-highlight.carSummary p",
        "[class*='carSummary'] p",
        "h1 + p",
        "h1 ~ p:first-of-type",
        "[class*='overview'] p",
        "[class*='Overview'] p",
        "[class*='description'] p",
        "main h1 ~ p",
    ]
    for sel in candidate_selectors:
        loc = page.locator(sel)
        if loc.count() > 0:
            try:
                text = loc.first.inner_text().strip()
                if len(text) > 40:
                    return text
            except Exception:
                continue
    try:
        all_p = page.locator("p")
        count = all_p.count()
        for i in range(min(count, 15)):
            text = all_p.nth(i).inner_text().strip()
            if len(text) > 60:
                return text
    except Exception:
        pass
    return None

def format_segment(qualifier, body_type):
    raw = f"{qualifier} {body_type}" if qualifier else body_type
    return normalize_segment(raw)

def extract_segment_from_paragraph(paragraph_text):
    if not paragraph_text:
        return "Unknown"
    text = paragraph_text.lower()
    body_pattern = "|".join(sorted((re.escape(b) for b in BODY_TYPES), key=len, reverse=True))
    qualifier_pattern = "|".join(sorted((re.escape(q) for q in SIZE_QUALIFIERS), key=len, reverse=True))
    pattern = rf"(?:({qualifier_pattern})\s+)?({body_pattern})s?\b"
    matches = list(re.finditer(pattern, text))
    if not matches:
        return "Unknown"
    best = next((m for m in matches if m.group(1)), matches[0])
    return format_segment(best.group(1), best.group(2))

def extract_segment_from_category_links(page):
    candidate_texts = []
    try:
        headings = page.locator("h2")
        for i in range(min(headings.count(), 40)):
            try:
                t = headings.nth(i).inner_text().strip()
                if t:
                    candidate_texts.append(t)
            except Exception:
                continue
    except Exception:
        pass
    try:
        links = page.locator("a[title]")
        for i in range(min(links.count(), 60)):
            try:
                title = links.nth(i).get_attribute("title") or ""
                if title:
                    candidate_texts.append(title)
            except Exception:
                continue
    except Exception:
        pass

    body_pattern = "|".join(sorted((re.escape(b) for b in BODY_TYPES), key=len, reverse=True))
    qualifier_pattern = "|".join(sorted((re.escape(q) for q in SIZE_QUALIFIERS), key=len, reverse=True))
    pattern = rf"(?:({qualifier_pattern})\s+)?({body_pattern})s?\b"
    for text in candidate_texts:
        m = re.search(pattern, text.lower())
        if m:
            return format_segment(m.group(1), m.group(2))
    return "Unknown"


# ---------------------------------------
# MYSQL HELPER
# ---------------------------------------

def parse_price(price_str):
    if isinstance(price_str, (int, float)):
        return float(price_str)
    if not isinstance(price_str, str):
        return 0.0
    try:
        match = re.search(r"(\d+\.?\d*)", price_str)
        return float(match.group(1)) if match else 0.0
    except:
        return 0.0

_possible_db_paths = [
    Path(__file__).resolve().parent.parent / "backend" / "brand_intelligence_module" / "car_scrapping_export.db",
    Path(__file__).resolve().parent.parent / "backend" / "car_scrapping_export.db"
]
DB_PATH = next((p for p in _possible_db_paths if p.exists()), _possible_db_paths[0])

def get_db_connection():
    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

def save_to_db_4nf(company, model_name, variant_name, price, tag, features, v_type, segment_name):
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # 1. Company
        cursor.execute("INSERT OR IGNORE INTO companies (company_name) VALUES (?)", (company,))
        cursor.execute("SELECT company_id FROM companies WHERE company_name = ?", (company,))
        c_id = cursor.fetchone()[0]

        # 2. Segment (Canonicalized & Deduplicated)
        s_id, canonical_segment = get_or_create_segment_id(cursor, segment_name)

        # 3. Vehicle Type
        cursor.execute("SELECT vehicle_type_id FROM vehicle_types WHERE type_name = ?", (v_type,))
        row = cursor.fetchone()
        if row:
            vt_id = row[0]
        else:
            cursor.execute("INSERT OR IGNORE INTO vehicle_types (type_name) VALUES (?)", (v_type,))
            cursor.execute("SELECT vehicle_type_id FROM vehicle_types WHERE type_name = ?", (v_type,))
            vt_id = cursor.fetchone()[0]

        # 4. Car Model
        cursor.execute(
            """
            INSERT INTO car_models (company_id, segment_id, vehicle_type_id, model_name) 
            VALUES (?, ?, ?, ?)
            ON CONFLICT(company_id, model_name) DO UPDATE SET 
                segment_id = excluded.segment_id, 
                vehicle_type_id = excluded.vehicle_type_id
            """,
            (c_id, s_id, vt_id, model_name)
        )
        cursor.execute("SELECT model_id FROM car_models WHERE company_id = ? AND model_name = ?", (c_id, model_name))
        m_id = cursor.fetchone()[0]

        # 5. Variant
        price_val = parse_price(price)
        cursor.execute(
            """
            INSERT INTO variants (model_id, variant_name, price_lakhs, variant_tag) 
            VALUES (?, ?, ?, ?)
            ON CONFLICT(model_id, variant_name) DO UPDATE SET 
                price_lakhs = excluded.price_lakhs, 
                variant_tag = excluded.variant_tag
            """,
            (m_id, variant_name, price_val, tag)
        )
        cursor.execute("SELECT variant_id FROM variants WHERE model_id = ? AND variant_name = ?", (m_id, variant_name))
        v_id = cursor.fetchone()[0]

        # 6. Features & Specs
        for f in features:
            cursor.execute("INSERT OR IGNORE INTO feature_categories (category_name) VALUES (?)", (f['category'],))
            cursor.execute("SELECT category_id FROM feature_categories WHERE category_name = ?", (f['category'],))
            cat_id = cursor.fetchone()[0]

            cursor.execute("INSERT OR IGNORE INTO features (category_id, feature_name) VALUES (?, ?)", (cat_id, f['feature']))
            cursor.execute("SELECT feature_id FROM features WHERE category_id = ? AND feature_name = ?", (cat_id, f['feature']))
            f_id = cursor.fetchone()[0]

            cursor.execute(
                """
                INSERT INTO variant_features (variant_id, feature_id, feature_value) 
                VALUES (?, ?, ?) 
                ON CONFLICT(variant_id, feature_id) DO UPDATE SET 
                    feature_value = excluded.feature_value
                """,
                (v_id, f_id, f['value'])
            )

        conn.commit()
        print(f"      -> Saved {len(features)} features for {variant_name} ({price_val} Lakh).")

    except Exception as err:
        print(f"   Database Error: {err}")
        conn.rollback()
    finally:
        cursor.close()
        conn.close()


def get_existing_scraped_variants(company: str, model_name: str) -> set:
    """
    Returns a set of uppercase variant names for this company and model
    that are already present in DB and have at least 10 features recorded.
    """
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT UPPER(v.variant_name)
            FROM variants v
            JOIN car_models m ON v.model_id = m.model_id
            JOIN companies c ON m.company_id = c.company_id
            JOIN variant_features vf ON v.variant_id = vf.variant_id
            WHERE UPPER(c.company_name) = UPPER(?)
              AND UPPER(m.model_name) = UPPER(?)
            GROUP BY v.variant_id
            HAVING COUNT(vf.feature_id) >= 10
        """, (company.strip(), model_name.strip()))
        rows = cursor.fetchall()
        cursor.close()
        conn.close()
        return {r[0].strip() for r in rows}
    except Exception:
        return set()


def quick_update_variant_price_tag(company: str, model_name: str, variant_name: str, price: str, tag: str):
    """Updates price and tag in DB for an already scraped variant without re-scraping features."""
    try:
        price_val = parse_price(price)
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE variants
            SET price_lakhs = ?, variant_tag = ?
            WHERE UPPER(variant_name) = UPPER(?)
              AND model_id IN (
                  SELECT m.model_id
                  FROM car_models m
                  JOIN companies c ON m.company_id = c.company_id
                  WHERE UPPER(c.company_name) = UPPER(?)
                    AND UPPER(m.model_name) = UPPER(?)
              )
        """, (price_val, tag, variant_name.strip(), company.strip(), model_name.strip()))
        conn.commit()
        cursor.close()
        conn.close()
    except Exception:
        pass


# -------------------------------------------------------------
# EXCEL EXPORT (EXACT MATCH FOR Variant_Features_ICE.xlsx)
# -------------------------------------------------------------

def format_price_for_excel(raw_price):
    """Formats price strings to match Variant_Features_ICE.xlsx format (e.g. '₹8.35 Lakh')."""
    if raw_price is None:
        return "Not Available"
    p_str = str(raw_price).replace("*", "").replace("₹", "").strip()
    if not p_str or p_str.lower() in ("n/a", "none"):
        return "Not Available"
    m = re.search(r"(\d+\.?\d*)", p_str)
    if m:
        num = m.group(1)
        return f"₹{num} Lakh" if "lakh" in p_str.lower() or float(num) < 1000 else f"₹{num}"
    return f"₹{p_str}"


def format_value_for_excel(val):
    """Converts boolean indicators to checkmark (\u2714) and cross (\u2716), preserving text specs."""
    if val is None:
        return "Not Available"
    v_clean = str(val).strip()
    if v_clean.lower() in ("yes", "true"):
        return "✔"  # \u2714
    if v_clean.lower() in ("no", "false"):
        return "✖"  # \u2716
    if not v_clean or v_clean.lower() in ("none", "null", "n/a"):
        return "Not Available"
    return v_clean


def save_model_to_excel(company: str, model: str, model_data: dict, v_type: str = "ICE"):
    """
    Saves or updates scraped model variants and features in Variant_Features_ICE.xlsx
    (or Variant_Features_EV.xlsx for EV), maintaining 100% exact format parity:
      - Sheet per Company (uppercase, e.g. TATA, HYUNDAI)
      - Bold Header: ['Model Name', 'Feature Category', 'Feature', <Variant 1>, <Variant 2>, ...]
      - Alphabetical Feature Categories with 'PRICE' in alphabetical position and 'TAG' at the end
      - Category label printed only on the first row of each category (None for subsequent rows)
      - Values: '✔' for Yes, '✖' for No, '₹X.XX Lakh' for Price, exact text specs otherwise
      - Separator blank row after each car model block
      - Updates existing model block in-place or appends if new
    """
    # Excel export disabled for now
    return

    if not openpyxl:
        print("    [Excel Warning] openpyxl library not installed. Skipping Excel export.")
        return

    script_dir = Path(__file__).resolve().parent
    target_filename = EXCEL_EV_FILE if str(v_type).upper() == "EV" else EXCEL_ICE_FILE
    excel_path = script_dir / target_filename

    if excel_path.exists():
        wb = openpyxl.load_workbook(str(excel_path))
    else:
        wb = openpyxl.Workbook()
        if "Sheet" in wb.sheetnames:
            wb.remove(wb["Sheet"])

    sheet_name = company.upper().strip()
    if sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
    else:
        if "Sheet" in wb.sheetnames and len(wb.sheetnames) == 1:
            ws = wb["Sheet"]
            ws.title = sheet_name
        else:
            ws = wb.create_sheet(title=sheet_name)

    sorted_variants = sorted(model_data.keys())
    if not sorted_variants:
        return

    # 1. Collect all categories, features, and values for this model
    cat_features = {}
    feat_lookup = {}  # (variant, category, feature) -> value

    for v_name, v_info in model_data.items():
        price = v_info.get("price", "Not Available")
        tag = v_info.get("tag", "Not Available")

        # PRICE and TAG categories
        cat_features.setdefault("PRICE", set()).add("Price")
        feat_lookup[(v_name, "PRICE", "Price")] = price

        cat_features.setdefault("TAG", set()).add("Tag")
        feat_lookup[(v_name, "TAG", "Tag")] = tag

        for f in v_info.get("features", []):
            cat = str(f.get("category", "Other")).strip()
            feat = str(f.get("feature", "")).strip()
            val = f.get("value", "Not Available")
            if feat:
                cat_features.setdefault(cat, set()).add(feat)
                feat_lookup[(v_name, cat, feat)] = val

    # Sort categories: alphabetical, with TAG placed at the very end
    other_cats = sorted([c for c in cat_features.keys() if c != "TAG"])
    ordered_cats = other_cats + (["TAG"] if "TAG" in cat_features else [])

    # 2. Build rows for this model's block
    block_rows = []
    # Header Row (Bold)
    header_row = ["Model Name", "Feature Category", "Feature"] + sorted_variants
    block_rows.append((header_row, True))

    # Data Rows
    for cat in ordered_cats:
        sorted_feats = sorted(cat_features[cat])
        first_feat = True
        for feat in sorted_feats:
            cat_label = cat if first_feat else None
            first_feat = False

            row_vals = [model, cat_label, feat]
            for v_name in sorted_variants:
                raw_val = feat_lookup.get((v_name, cat, feat), "Not Available")
                if cat == "PRICE" and feat == "Price":
                    val_formatted = format_price_for_excel(raw_val)
                elif cat == "TAG" and feat == "Tag":
                    val_formatted = str(raw_val).strip() if raw_val and str(raw_val).strip() else "Not Available"
                else:
                    val_formatted = format_value_for_excel(raw_val)
                row_vals.append(val_formatted)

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
            if next_m and str(next_m).strip().lower() == str(model).strip().lower():
                start_r = r
                scan_r = r + 1
                while scan_r <= ws.max_row:
                    if ws.cell(scan_r, 1).value == "Model Name":
                        break
                    scan_r += 1
                end_r = scan_r - 1
                while end_r > start_r and all(ws.cell(end_r, c).value is None for c in range(1, ws.max_column + 1)):
                    end_r -= 1
                # If followed by a blank separator row, include it in deletion to preserve single-row spacing
                if end_r + 1 <= ws.max_row and all(ws.cell(end_r + 1, c).value is None for c in range(1, min(10, ws.max_column + 1))):
                    end_r += 1
                break
        r += 1

    bold_font = Font(bold=True)
    regular_font = Font(bold=False)

    if start_r is not None and end_r is not None:
        print(f"    [Excel] Updating existing '{model}' block in {target_filename} (Rows {start_r}-{end_r})...")
        ws.delete_rows(start_r, end_r - start_r + 1)
        insert_at = start_r
    else:
        # Check if worksheet is empty (only default row 1 with None values)
        is_empty = (ws.max_row <= 1 and all(ws.cell(1, col).value is None for col in range(1, 10)))
        if is_empty:
            insert_at = 1
        else:
            insert_at = ws.max_row + 1
            if ws.max_row >= 1 and ws.cell(ws.max_row, 1).value is not None:
                ws.cell(insert_at, 1).value = None
                insert_at += 1
        print(f"    [Excel] Appending new '{model}' block in {target_filename} at Row {insert_at}...")

    ws.insert_rows(insert_at, amount=len(block_rows))
    for idx, (row_data, is_b) in enumerate(block_rows):
        cur_row = insert_at + idx
        for col_idx, cell_val in enumerate(row_data, start=1):
            cell = ws.cell(cur_row, col_idx)
            cell.value = cell_val
            cell.font = bold_font if is_b else regular_font

    # Ensure no leading blank rows exist at the top of the worksheet
    while ws.max_row > 1 and all(ws.cell(1, col).value is None for col in range(1, min(15, ws.max_column + 1))):
        ws.delete_rows(1, 1)

    try:
        wb.save(str(excel_path))
        print(f"    [Excel Success] Saved '{model}' ({len(sorted_variants)} variants, {len(block_rows)} rows) into {target_filename}!")
    except PermissionError:
        print(f"    [Excel Warning] Permission denied for '{target_filename}'. Please close the file in Excel so it can be saved!")

# ---------------------------------------
# SCRAPER CLASS
# ---------------------------------------


class FeatureScraper:

    def __init__(self, company, model_name):
        self.company = company
        self.model_name = model_name

        company_slug = slugify(company)
        model_slug = slugify(model_name)

        self.main_url = f"{BASE_URL}/{company_slug}/{model_slug}"

        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(headless=True)
        self.page = self.browser.new_page(
            user_agent=HEADERS["User-Agent"],
            viewport={"width": 1280, "height": 800},
        )
        self.segment = get_segment_for_model(model_name)


    def dismiss_overlays(self):
        """
        Closes common cookie-consent / newsletter / notification overlays
        that can silently sit on top of the page and block clicks like
        "View All Variants" without ever raising an error.
        """
        selectors = [
            "button:has-text('Accept')",
            "button:has-text('Accept All')",
            "button:has-text('I Accept')",
            "button:has-text('Allow')",
            "button:has-text('Got it')",
            "[class*='cookie'] button",
            "[id*='cookie'] button",
            "button[aria-label='Close']",
            "[class*='modal'] [class*='close']",
        ]
        for sel in selectors:
            try:
                loc = self.page.locator(sel)
                if loc.count() > 0 and loc.first.is_visible():
                    loc.first.click(timeout=2000)
            except Exception:
                continue

    def save_debug_capture(self, tag):
        try:
            DEBUG_DIR.mkdir(exist_ok=True)
            stamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
            safe_name = re.sub(r"[^A-Za-z0-9_-]", "_", f"{self.model_name}_{tag}_{stamp}")
            screenshot_path = DEBUG_DIR / f"{safe_name}.png"
            html_path = DEBUG_DIR / f"{safe_name}.html"
            self.page.screenshot(path=str(screenshot_path), full_page=True)
            html_path.write_text(self.page.content(), encoding="utf-8")
            print(f"    [Debug] Saved failure capture: {screenshot_path.name}, {html_path.name}")
        except Exception as e:
            print(f"    [Debug] Could not save failure capture: {e}")

    def get_all_variants(self):

        self.page.goto(self.main_url, timeout=60000)
        self.page.wait_for_load_state("domcontentloaded")
        self.dismiss_overlays()

        # NOTE: Automatic segment scraping from web page is commented out as per management requirement.
        # Segments are deterministically assigned from MODEL_SEGMENT_MAPPING to eliminate duplicates and inconsistencies.
        # try:
        #     self.page.wait_for_timeout(1200)
        #     paragraph = extract_description_paragraph(self.page)
        #     self.segment = extract_segment_from_paragraph(paragraph) if paragraph else "Unknown"
        #     if self.segment == "Unknown":
        #         self.segment = extract_segment_from_category_links(self.page)
        # except Exception as e:
        #     print(f"    [Segment] Failed: {e}")
        #     self.segment = "Unknown"

        # -------------------------------------------------------------
        # 1. NEW CARDEKHO STRUCTURE: Extract variants via JSON-LD schema
        # (Fastest, 100% reliable, captures exact variant URLs and prices)
        # -------------------------------------------------------------
        content = self.page.content()

        # -------------------------------------------------------------
        # 0. EXTRACT TAGS & BADGES FROM CARDEKHO PAGE STATE
        # (Captures: Base Model, Top Model, Top Selling, Top Pick, Recently Launched, Waiting Period)
        # -------------------------------------------------------------
        variant_tags_map = {}
        variant_waiting_map = {}
        try:
            m_state = re.search(r'window\.__INITIAL_STATE__\s*=\s*(\{.*?\});\s*(?:window\.|\n|<)', content, re.DOTALL)
            if m_state:
                state_data = json.loads(m_state.group(1))
                variant_list = state_data.get("variantTable", {}).get("variantList", [])
                for v in variant_list:
                    v_title = (v.get("title") or v.get("carVariantId") or "").strip()
                    v_slug = (v.get("variantSlug") or "").strip().lower()

                    tags = []
                    # 1. Lifecycle & Popularity tags
                    if v.get("isRecentLaunch") and "Recently Launched" not in tags:
                        tags.append("Recently Launched")
                    if v.get("topSelling") and "Top Selling" not in tags:
                        tags.append("Top Selling")
                    if v.get("topPickVariant") and "Top Pick" not in tags and "Best Pick" not in tags:
                        tags.append("Top Pick")

                    # 2. Hierarchy tags (Base Model, Top Model, etc.)
                    raw_tag = v.get("tag")
                    if raw_tag and str(raw_tag).strip().lower() not in ("none", "null", "not available", ""):
                        clean_t = str(raw_tag).strip()
                        if clean_t not in tags:
                            tags.append(clean_t)

                    tag_str = ", ".join(tags) if tags else "Not Available"
                    waiting = v.get("waitingPeriod") or "Not Available"

                    if v_title:
                        clean_k = re.sub(r'[^a-z0-9]', '', v_title.lower())
                        variant_tags_map[clean_k] = tag_str
                        variant_waiting_map[clean_k] = waiting
                    if v_slug:
                        slug_k = re.sub(r'[^a-z0-9]', '', v_slug)
                        variant_tags_map[slug_k] = tag_str
                        variant_waiting_map[slug_k] = waiting
        except Exception as e:
            print(f"    [Tags Parse Info]: {e}")

        # -------------------------------------------------------------
        # 1. NEW CARDEKHO STRUCTURE: Extract variants via JSON-LD schema
        # (Fastest, 100% reliable, captures exact variant URLs and prices)
        # -------------------------------------------------------------
        try:
            json_scripts = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', content, re.DOTALL | re.IGNORECASE)
            json_variants = []
            for js in json_scripts:
                if "hasVariant" in js:
                    try:
                        data = json.loads(js)
                        items = data if isinstance(data, list) else data.get("@graph", [data])
                        for it in items:
                            if "hasVariant" in it and isinstance(it["hasVariant"], list):
                                for v in it["hasVariant"]:
                                    v_name = v.get("name", "").strip()
                                    v_url = v.get("url", "").strip()
                                    raw_price = v.get("offers", {}).get("price", "N/A")
                                    try:
                                        num_p = float(raw_price)
                                        v_price = f"{round(num_p / 100000.0, 2)} Lakh" if num_p > 10000 else f"{num_p} Lakh"
                                    except Exception:
                                        v_price = str(raw_price)
                                    
                                    clean_name = re.sub(r'^(?:' + re.escape(self.company) + r')\s+', '', v_name, flags=re.IGNORECASE).strip()
                                    if not clean_name.lower().startswith(self.model_name.lower()):
                                        clean_name = f"{self.model_name} {clean_name}"

                                    clean_k = re.sub(r'[^a-z0-9]', '', clean_name.lower())
                                    url_slug = re.sub(r'[^a-z0-9]', '', v_url.split("/")[-1].replace(".htm", "").lower())
                                    matched_tag = variant_tags_map.get(clean_k, variant_tags_map.get(url_slug, "Not Available"))
                                    matched_waiting = variant_waiting_map.get(clean_k, variant_waiting_map.get(url_slug, "Not Available"))
                                    
                                    if v_url:
                                        json_variants.append([clean_name, v_url, v_price, matched_tag, matched_waiting])
                    except Exception:
                        continue
            if json_variants:
                tagged_count = sum(1 for v in json_variants if v[3] != "Not Available")
                print(f"    [Success] Extracted {len(json_variants)} variants from JSON-LD schema (with {tagged_count} active tags).")
                return json_variants
        except Exception as e:
            print(f"    [JSON-LD parsing error]: {e}")

        # -------------------------------------------------------------
        # 2. NEW CARDEKHO DOM: Click "View All Variants" & extract .vCard
        # -------------------------------------------------------------
        for btn_sel in [".vViewMore", "text=View All Variants", "button:has-text('View All Variants')"]:
            try:
                view_all = self.page.locator(btn_sel)
                if view_all.count() > 0 and view_all.first.is_visible():
                    view_all.first.click(timeout=3000)
                    self.page.wait_for_timeout(1000)
                    break
            except Exception:
                continue

        model_folder = None
        try:
            m_folder = re.search(r'/overview/([A-Za-z0-9_]+)/', self.page.content())
            if m_folder:
                model_folder = m_folder.group(1)
        except Exception:
            pass

        try:
            v_cards = self.page.locator("div.vCard")
            if v_cards.count() > 0:
                card_data = []
                seen_variants = set()
                for i in range(v_cards.count()):
                    try:
                        card = v_cards.nth(i)
                        v_id = (card.get_attribute("data-variant-id") or "").strip()
                        v_name = (card.get_attribute("data-variant") or "").strip()
                        if not v_name:
                            name_el = card.locator(".vName")
                            if name_el.count() == 0:
                                name_el = card.locator(".vCardTitle")
                            v_name = name_el.first.inner_text().strip() if name_el.count() > 0 else v_id
                        
                        if not v_name:
                            continue

                        ident = v_id or v_name
                        if ident in seen_variants:
                            continue
                        seen_variants.add(ident)

                        # Price extraction
                        price = "N/A"
                        price_el = card.locator(".vCardPrice")
                        if price_el.count() > 0:
                            p_clean = price_el.first.inner_text().strip().split("Get On-Road Price")[0].replace("*", "").replace("₹", "").strip()
                            m_p = re.search(r'(\d+\.?\d*)', p_clean)
                            price = f"{m_p.group(1)} Lakh" if m_p else p_clean

                        # Tag
                        tag = "Not Available"
                        badge = card.locator(".bestPickBadge, .budgetBadge, [class*='Badge'], [class*='badge']")
                        if badge.count() > 0 and badge.first.is_visible():
                            t_text = badge.first.inner_text().strip()
                            if t_text:
                                tag = t_text

                        # URL
                        link_el = card.locator("a[href*='/overview/']")
                        if link_el.count() > 0:
                            href = link_el.first.get_attribute("href") or ""
                            if not href.startswith("http"):
                                href = f"https://www.cardekho.com{href}"
                        else:
                            slug_source = v_id if v_id else f"{self.company} {v_name}"
                            v_slug = re.sub(r'[^a-zA-Z0-9]+', '_', slug_source).strip('_')
                            folder = model_folder or f"{self.company.replace(' ', '_')}_{self.model_name.replace(' ', '_')}"
                            href = f"https://www.cardekho.com/overview/{folder}/{v_slug}.htm"

                        clean_name = re.sub(r'^(?:' + re.escape(self.company) + r')\s+', '', v_name, flags=re.IGNORECASE).strip()
                        if not clean_name.lower().startswith(self.model_name.lower()):
                            clean_name = f"{self.model_name} {clean_name}"

                        clean_k = re.sub(r'[^a-z0-9]', '', clean_name.lower())
                        url_slug = re.sub(r'[^a-z0-9]', '', href.split("/")[-1].replace(".htm", "").lower()) if href else ""
                        if tag == "Not Available":
                            tag = variant_tags_map.get(clean_k, variant_tags_map.get(url_slug, "Not Available"))
                        waiting = variant_waiting_map.get(clean_k, variant_waiting_map.get(url_slug, "Not Available"))

                        card_data.append([clean_name, href, price, tag, waiting])
                    except Exception as card_err:
                        continue

                if card_data:
                    tagged_count = sum(1 for v in card_data if v[3] != "Not Available")
                    print(f"    [Success] Extracted {len(card_data)} variants from DOM .vCard elements (with {tagged_count} active tags).")
                    return card_data
        except Exception as e:
            print(f"    [DOM .vCard extraction error]: {e}")

        # -------------------------------------------------------------
        # 3. LEGACY CARDEKHO TABLE FALLBACK: table.allvariant
        # -------------------------------------------------------------
        rows = None
        for attempt in range(2):
            try:
                self.page.wait_for_selector("table.allvariant tbody tr a", timeout=5000 + attempt * 3000)
                rows = self.page.locator("table.allvariant tbody tr")
                break
            except Exception:
                pass

        using_fallback_table = False
        if rows is None:
            all_tables = self.page.locator("table")
            for t in range(all_tables.count()):
                candidate_rows = all_tables.nth(t).locator("tbody tr")
                if candidate_rows.filter(has=self.page.locator("a[href*='/overview/']")).count() > 0:
                    rows = all_tables.nth(t).locator("tbody tr")
                    using_fallback_table = True
                    break

        if rows is None:
            print(f"    [Fallback failed] No variants found at all for {self.model_name}.")
            self.save_debug_capture("no_table_found")
            return []

        variant_links = []
        try:
            variant_links = rows.evaluate_all("""(rowElements) => {
                const data = [];
                for (const row of rowElements) {
                    const link = row.querySelector("a.pricecolor") || row.querySelector("a[href*='/overview/']");
                    if (!link) continue;
                    
                    const name = link.innerText.trim();
                    let href = link.getAttribute("href");
                    if (!href.startsWith("http")) href = "https://www.cardekho.com" + href;
                    
                    let price = "N/A";
                    const priceCell = row.querySelectorAll("td")[1];
                    if (priceCell) {
                        const txt = priceCell.innerText.trim();
                        price = txt.split("Get On-Road Price")[0].replace("*", "").trim();
                    }
                    
                    const tags = [];
                    const tagEls = row.querySelectorAll("div.topselling, .variantTag");
                    for (const t of tagEls) {
                        const clean = t.innerText.replace("(", "").replace(")", "").trim();
                        if (clean && !tags.includes(clean)) tags.push(clean);
                    }
                    const tagStr = tags.length > 0 ? tags.join(", ") : "Not Available";
                    
                    data.push([name, href, price, tagStr, "Not Available"]);
                }
                return data;
            }""")

            # Enrich tags and waiting period with variant_tags_map
            for v in variant_links:
                clean_k = re.sub(r'[^a-z0-9]', '', v[0].lower())
                url_slug = re.sub(r'[^a-z0-9]', '', v[1].split("/")[-1].replace(".htm", "").lower()) if v[1] else ""
                if v[3] == "Not Available":
                    v[3] = variant_tags_map.get(clean_k, variant_tags_map.get(url_slug, "Not Available"))
                v[4] = variant_waiting_map.get(clean_k, variant_waiting_map.get(url_slug, "Not Available"))
        except Exception as e:
            print(f"    [Variant extraction failed via JS] {e}")

        return variant_links

    def get_features(self, variant_name, url, price, tag, waiting):

        self.page.goto(url, timeout=60000)
        self.page.wait_for_load_state("domcontentloaded")
        self.dismiss_overlays()

        rows_data = []

        try:
            self.page.wait_for_selector("#technicalSpecs h3", timeout=15000)
        except Exception:
            print(f"    [Retry] Tech specs not populated yet for {variant_name}, reloading...")
            self.page.reload(timeout=60000)
            self.page.wait_for_load_state("domcontentloaded")
            self.dismiss_overlays()
            try:
                self.page.wait_for_selector("#technicalSpecs h3", timeout=20000)
            except Exception:
                print(f"    [Fallback failed] No tech specs found for {variant_name}.")
                self.save_debug_capture(f"no_techspecs_{variant_name}")
                return rows_data

        sections = self.page.locator("#technicalSpecs h3")

        for i in range(sections.count()):
            section = sections.nth(i)

            try:
                category = section.inner_text().strip()
            except:
                continue

            table = section.locator("xpath=following-sibling::table[1]")

            if table.count() == 0:
                continue

            rows = table.locator("tbody tr")

            for j in range(rows.count()):
                row = rows.nth(j)

                try:
                    cols = row.locator("td")

                    if cols.count() < 2:
                        continue

                    feature = cols.nth(0).inner_text().strip()
                    value_cell = cols.nth(1)

                    if value_cell.locator("i.icon-check").count() > 0:
                        value = "Yes"
                    elif value_cell.locator("i.icon-deletearrow").count() > 0:
                        value = "No"
                    else:
                        value = value_cell.inner_text().strip()
                        if not value:
                            value = "Not Available"

                    rows_data.append({"category": category, "feature": feature, "value": value})

                except:
                    continue

        return rows_data

    def close(self):
        self.browser.close()
        self.playwright.stop()


# ---------------------------------------
# MAIN PROCESS FUNCTION
# ---------------------------------------

def process_mapping_sql(mapping, v_type):
    for company, models in mapping.items():
        print(f"Scrapping {company} ({v_type})...")

        if isinstance(models, dict):
            model_items = models.items()
        else:
            model_items = [(m, None) for m in models]

        for model, custom_url in model_items:
            print(f"  {model}...")

            # Fast DB check: which variants already have full features in DB?
            existing_variants = set() if FORCE_SCRAPE_ALL else get_existing_scraped_variants(company, model)
            if existing_variants:
                print(f"    [Resume Support] Found {len(existing_variants)} variant(s) already in DB with full features.")

            scraper = FeatureScraper(company, model)
            if custom_url:
                scraper.main_url = custom_url

            try:
                variants = scraper.get_all_variants()
            except Exception as e:
                print(f"    [Failed to load variants for {model}] {e}")
                scraper.save_debug_capture("variants_exception")
                scraper.close()
                continue

            for variant_name, url, price, tag, waiting in variants:
                clean_v_name = variant_name.strip()

                # If already scraped in DB, skip fetching heavy technical specs page
                if not FORCE_SCRAPE_ALL and clean_v_name.upper() in existing_variants:
                    print(f"    [Skip - Already in DB] {variant_name}")
                    quick_update_variant_price_tag(company, model, clean_v_name, price, tag)
                    continue

                print(f"    -> [New / Missing Variant] Scraping specs: {variant_name}")
                try:
                    features = scraper.get_features(variant_name, url, price, tag, waiting)
                    save_to_db_4nf(company, model, variant_name, price, tag, features, v_type, scraper.segment)
                    time.sleep(1)
                except Exception as e:
                    print(f"    [Failed to get features for {variant_name}] {e}")
                    continue

            scraper.close()


if __name__ == "__main__":

    print("Resolving car model URLs from CarDekho's sitemap...\n")
    model_groups = fetch_model_groups()

    print("Resolving ICE (COMPANY_MODELS) car names to URLs...")
    resolved_company_models = build_resolved_mapping(COMPANY_MODELS, model_groups)

    print("\nResolving EV_MODELS car names to URLs...")
    resolved_ev_models = build_resolved_mapping(EV_MODELS, model_groups)

    COOLDOWN_SECONDS = 10
    print(f"\nCooling down for {COOLDOWN_SECONDS}s before scraping starts...")
    time.sleep(COOLDOWN_SECONDS)

    process_mapping_sql(resolved_company_models, "ICE")
    process_mapping_sql(resolved_ev_models, "EV")

    print("\n🎉 All scraping completed!")
