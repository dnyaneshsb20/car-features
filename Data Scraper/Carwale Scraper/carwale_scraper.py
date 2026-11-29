"""
CarWale Vehicle Features & Specifications Scraper
==================================================
Scrapes live car variant specifications and features from CarWale (https://www.carwale.com/)
and exports them into an Excel workbook matching the exact structure and styling
of `Variant_Features_ICE.xlsx`.

Model lists and brand classifications are dynamically sourced from `car_models_config.py`.
"""

import os
import sys
import re
import time
import json
import argparse
import unicodedata
import urllib.request
import urllib.error
from typing import Dict, List, Any, Optional, Set, Tuple
from bs4 import BeautifulSoup
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

# Add parent directory for imports
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.append(CURRENT_DIR)

try:
    from car_models_config import ICE_MODELS, LIVE_ICE_MODELS, EV_MODELS, LIVE_EV_MODELS
except ImportError:
    ICE_MODELS = {}
    LIVE_ICE_MODELS = {}
    EV_MODELS = {}
    LIVE_EV_MODELS = {}

try:
    from carwale_db_exporter import CarWaleDBExporter
except ImportError:
    CarWaleDBExporter = None

# User-Agent for requests
HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/124.0.0.0 Safari/537.36'
    ),
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
}

# Brand slug mapping on CarWale
BRAND_SLUG_MAP: Dict[str, str] = {
    "TATA": "tata",
    "HYUNDAI": "hyundai",
    "MARUTI SUZUKI": "maruti-suzuki",
    "RENAULT": "renault",
    "NISSAN": "nissan",
    "TOYOTA": "toyota",
    "KIA": "kia",
    "MAHINDRA": "mahindra",
    "SKODA": "skoda",
    "VOLKSWAGEN": "volkswagen",
    "JEEP": "jeep",
    "MG MOTOR": "mg",
    "HONDA": "honda",
    "CITROEN": "citroen"
}

# Model slug aliases for specific cars known to have distinct slugs on CarWale
MODEL_SLUG_ALIASES: Dict[str, str] = {
    # ICE aliases
    "3XO": "xuv-3xo",
    "XUV300": "xuv300",
    "XUV700": "xuv700",
    "XUV 7XO": "xuv-7xo",
    "Scorpio-N": "scorpio-n",
    "Scorpio Classic": "scorpio-classic",
    "Grand i10 Nios": "grand-i10-nios",
    "i20 N Line": "i20-n-line",
    "Urban Cruiser Taisor": "urban-cruiser-taisor",
    "Urban Cruiser Hyryder": "urban-cruiser-hyryder",
    "Vitara Brezza": "vitara-brezza",
    "Hector Plus": "hector-plus",
    "C5 Aircross": "c5-aircross",
    "Carens Clavis": "carens",
    "Basalt": "basalt-x",
    "Basalt X": "basalt-x",
    "C3": "c3-x",
    "Aircross": "aircross-x",

    # EV aliases
    "Punch.ev": "punch-ev",
    "Punch EV": "punch-ev",
    "Nexon.ev": "nexon-ev",
    "Nexon EV": "nexon-ev",
    "Curvv.ev": "curvv-ev",
    "Curvv EV": "curvv-ev",
    "Tiago.ev": "tiago-ev",
    "Tiago EV": "tiago-ev",
    "Tigor.ev": "tigor-ev",
    "Tigor EV": "tigor-ev",
    "Harrier.ev": "harrier-ev",
    "Sierra.ev": "sierra-ev",
    "ë-C3": "ec3-x",
    "e-C3": "ec3-x",
    "Citroën ë-C3": "ec3-x",
    "Citroen e-C3": "ec3-x",
    "XUV400 EV": "xuv400",
    "XUV400": "xuv400",
    "XUV 3XO EV": "xuv-3xo-ev",
    "ZS EV": "zs-ev",
    "Windsor EV": "windsor-ev",
    "Comet EV": "comet-ev",
    "Atto 3": "atto-3",
    "BE 6": "be-6",
    "XEV 9e": "xev-9e",
    "e Vitara": "e-vitara",
    "Creta Electric": "creta-electric",
}


def sanitize_slug(text: str) -> str:
    """Normalize text into URL slug format."""
    s = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode('utf-8')
    s = s.replace('.ev', '-ev').replace('.EV', '-ev')
    s = s.lower()
    s = re.sub(r'[^a-z0-9\s-]', '', s)
    s = re.sub(r'[\s_]+', '-', s).strip('-')
    return s


def fetch_url(url: str, retries: int = 3, timeout: int = 15) -> Optional[str]:
    """Fetch URL with retries and exponential backoff."""
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode('utf-8', errors='ignore')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
            else:
                return None
        except Exception:
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
            else:
                return None
    return None


class CarWaleScraper:
    def __init__(self, cache_dir: str = ".carwale_cache", delay: float = 0.5):
        self.cache_dir = os.path.join(CURRENT_DIR, cache_dir)
        os.makedirs(self.cache_dir, exist_ok=True)
        self.delay = delay
        self.brand_model_cache: Dict[str, Dict[str, str]] = {}
        self.sitemap_cache: Optional[Dict[str, Set[str]]] = None

    def get_sitemap_models(self) -> Dict[str, Set[str]]:
        """
        Dynamically load CarWale's master model sitemap (cw-model.xml).
        Cached locally for 24 hours to automatically discover any new or renamed models.
        """
        if self.sitemap_cache is not None:
            return self.sitemap_cache

        cache_file = os.path.join(self.cache_dir, "cw_models_sitemap.json")
        if os.path.exists(cache_file):
            try:
                if time.time() - os.path.getmtime(cache_file) < 86400:
                    with open(cache_file, 'r', encoding='utf-8') as f:
                        data = json.load(f)
                        self.sitemap_cache = {k: set(v) for k, v in data.items()}
                        return self.sitemap_cache
            except Exception:
                pass

        url = "https://www.carwale.com/sitemap/cw-model.xml"
        sitemap_data: Dict[str, Set[str]] = {}
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=15) as resp:
                import xml.etree.ElementTree as ET
                xml_content = resp.read().decode('utf-8', errors='ignore')
                root = ET.fromstring(xml_content)
                for elem in root.iter():
                    if elem.tag.endswith('loc') and elem.text:
                        loc = elem.text.strip()
                        m = re.search(r'carwale\.com/(?:hi/)?([a-z0-9-]+)-cars/([a-z0-9-]+)/?$', loc)
                        if m:
                            bslug = m.group(1)
                            mslug = m.group(2)
                            sitemap_data.setdefault(bslug, set()).add(mslug)
            with open(cache_file, 'w', encoding='utf-8') as f:
                json.dump({k: list(v) for k, v in sitemap_data.items()}, f)
        except Exception:
            pass

        self.sitemap_cache = sitemap_data
        return sitemap_data

    def get_brand_available_slugs(self, brand_slug: str) -> Dict[str, str]:
        """Scrape brand listing page to discover all actual live model slugs."""
        if brand_slug in self.brand_model_cache:
            return self.brand_model_cache[brand_slug]

        brand_url = f"https://www.carwale.com/{brand_slug}-cars/"
        html = fetch_url(brand_url)
        mapping: Dict[str, str] = {}
        if html:
            soup = BeautifulSoup(html, 'html.parser')
            prefix = f"/{brand_slug}-cars/"
            for a in soup.find_all('a', href=True):
                href = a['href']
                if href.startswith(prefix) and href.count('/') == 3:
                    slug = href.replace(prefix, '').strip('/')
                    title = a.get_text(strip=True)
                    if slug and slug not in ['news', 'expert-reviews', 'videos', 'images']:
                        mapping[sanitize_slug(title)] = slug
                        mapping[slug] = slug
        self.brand_model_cache[brand_slug] = mapping
        return mapping

    def resolve_model_slug(self, brand_slug: str, model_name: str) -> Optional[str]:
        """
        Production-grade dynamic model slug resolution:
        1. Explicit alias mapping
        2. Live Brand listing page discovery
        3. CarWale Master Sitemap (cw-model.xml)
        4. Direct HEAD request with auto-redirect following
        """
        if model_name in MODEL_SLUG_ALIASES:
            return MODEL_SLUG_ALIASES[model_name]

        simple_slug = sanitize_slug(model_name)
        model_tokens = set(re.findall(r'[a-z0-9]+', simple_slug))

        # 1. Live Brand Page Models
        discovered = self.get_brand_available_slugs(brand_slug)
        if simple_slug in discovered:
            return discovered[simple_slug]

        for k, v in discovered.items():
            candidate_tokens = set(re.findall(r'[a-z0-9]+', k))
            if model_tokens and model_tokens.issubset(candidate_tokens):
                return v

        # 2. CarWale Master Sitemap (cw-model.xml)
        sitemap_models = self.get_sitemap_models().get(brand_slug, set())
        if simple_slug in sitemap_models:
            return simple_slug

        for sm in sitemap_models:
            sm_tokens = set(re.findall(r'[a-z0-9]+', sm))
            if model_tokens and model_tokens.issubset(sm_tokens):
                return sm

        # 3. Direct request with automatic HTTP redirect following
        direct_url = f"https://www.carwale.com/{brand_slug}-cars/{simple_slug}/"
        try:
            req = urllib.request.Request(direct_url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=10) as resp:
                final_url = resp.url
                m = re.search(rf'/{brand_slug}-cars/([^/?#]+)', final_url)
                if m:
                    return m.group(1)
                return simple_slug
        except Exception:
            pass

        return None

    def get_model_versions(self, brand_slug: str, model_slug: str) -> List[Dict[str, Any]]:
        """Fetch all variant versions of a car model from CarWale embedded JSON."""
        url = f"https://www.carwale.com/{brand_slug}-cars/{model_slug}/"
        html = fetch_url(url)
        if not html:
            return []

        soup = BeautifulSoup(html, 'html.parser')
        for s in soup.find_all('script'):
            txt = s.string or s.text or ''
            if len(txt) > 50000 and 'modelPage' in txt:
                try:
                    data = json.loads(txt)
                    if 'modelPage' in data and 'versions' in data['modelPage']:
                        return data['modelPage']['versions']
                except Exception:
                    pass
        return []

    def get_version_specs_and_features(
        self, brand_slug: str, model_slug: str, version_mask: str
    ) -> Dict[str, Dict[str, str]]:
        """
        Scrape specification and feature categories from version page.
        Returns: { category_name: { feature_name: value } }
        """
        cache_key = f"{brand_slug}_{model_slug}_{version_mask}.json"
        cache_file = os.path.join(self.cache_dir, cache_key)
        if os.path.exists(cache_file):
            try:
                with open(cache_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception:
                pass

        url = f"https://www.carwale.com/{brand_slug}-cars/{model_slug}/{version_mask}/"
        html = fetch_url(url)
        if not html:
            return {}

        soup = BeautifulSoup(html, 'html.parser')
        cat_pattern = re.compile(r'^(.*?)\s*\((\d+)\)$')
        categories: Dict[str, Dict[str, str]] = {}

        for span in soup.find_all('span'):
            text = span.get_text(strip=True)
            m = cat_pattern.match(text)
            if not m:
                continue
            cat_name = m.group(1).strip()
            if cat_name in ['User Rating', 'Specifications', 'Features']:
                continue
            if cat_name in categories:
                continue

            # Traverse up to accordion block
            d2 = span.parent.parent.parent if span.parent and span.parent.parent else None
            if not d2:
                continue
            children = list(d2.children)
            if len(children) < 2:
                continue
            content_div = children[1]

            items_dict: Dict[str, str] = {}
            for it in content_div.find_all(attrs={"data-itemid": True}):
                svg = it.find('svg')
                if svg and svg.get('aria-label'):
                    # Feature with boolean / status (Yes/No)
                    label = svg.get('aria-label').strip().lower()
                    val = '✔' if label == 'yes' else ('✖' if label == 'no' else svg.get('aria-label'))
                    name_elem = it.find('span', class_=lambda c: c and 'o-b' in c) or it.find('span')
                    name = name_elem.text.strip() if name_elem else ""
                else:
                    # Specification with label and text/number value (e.g. Fuel Type -> Petrol)
                    strings = list(it.stripped_strings)
                    if len(strings) >= 2:
                        name = strings[0]
                        val = ' '.join(strings[1:])
                    elif len(strings) == 1:
                        name = strings[0]
                        val = '✔'
                    else:
                        name = ""
                        val = ""

                if name:
                    items_dict[name] = val

            if items_dict:
                categories[cat_name] = items_dict

        # Save to cache
        try:
            with open(cache_file, 'w', encoding='utf-8') as f:
                json.dump(categories, f, ensure_ascii=False, indent=2)
        except Exception:
            pass

        return categories

    def scrape_model(self, brand_name: str, model_name: str, max_variants: Optional[int] = None) -> Optional[Dict[str, Any]]:
        """Scrape all variants and features for a given model."""
        brand_slug = BRAND_SLUG_MAP.get(brand_name)
        if not brand_slug:
            print(f"[-] Unknown brand: {brand_name}")
            return None

        model_slug = self.resolve_model_slug(brand_slug, model_name)
        if not model_slug:
            print(f"[-] Could not resolve CarWale URL for {brand_name} {model_name}")
            return None

        print(f"[+] Scraping {brand_name} {model_name} (Slug: {model_slug})...")
        versions = self.get_model_versions(brand_slug, model_slug)
        if not versions:
            print(f"[-] No versions found for {brand_name} {model_name}")
            return None

        print(f"    Found {len(versions)} variants.")
        if max_variants and len(versions) > max_variants:
            versions = versions[:max_variants]
            print(f"    (Preview mode: Scraping first {len(versions)} variants)")
        variants_data: Dict[str, Dict[str, Any]] = {}

        for idx, v in enumerate(versions, start=1):
            vname = v.get('versionName') or v.get('displayName') or f"Variant {idx}"
            vmask = v.get('versionMaskingName')
            price_info = v.get('priceOverview', {})
            price = price_info.get('formattedPrice') or (f"₹ {price_info.get('price'):,}" if price_info.get('price') else "Not Available")

            if not vmask:
                continue

            target_slug = v.get('modelMaskingName') or model_slug
            print(f"    [{idx}/{len(versions)}] Fetching variant: {vname}...")
            specs_features = self.get_version_specs_and_features(brand_slug, target_slug, vmask)
            variants_data[vname] = {
                'price': price,
                'categories': specs_features
            }
            time.sleep(self.delay)

        return {
            'brand': brand_name,
            'model': model_name,
            'variants': variants_data
        }


def save_to_excel(scraped_data: Dict[str, List[Dict[str, Any]]], output_path: str):
    """
    Saves scraped vehicle data into Excel matching `Variant_Features_ICE.xlsx` format.
    `scraped_data` structure:
    {
        "TATA": [model_dict1, model_dict2, ...],
        "HYUNDAI": [...],
        ...
    }
    """
    wb = openpyxl.Workbook()
    # Remove default sheet
    default_sheet = wb.active
    wb.remove(default_sheet)

    # Styles
    header_fill = PatternFill(start_color="1F497D", end_color="1F497D", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    bold_font = Font(name="Calibri", size=11, bold=True)
    regular_font = Font(name="Calibri", size=11)
    center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    left_align = Alignment(horizontal="left", vertical="center")
    thin_border = Border(
        left=Side(style='thin', color='D9D9D9'),
        right=Side(style='thin', color='D9D9D9'),
        top=Side(style='thin', color='D9D9D9'),
        bottom=Side(style='thin', color='D9D9D9')
    )

    for brand_name, models_list in scraped_data.items():
        if not models_list:
            continue

        sheet = wb.create_sheet(title=brand_name[:31])
        current_row = 1

        for model_info in models_list:
            model_name = model_info['model']
            variants = model_info['variants']
            if not variants:
                continue

            variant_names = list(variants.keys())

            # 1. Header row
            header_cells = ['Model Name', 'Feature Category', 'Feature'] + variant_names
            for col_idx, h_text in enumerate(header_cells, start=1):
                cell = sheet.cell(row=current_row, column=col_idx, value=h_text)
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = center_align if col_idx > 3 else left_align
                cell.border = thin_border
            current_row += 1

            # 2. Price row
            sheet.cell(row=current_row, column=1, value=model_name).font = bold_font
            sheet.cell(row=current_row, column=2, value='PRICE').font = bold_font
            sheet.cell(row=current_row, column=3, value='Price').font = bold_font
            for v_idx, vname in enumerate(variant_names, start=4):
                val = variants[vname].get('price', 'Not Available')
                p_cell = sheet.cell(row=current_row, column=v_idx, value=val)
                p_cell.font = bold_font
                p_cell.alignment = center_align
                p_cell.border = thin_border
            current_row += 1

            # 3. Collect all unique categories and features in order
            categories_order: List[str] = []
            features_per_cat: Dict[str, List[str]] = {}

            for vname in variant_names:
                cats = variants[vname].get('categories', {})
                for cat_name, items in cats.items():
                    if cat_name not in categories_order:
                        categories_order.append(cat_name)
                        features_per_cat[cat_name] = []
                    for f_name in items.keys():
                        if f_name not in features_per_cat[cat_name]:
                            features_per_cat[cat_name].append(f_name)

            # 4. Write Feature rows
            for cat_name in categories_order:
                f_list = features_per_cat[cat_name]
                for f_idx, f_name in enumerate(f_list):
                    sheet.cell(row=current_row, column=1, value=model_name).font = regular_font
                    sheet.cell(row=current_row, column=1).border = thin_border

                    # Only show category name in the first row of that category
                    cat_val = cat_name if f_idx == 0 else None
                    cat_cell = sheet.cell(row=current_row, column=2, value=cat_val)
                    if cat_val:
                        cat_cell.font = bold_font
                    cat_cell.border = thin_border

                    f_cell = sheet.cell(row=current_row, column=3, value=f_name)
                    f_cell.font = regular_font
                    f_cell.border = thin_border

                    for v_idx, vname in enumerate(variant_names, start=4):
                        val = variants[vname].get('categories', {}).get(cat_name, {}).get(f_name, '✖')
                        v_cell = sheet.cell(row=current_row, column=v_idx, value=val)
                        v_cell.font = regular_font
                        v_cell.alignment = center_align
                        v_cell.border = thin_border

                    current_row += 1

            # Blank separator row between models on the same brand sheet
            current_row += 1
        sheet.column_dimensions['A'].width = 15
        sheet.column_dimensions['B'].width = 25
        sheet.column_dimensions['C'].width = 35
        for col_letter in [openpyxl.utils.get_column_letter(c) for c in range(4, sheet.max_column + 1)]:
            sheet.column_dimensions[col_letter].width = 22

    # If no sheets were added, create a placeholder
    if not wb.sheetnames:
        wb.create_sheet("Empty")

    try:
        wb.save(output_path)
        print(f"\n[✓] Successfully saved data to: {output_path}")
    except PermissionError:
        fallback_path = output_path.replace(".xlsx", "_updated.xlsx")
        wb.save(fallback_path)
        print(f"\n[!] Notice: '{os.path.basename(output_path)}' is currently open in Excel.")
        print(f"[✓] Saved updated data to fallback file: {fallback_path}")


def run_scrape_for_type(
    v_type: str,
    scraper: CarWaleScraper,
    target_brands: Optional[List[str]] = None,
    selected_models_filter: Optional[List[str]] = None,
    max_variants: Optional[int] = None,
    output_filename: Optional[str] = None,
    no_db: bool = False
):
    """Execute scraping pipeline for a single vehicle type (ICE or EV)."""
    is_ev = (v_type.upper() == "EV")
    default_output = "CarWale_Variant_Features_EV.xlsx" if is_ev else "CarWale_Variant_Features_ICE.xlsx"
    out_file = output_filename if output_filename else default_output

    if is_ev:
        models_source = LIVE_EV_MODELS if LIVE_EV_MODELS else EV_MODELS
    else:
        models_source = LIVE_ICE_MODELS if LIVE_ICE_MODELS else ICE_MODELS

    selected_brands = target_brands if target_brands else list(models_source.keys())
    all_scraped_results: Dict[str, List[Dict[str, Any]]] = {}

    print("\n" + "=" * 65)
    print(f"CARWALE VEHICLE FEATURES SCRAPER ({v_type})")
    print("=" * 65)
    print(f"Vehicle Type: {v_type}")
    print(f"Output File: {out_file}")
    print(f"Database Export: {'Disabled' if no_db else 'Enabled (car_scrapping_export.db)'}")
    print(f"Target Brands ({len(selected_brands)}): {selected_brands}")

    for brand in selected_brands:
        if brand not in models_source:
            continue

        brand_models = models_source[brand]
        all_scraped_results[brand] = []

        for model in sorted(brand_models):
            if selected_models_filter and model.lower() not in selected_models_filter:
                continue

            model_data = scraper.scrape_model(brand, model, max_variants=max_variants)
            if model_data:
                all_scraped_results[brand].append(model_data)

    output_full_path = os.path.join(CURRENT_DIR, out_file)
    save_to_excel(all_scraped_results, output_full_path)

    # Export to SQLite DB
    if not no_db and CarWaleDBExporter:
        print(f"\n[+] Exporting {v_type} scraped data into SQLite database...")
        try:
            exporter = CarWaleDBExporter()
            total_vars = 0
            for brand, models_list in all_scraped_results.items():
                for mdata in models_list:
                    vars_ingested = exporter.export_live_model_data(
                        company_name=brand,
                        model_data=mdata,
                        vehicle_type=v_type
                    )
                    total_vars += vars_ingested
                    print(f"    [DB] {brand} {mdata.get('model')}: {vars_ingested} variants stored.")
            exporter.close()
            print(f"[✓] Database export complete for {v_type}: {total_vars} total variants stored.")
        except Exception as e:
            print(f"[!] Warning: Database export failed: {e}")


def main():
    parser = argparse.ArgumentParser(description="CarWale Variant Features & Specifications Scraper")
    parser.add_argument(
        "--type",
        choices=["ALL", "ICE", "EV"],
        default="ALL",
        help="Vehicle type to scrape: 'ALL' (runs ICE first then EV automatically), 'ICE', or 'EV' (default: ALL)"
    )
    parser.add_argument(
        "--output",
        default=None,
        help="Custom output Excel file path (only used when scraping a single type)"
    )
    parser.add_argument(
        "--brands",
        default=None,
        help="Comma-separated list of brands to scrape (e.g. TATA,HYUNDAI). Defaults to all."
    )
    parser.add_argument(
        "--models",
        default=None,
        help="Comma-separated list of models to scrape (e.g. Punch,Nexon). Defaults to all."
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.5,
        help="Delay in seconds between variant requests (default: 0.5s)"
    )
    parser.add_argument(
        "--max-variants",
        type=int,
        default=None,
        help="Limit number of variants per model (useful for quick testing)"
    )
    parser.add_argument(
        "--no-db",
        action="store_true",
        help="Skip exporting to SQLite database car_scrapping_export.db"
    )
    args = parser.parse_args()

    selected_brands = [b.strip() for b in args.brands.split(",")] if args.brands else None
    selected_models_filter = [m.strip().lower() for m in args.models.split(",")] if args.models else None
    scraper = CarWaleScraper(delay=args.delay)

    run_mode = args.type.upper()
    if run_mode == "ALL":
        # 1. Run ICE
        run_scrape_for_type(
            v_type="ICE",
            scraper=scraper,
            target_brands=selected_brands,
            selected_models_filter=selected_models_filter,
            max_variants=args.max_variants,
            output_filename=None,
            no_db=args.no_db
        )
        # 2. Run EV immediately afterwards
        run_scrape_for_type(
            v_type="EV",
            scraper=scraper,
            target_brands=selected_brands,
            selected_models_filter=selected_models_filter,
            max_variants=args.max_variants,
            output_filename=None,
            no_db=args.no_db
        )
    else:
        run_scrape_for_type(
            v_type=run_mode,
            scraper=scraper,
            target_brands=selected_brands,
            selected_models_filter=selected_models_filter,
            max_variants=args.max_variants,
            output_filename=args.output,
            no_db=args.no_db
        )


if __name__ == "__main__":
    main()
