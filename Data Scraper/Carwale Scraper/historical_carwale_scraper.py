"""
Historical CarWale Vehicle Features & Specifications Scraper (Prior to Present)
==============================================================================
Scrapes ALL historical generations of a car model STRICTLY PRIOR to the present
live model on CarWale (https://www.carwale.com/), and exports them into an Excel
workbook matching the exact format of `Variant_Features_ICE.xlsx`.

Example for Tata Nexon:
1. Nexon [2017-2020] (Launch generation)
2. Nexon [2020-2023] (First facelift)
(Excludes 2023-Present live model, which is handled by the live scraper).

Output Structure:
- Sheet per Historical Generation: Each older generation gets its own dedicated sheet.
- All Generations (Combined): All historical generations stacked in a single sheet
  matching the layout of `Variant_Features_ICE.xlsx`.
"""

import os
import sys
import re
import time
import json
import argparse
import urllib.request
import urllib.error
from typing import Dict, List, Any, Optional, Set, Tuple
from bs4 import BeautifulSoup
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.append(CURRENT_DIR)

try:
    from car_models_config import ICE_MODELS, EV_MODELS, HISTORICAL_ONLY_MODELS
except ImportError:
    ICE_MODELS = {}
    EV_MODELS = {}
    HISTORICAL_ONLY_MODELS = set()

try:
    from carwale_db_exporter import CarWaleDBExporter
except ImportError:
    CarWaleDBExporter = None

try:
    from carwale_scraper import MODEL_SLUG_ALIASES
except ImportError:
    MODEL_SLUG_ALIASES = {}

HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/124.0.0.0 Safari/537.36'
    ),
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
}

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


def sanitize_slug(text: str) -> str:
    s = text.lower()
    s = re.sub(r'[^a-z0-9\s-]', '', s)
    s = re.sub(r'[\s_]+', '-', s).strip('-')
    return s


def fetch_url(url: str, retries: int = 3, timeout: int = 15) -> Optional[str]:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode('utf-8', errors='ignore')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(1.5 * (attempt + 1))
        except Exception:
            time.sleep(1.5 * (attempt + 1))
    return None


class HistoricalCarWaleScraper:
    def __init__(self, cache_dir: str = ".carwale_cache", delay: float = 0.5):
        self.cache_dir = os.path.join(CURRENT_DIR, cache_dir)
        os.makedirs(self.cache_dir, exist_ok=True)
        self.delay = delay

    def get_model_page_json(self, brand_slug: str, model_slug: str) -> Optional[Dict[str, Any]]:
        url = f"https://www.carwale.com/{brand_slug}-cars/{model_slug}/"
        html = fetch_url(url)
        if not html:
            return None

        soup = BeautifulSoup(html, 'html.parser')
        for s in soup.find_all('script'):
            txt = s.string or s.text or ''
            if len(txt) > 50000 and 'modelPage' in txt:
                try:
                    data = json.loads(txt)
                    if 'modelPage' in data:
                        return data['modelPage']
                except Exception:
                    pass
        return None

    def trace_all_generations(
        self, brand_slug: str, base_model_slug: str, include_current: bool = False
    ) -> List[Dict[str, Any]]:
        """
        Traces all historical generations of a car model strictly before the present
        using CarWale's `replacedModelDetails` chain.
        Returns historical generations sorted in chronological order (oldest to newest).
        """
        generations: List[Dict[str, Any]] = []
        current_slug = base_model_slug
        visited_slugs = set()

        base_mp = self.get_model_page_json(brand_slug, base_model_slug)
        if base_mp and include_current:
            raw_name = base_mp.get('modelDetails', {}).get('modelName') or base_model_slug.capitalize()
            gen_label = f"{raw_name} [Present Live]"
            generations.append({
                'model_name': gen_label,
                'model_slug': base_model_slug,
                'is_current': True
            })

        curr_mp = base_mp
        while current_slug and current_slug not in visited_slugs:
            visited_slugs.add(current_slug)
            if not curr_mp:
                curr_mp = self.get_model_page_json(brand_slug, current_slug)
            if not curr_mp:
                break

            replaced = curr_mp.get('replacedModelDetails')
            if replaced and isinstance(replaced, dict) and replaced.get('modelMaskingName'):
                rep_slug = replaced.get('modelMaskingName')
                rep_name = replaced.get('modelName') or rep_slug
                print(f"    [->] Discovered older generation: {rep_name} (Slug: {rep_slug})")
                generations.append({
                    'model_name': rep_name,
                    'model_slug': rep_slug,
                    'is_current': False
                })
                current_slug = rep_slug
                curr_mp = None
            else:
                break

        # Reverse so that oldest generation comes first (e.g. 2017-2020 -> 2020-2023)
        generations.reverse()
        return generations

    def get_version_specs_and_features(
        self, brand_slug: str, model_slug: str, version_mask: str
    ) -> Dict[str, Dict[str, str]]:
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
                    label = svg.get('aria-label').strip().lower()
                    val = '✔' if label == 'yes' else ('✖' if label == 'no' else svg.get('aria-label'))
                    name_elem = it.find('span', class_=lambda c: c and 'o-b' in c) or it.find('span')
                    name = name_elem.text.strip() if name_elem else ""
                else:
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

        try:
            with open(cache_file, 'w', encoding='utf-8') as f:
                json.dump(categories, f, ensure_ascii=False, indent=2)
        except Exception:
            pass

        return categories

    def scrape_generation(
        self, brand_name: str, gen_name: str, gen_slug: str, max_variants: Optional[int] = None
    ) -> Optional[Dict[str, Any]]:
        brand_slug = BRAND_SLUG_MAP.get(brand_name.upper(), brand_name.lower())
        print(f"\n[+] Scraping {brand_name} {gen_name} (Slug: {gen_slug})...")
        mp = self.get_model_page_json(brand_slug, gen_slug)
        if not mp or 'versions' not in mp:
            print(f"[-] No version data found for {gen_slug}")
            return None

        versions = mp.get('versions', [])
        print(f"    Total variants available on CarWale: {len(versions)}")

        if max_variants:
            versions = versions[:max_variants]
            print(f"    (Preview mode: Scraping first {len(versions)} variants)")

        variants_data: Dict[str, Dict[str, Any]] = {}
        for idx, v in enumerate(versions, start=1):
            vname = v.get('versionName') or v.get('displayName') or f"Variant {idx}"
            vmask = v.get('versionMaskingName')
            price_info = v.get('priceOverview', {})
            price = price_info.get('formattedPrice') or (f"₹ {price_info.get('price'):,}" if price_info.get('price') else "Discontinued")

            if not vmask:
                continue

            print(f"    [{idx}/{len(versions)}] Fetching: {vname}...")
            specs_features = self.get_version_specs_and_features(brand_slug, gen_slug, vmask)
            vurl = f"https://www.carwale.com/{brand_slug}-cars/{gen_slug}/{vmask}/"
            variants_data[vname] = {
                'price': price,
                'url': vurl,
                'categories': specs_features
            }
            time.sleep(self.delay)

        m = re.search(r'\[(\d{4}-\d{4})\]', gen_name)
        year_range = m.group(1) if m else "Historical"
        base_model = re.sub(r'\[.*?\]', '', gen_name).strip()

        return {
            'brand': brand_name,
            'model': gen_name,
            'base_model': base_model,
            'year_range': year_range,
            'full_name': f"{brand_name} {gen_name}",
            'slug': gen_slug,
            'variants': variants_data
        }


def save_lineage_to_excel(generations_data: List[Dict[str, Any]], output_path: str):
    wb = openpyxl.Workbook()
    wb.remove(wb.active)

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

    # 1. Individual Sheet per Generation
    for gen in generations_data:
        model_name = gen['model']
        variants = gen['variants']
        if not variants:
            continue

        sheet_title = re.sub(r'[\\/*?:\[\]]', '', model_name)[:31].strip()
        sheet = wb.create_sheet(title=sheet_title)
        variant_names = list(variants.keys())

        header_cells = ['Model Name', 'Feature Category', 'Feature'] + variant_names
        for col_idx, h_text in enumerate(header_cells, start=1):
            cell = sheet.cell(row=1, column=col_idx, value=h_text)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = center_align if col_idx > 3 else left_align
            cell.border = thin_border

        sheet.cell(row=2, column=1, value=model_name).font = bold_font
        sheet.cell(row=2, column=2, value='PRICE').font = bold_font
        sheet.cell(row=2, column=3, value='Price').font = bold_font
        for v_idx, vname in enumerate(variant_names, start=4):
            val = variants[vname].get('price', 'Discontinued')
            p_cell = sheet.cell(row=2, column=v_idx, value=val)
            p_cell.font = bold_font
            p_cell.alignment = center_align
            p_cell.border = thin_border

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

        current_row = 3
        for cat_name in categories_order:
            f_list = features_per_cat[cat_name]
            for f_idx, f_name in enumerate(f_list):
                sheet.cell(row=current_row, column=1, value=model_name).font = regular_font
                sheet.cell(row=current_row, column=1).border = thin_border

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

        sheet.column_dimensions['A'].width = 20
        sheet.column_dimensions['B'].width = 25
        sheet.column_dimensions['C'].width = 35
        for col_letter in [openpyxl.utils.get_column_letter(c) for c in range(4, sheet.max_column + 1)]:
            sheet.column_dimensions[col_letter].width = 24

    # 2. Combined Sheet ('All Historical Generations')
    comb_sheet = wb.create_sheet(title="All Historical (Combined)", index=0)
    comb_row = 1
    for gen in generations_data:
        model_name = gen['model']
        variants = gen['variants']
        if not variants:
            continue
        variant_names = list(variants.keys())

        header_cells = ['Model Name', 'Feature Category', 'Feature'] + variant_names
        for col_idx, h_text in enumerate(header_cells, start=1):
            cell = comb_sheet.cell(row=comb_row, column=col_idx, value=h_text)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = center_align if col_idx > 3 else left_align
            cell.border = thin_border
        comb_row += 1

        comb_sheet.cell(row=comb_row, column=1, value=model_name).font = bold_font
        comb_sheet.cell(row=comb_row, column=2, value='PRICE').font = bold_font
        comb_sheet.cell(row=comb_row, column=3, value='Price').font = bold_font
        for v_idx, vname in enumerate(variant_names, start=4):
            val = variants[vname].get('price', 'Discontinued')
            p_cell = comb_sheet.cell(row=comb_row, column=v_idx, value=val)
            p_cell.font = bold_font
            p_cell.alignment = center_align
            p_cell.border = thin_border
        comb_row += 1

        categories_order = []
        features_per_cat = {}
        for vname in variant_names:
            cats = variants[vname].get('categories', {})
            for cat_name, items in cats.items():
                if cat_name not in categories_order:
                    categories_order.append(cat_name)
                    features_per_cat[cat_name] = []
                for f_name in items.keys():
                    if f_name not in features_per_cat[cat_name]:
                        features_per_cat[cat_name].append(f_name)

        for cat_name in categories_order:
            f_list = features_per_cat[cat_name]
            for f_idx, f_name in enumerate(f_list):
                comb_sheet.cell(row=comb_row, column=1, value=model_name).font = regular_font
                comb_sheet.cell(row=comb_row, column=1).border = thin_border

                cat_val = cat_name if f_idx == 0 else None
                cat_cell = comb_sheet.cell(row=comb_row, column=2, value=cat_val)
                if cat_val:
                    cat_cell.font = bold_font
                cat_cell.border = thin_border

                f_cell = comb_sheet.cell(row=comb_row, column=3, value=f_name)
                f_cell.font = regular_font
                f_cell.border = thin_border

                for v_idx, vname in enumerate(variant_names, start=4):
                    val = variants[vname].get('categories', {}).get(cat_name, {}).get(f_name, '✖')
                    v_cell = comb_sheet.cell(row=comb_row, column=v_idx, value=val)
                    v_cell.font = regular_font
                    v_cell.alignment = center_align
                    v_cell.border = thin_border

                comb_row += 1

    comb_sheet.column_dimensions['A'].width = 22
    comb_sheet.column_dimensions['B'].width = 25
    comb_sheet.column_dimensions['C'].width = 35
    for col_letter in [openpyxl.utils.get_column_letter(c) for c in range(4, comb_sheet.max_column + 1)]:
        comb_sheet.column_dimensions[col_letter].width = 24

    try:
        wb.save(output_path)
        print(f"\n[✓] Successfully saved historical generations data to: {output_path}")
    except PermissionError:
        base, ext = os.path.splitext(output_path)
        fallback_path = f"{base}_updated{ext}"
        wb.save(fallback_path)
        print(f"\n[!] Notice: '{output_path}' is open in Excel and locked.")
        print(f"[✓] Saved successfully to fallback file: {fallback_path}")


def run_historical_scrape_for_type(
    v_type: str,
    scraper: HistoricalCarWaleScraper,
    target_brand: Optional[str] = None,
    target_model: Optional[str] = None,
    max_variants: Optional[int] = None,
    include_current: bool = False,
    output_filename: Optional[str] = None,
    no_db: bool = False
):
    """Execute historical generations scraping pipeline for a single vehicle type (ICE or EV)."""
    config_models = EV_MODELS if v_type.upper() == "EV" else ICE_MODELS
    default_output = f"Historical_CarWale_{v_type.upper()}.xlsx"
    out_file = output_filename if output_filename else default_output

    print("\n" + "=" * 65)
    print(f"HISTORICAL CARWALE GENERATIONS SCRAPER ({v_type.upper()})")
    print("=" * 65)
    print(f"Vehicle Type: {v_type.upper()}")
    print(f"Output File: {out_file}")
    print(f"Database Export: {'Disabled' if no_db else 'Enabled (car_scrapping_export.db)'}")

    # Build target list: [(brand, model)]
    targets = []
    if target_brand and target_model:
        targets.append((target_brand.upper(), target_model))
    elif target_model:
        found = False
        for b, m_set in config_models.items():
            for m in m_set:
                if m.lower() == target_model.lower():
                    targets.append((b, m))
                    found = True
                    break
            if found:
                break
        if not found:
            targets.append((target_brand.upper() if target_brand else "TATA", target_model))
    else:
        for b, m_set in config_models.items():
            if target_brand and b.upper() != target_brand.upper():
                continue
            for m in sorted(m_set):
                targets.append((b, m))

    print(f"Models configured to process ({len(targets)}):")
    for b, m in targets:
        print(f"  - [{b}] {m}")

    scraped_generations = []
    for brand, model in targets:
        brand_slug = BRAND_SLUG_MAP.get(brand.upper(), brand.lower())
        raw_clean = model.replace('.ev', '-ev').replace('.EV', '-ev').strip().lower()
        clean_model = MODEL_SLUG_ALIASES.get(model, raw_clean)
        gens = scraper.trace_all_generations(
            brand_slug, clean_model, include_current=include_current
        )
        if not gens:
            print(f"[-] No historical generations found for {brand} {model}")
            continue

        print(f"\n[+] {brand} {model} -> Found {len(gens)} historical generations:")
        for i, g in enumerate(gens, 1):
            print(f"    {i}. {g['model_name']} (Slug: {g['model_slug']})")

        for gen in gens:
            gen_data = scraper.scrape_generation(
                brand_name=brand.upper(),
                gen_name=gen['model_name'],
                gen_slug=gen['model_slug'],
                max_variants=max_variants
            )
            if gen_data:
                scraped_generations.append(gen_data)

    output_full_path = os.path.join(CURRENT_DIR, out_file)
    save_lineage_to_excel(scraped_generations, output_full_path)

    # Export to SQLite DB
    if not no_db and CarWaleDBExporter and scraped_generations:
        print(f"\n[+] Exporting {v_type.upper()} historical generations into SQLite database...")
        try:
            exporter = CarWaleDBExporter()
            total_vars = 0
            for gen_data in scraped_generations:
                b_name = gen_data.get('brand', 'TATA')
                base_model = gen_data.get('base_model') or gen_data.get('model', '').split('[')[0].strip()
                cnt = exporter.export_historical_generation_data(
                    company_name=b_name,
                    base_model_name=base_model,
                    generation_data=gen_data,
                    vehicle_type=v_type.upper()
                )
                total_vars += cnt
                print(f"    [DB] {b_name} {gen_data.get('model')}: {cnt} variants stored.")
            exporter.close()
            print(f"[✓] Database export complete for {v_type.upper()}: {total_vars} total historical variants stored.")
        except Exception as e:
            print(f"[!] Warning: Database export failed: {e}")


def main():
    parser = argparse.ArgumentParser(description="Historical CarWale Generations Scraper (Prior to Present)")
    parser.add_argument(
        "--type",
        choices=["ALL", "ICE", "EV"],
        default="ALL",
        help="Vehicle type: 'ALL' (runs ICE first then EV automatically), 'ICE', or 'EV' (default: ALL)"
    )
    parser.add_argument("--brand", default=None, help="Brand name (optional, defaults to config)")
    parser.add_argument("--model", default=None, help="Specific model name or slug (optional, defaults to config list)")
    parser.add_argument(
        "--output",
        default=None,
        help="Custom output Excel file path (only used when scraping a single type)"
    )
    parser.add_argument(
        "--include-current",
        action="store_true",
        help="Also include the current live model (default: False, only historical generations prior to present)"
    )
    parser.add_argument(
        "--max-variants",
        type=int,
        default=None,
        help="Limit number of variants per generation (useful for testing)"
    )
    parser.add_argument(
        "--no-db",
        action="store_true",
        help="Skip exporting to SQLite database car_scrapping_export.db"
    )
    parser.add_argument("--delay", type=float, default=0.5, help="Delay between requests (default: 0.5s)")
    args = parser.parse_args()

    scraper = HistoricalCarWaleScraper(delay=args.delay)
    run_mode = args.type.upper()

    if run_mode == "ALL":
        # 1. Run ICE
        run_historical_scrape_for_type(
            v_type="ICE",
            scraper=scraper,
            target_brand=args.brand,
            target_model=args.model,
            max_variants=args.max_variants,
            include_current=args.include_current,
            output_filename=None,
            no_db=args.no_db
        )
        # 2. Run EV immediately afterwards
        run_historical_scrape_for_type(
            v_type="EV",
            scraper=scraper,
            target_brand=args.brand,
            target_model=args.model,
            max_variants=args.max_variants,
            include_current=args.include_current,
            output_filename=None,
            no_db=args.no_db
        )
    else:
        run_historical_scrape_for_type(
            v_type=run_mode,
            scraper=scraper,
            target_brand=args.brand,
            target_model=args.model,
            max_variants=args.max_variants,
            include_current=args.include_current,
            output_filename=args.output,
            no_db=args.no_db
        )


if __name__ == "__main__":
    main()
