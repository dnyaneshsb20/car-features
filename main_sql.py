from playwright.sync_api import sync_playwright
import sys
import time
import re
import mysql.connector

# ---------------------------------------
# MODEL & SEGMENT MAPPINGS (Extracted from User Images)
# ---------------------------------------

ICE_SEGMENTS = {
    "Alcazar": "Mid-Size SUV (3-Row)", "Altroz": "Premium Hatchback", "Amaze": "Sub-Compact Sedan",
    "Aura": "Sub-Compact Sedan", "Baleno": "Premium Hatchback", "Brezza": "Sub-Compact SUV",
    "Celerio": "Compact Hatchback", "Compass": "Premium Mid-Size SUV", "Creta": "Compact SUV",
    "Curvv": "Compact SUV", "Duster": "Compact SUV", "Dzire": "Sub-Compact Sedan", "Exter": "Micro SUV",
    "Fronx": "Sub-Compact Crossover", "Glanza": "Premium Hatchback", "Grand i10 Nios": "Compact Hatchback",
    "Grand Vitara": "Compact SUV", "Harrier": "Mid-Size SUV", "Hector Plus": "Mid-Size SUV (3-Row)",
    "i20": "Premium Hatchback", "i20 N Line": "Premium Hatchback", "Kiger": "Sub-Compact SUV",
    "Kushaq": "Compact SUV", "Magnite": "Sub-Compact SUV", "Nexon": "Sub-Compact SUV",
    "Punch": "Micro SUV", "Safari": "Mid-Size SUV (3-Row)", "Scorpio-N": "Mid-Size SUV",
    "Seltos": "Compact SUV", "Sierra": "Mid-Size SUV", "Sonet": "Sub-Compact SUV",
    "Swift": "Compact Hatchback", "Taigun": "Compact SUV", "Tiago": "Compact Hatchback",
    "Tigor": "Sub-Compact Sedan", "Tucson": "Premium Mid-Size SUV", "Urban Cruiser Hyryder": "Compact SUV",
    "Urban Cruiser Taisor": "Sub-Compact Crossover", "Venue": "Sub-Compact SUV", "Victoris": "Sub-Compact SUV",
    "Wagon R": "Compact Hatchback", "XUV 3XO": "Sub-Compact SUV", "3XO": "Sub-Compact SUV", 
    "XUV700": "Mid-Size SUV", "XUV 7XO": "Mid-Size SUV"
}

EV_SEGMENTS = {
    "Punch.ev": "Sub-Compact SUV", "ë-C3": "Sub-compact Hatchback", "Nexon.ev": "Compact SUV",
    "XUV400 EV": "Compact SUV", "ZS EV": "Compact SUV", "XUV 3XO EV": "Compact SUV",
    "Curvv.ev": "Mid SUV", "BE 6": "Mid SUV", "Kona Electric": "Mid SUV",
    "Windsor EV": "Mid SUV", "e Vitara": "Mid SUV", "Creta Electric": "Mid SUV",
    "Tiago.ev": "Mid Hatch", "Comet EV": "Mid Hatch", "Harrier.ev": "High SUV",
    "XEV 9e": "High SUV", "VF7": "High SUV", "Atto 3": "High SUV", "Tigor.ev": "Entry Sedan"
}

# ---------------------------------------
# FULL MODELS LIST (ICE)
# ---------------------------------------

COMPANY_MODELS = {
    "TATA": {
        "Punch": "https://www.cardekho.com/tata/punch",
        "Nexon": "https://www.cardekho.com/tata/nexon",
        "Sierra": "https://www.cardekho.com/tata/sierra",
        "Altroz": "https://www.cardekho.com/tata/altroz",
        "Harrier": "https://www.cardekho.com/tata/harrier",
        "Safari": "https://www.cardekho.com/tata/safari",
        "Tiago": "https://www.cardekho.com/tata/tiago",
        "Tigor": "https://www.cardekho.com/tata/tigor",
        "Curvv": "https://www.cardekho.com/tata/curvv"
    },
    "HYUNDAI": {
        "Exter": "https://www.cardekho.com/hyundai/exter",
        "Venue": "https://www.cardekho.com/hyundai/venue",
        "Creta": "https://www.cardekho.com/hyundai/creta",
        "i20": "https://www.cardekho.com/hyundai/i20",
        "i20 N Line": "https://www.cardekho.com/hyundai/i20-n-line",
        "Tucson": "https://www.cardekho.com/hyundai/tucson",
        "Alcazar": "https://www.cardekho.com/hyundai/alcazar",
        "Grand i10 Nios": "https://www.cardekho.com/hyundai/grand-i10-nios",
        "Aura": "https://www.cardekho.com/hyundai/aura",
    },
    "MARUTI SUZUKI": {
        "Fronx": "https://www.cardekho.com/maruti/fronx",
        "Brezza": "https://www.cardekho.com/maruti/brezza",
        "Grand Vitara": "https://www.cardekho.com/maruti/grand-vitara",
        "Baleno": "https://www.cardekho.com/maruti/baleno",
        "Wagon R": "https://www.cardekho.com/maruti/wagon-r",
        "Celerio": "https://www.cardekho.com/maruti/celerio",
        "Swift": "https://www.cardekho.com/maruti/swift",
        "Dzire": "https://www.cardekho.com/maruti/dzire",
        "Victoris": "https://www.cardekho.com/maruti/victoris",
    },
    "RENAULT": {
        "Kiger": "https://www.cardekho.com/renault/kiger",
        "Duster": "https://www.cardekho.com/renault/duster",
    },
    "NISSAN": {
        "Magnite": "https://www.cardekho.com/nissan/magnite",
    },
    "TOYOTA": {
        "Urban Cruiser Taisor": "https://www.cardekho.com/toyota/taisor",
        "Urban Cruiser Hyryder": "https://www.cardekho.com/toyota/hyryder",
        "Glanza": "https://www.cardekho.com/toyota/glanza",
    },
    "KIA": {
        "Sonet": "https://www.cardekho.com/kia/sonet",
        "Seltos": "https://www.cardekho.com/kia/seltos",
    },
    "MAHINDRA": {
        "3XO": "https://www.cardekho.com/mahindra/xuv-3xo",
        "XUV700": "https://www.cardekho.com/mahindra/xuv700",
        "Scorpio-N": "https://www.cardekho.com/mahindra/scorpio-n",
        "XUV 7XO": "https://www.cardekho.com/mahindra/xuv-7xo",
    },
    "SKODA": {
        "Kushaq": "https://www.cardekho.com/skoda/kushaq",
    },
    "VOLKSWAGEN": {
        "Taigun": "https://www.cardekho.com/volkswagen/taigun",
    },
    "JEEP": {
        "Compass": "https://www.cardekho.com/jeep/compass",
    },
    "MG MOTOR": {
        "Hector Plus": "https://www.cardekho.com/mg/hector-plus",
    },
    "HONDA": {
        "Amaze": "https://www.cardekho.com/honda/amaze",
    }
}

# ---------------------------------------
# FULL MODELS LIST (EV)
# ---------------------------------------

EV_MODELS = {
    "TATA": {
        "Punch.ev": "https://www.cardekho.com/tata/punch-ev",
        "Nexon.ev": "https://www.cardekho.com/tata/nexon-ev",
        "Curvv.ev": "https://www.cardekho.com/tata/curvv-ev",
        "Tiago.ev": "https://www.cardekho.com/tata/tiago-ev",
        "Harrier.ev": "https://www.cardekho.com/tata/harrier-ev",
        "Tigor.ev": "https://www.cardekho.com/tata/tigor-ev",
    },
    "CITROEN": {
        "ë-C3": "https://www.cardekho.com/citroen/ec3",
    },
    "MAHINDRA": {
        "XUV400 EV": "https://www.cardekho.com/mahindra/xuv400-ev",
        "XUV 3XO EV": "https://www.cardekho.com/mahindra/xuv-3xo-ev",
        "BE 6": "https://www.cardekho.com/mahindra/be-6",
        "XEV 9e": "https://www.cardekho.com/mahindra/xev-9e",
    },
    "MG MOTOR": {
        "ZS EV": "https://www.cardekho.com/mg/zs-ev",
        "Windsor EV": "https://www.cardekho.com/mg/windsor-ev",
        "Comet EV": "https://www.cardekho.com/mg/comet-ev",
    },
    "HYUNDAI": {
        # "Kona Electric": "https://www.cardekho.com/hyundai/kona-electric",
        "Creta Electric": "https://www.cardekho.com/hyundai/creta-electric",
    },
    "MARUTI SUZUKI": {
        "e Vitara": "https://www.cardekho.com/maruti/e-vitara",
    },
    "VINFAST": {
        "VF7": "https://www.cardekho.com/vinfast/vf7",
    },
    "BYD": {
        "Atto 3": "https://www.cardekho.com/byd/atto-3",
    }
}

BASE_URL = "https://www.cardekho.com"

# ---------------------------------------
# HELPERS
# ---------------------------------------

def normalize_value(val):
    if not val:
        return "no"
    val_str = str(val).strip()
    val_lower = val_str.lower()
    
    # Standardize common markers
    temp_val = val_lower.replace("✔", "yes").replace("✓", "yes").replace("✖", "no").replace("x", "no")
    
    if temp_val in ["no", "not available", "n", "0"]:
        return "no"
    if temp_val in ["yes", "available", "y", "1", "standard", "s"]:
        return "yes"
    
    return val_str

def slugify(text):
    return text.lower().replace(" ", "-").replace(".", "-")

def parse_price(price_str):
    """Converts '₹ 7.30 Lakh' to 7.30 (Float)"""
    try:
        match = re.search(r"(\d+\.?\d*)", price_str)
        return float(match.group(1)) if match else 0.0
    except:
        return 0.0

def show_loading(message, duration=3):
    for _ in range(duration):
        for dots in [".", "..", "..."]:
            sys.stdout.write(f"\r{message}{dots}   ")
            sys.stdout.flush()
            time.sleep(0.4)

# ---------------------------------------
# SCRAPER CLASS
# ---------------------------------------

class FeatureScraper:
    def __init__(self, company, model_name, custom_url=None):
        self.company = company
        self.model_name = model_name
        if custom_url:
            self.main_url = custom_url
        else:
            company_slug = slugify(company)
            model_slug = slugify(model_name)
            self.main_url = f"{BASE_URL}/{company_slug}/{model_slug}"
            
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(headless=True)
        # Set a realistic user-agent and viewport to bypass bot detection / Cloudflare
        self.page = self.browser.new_page(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800}
        )

    def get_all_variants(self):
        self.page.goto(self.main_url, timeout=60000)
        self.page.wait_for_load_state("domcontentloaded")
        try:
            view_all = self.page.locator("text=View All Variants")
            if view_all.count() > 0:
                view_all.click(force=True)
        except Exception as click_err:
            pass
            
        try:
            # Wait for actual rows to load to prevent race conditions where table shell exists but rows aren't loaded yet
            self.page.wait_for_selector("table.allvariant tbody tr a.pricecolor", timeout=15000)
            self.page.wait_for_timeout(2000) # give it an extra 2 seconds to finish hydration of all rows
        except Exception as e:
            # Print a warning instead of skipping silently, so we know if it was a real timeout/block
            print(f"    [Warning] No variants table loaded for {self.model_name}. (Could be an upcoming model, or loaded too slowly)")
            return []
            
        variant_links = []
        rows = self.page.locator("table.allvariant tbody tr")
        for i in range(rows.count()):
            row = rows.nth(i)
            try:
                link = row.locator("a.pricecolor")
                name = link.inner_text().strip()
                href = link.get_attribute("href")
                full_url = BASE_URL + href
                price_raw = row.locator("td").nth(1).inner_text().strip()
                price_val = parse_price(price_raw)
                tag_list = []
                marketing_tags = row.locator("div.topselling, .variantTag")
                for t_idx in range(marketing_tags.count()):
                    t_text = marketing_tags.nth(t_idx).inner_text().strip().replace("(", "").replace(")", "").strip()
                    if t_text and t_text not in tag_list:
                        tag_list.append(t_text)
                tag = ", ".join(tag_list) if tag_list else "Not Available"
                variant_links.append((name, full_url, price_val, tag))
            except:
                continue
        return variant_links

    def get_features(self, variant_name, url):
        self.page.goto(url, timeout=60000)
        self.page.wait_for_load_state("domcontentloaded")
        rows_data = []
        self.page.wait_for_selector("#technicalSpecs")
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
                        value = "yes"
                    elif value_cell.locator("i.icon-deletearrow").count() > 0:
                        value = "no"
                    else:
                        value = value_cell.inner_text().strip()
                        value = normalize_value(value)
                    
                    rows_data.append({"category": category, "feature": feature, "value": value})
                except:
                    continue
        return rows_data

    def close(self):
        self.browser.close()
        self.playwright.stop()

# ---------------------------------------
# MYSQL HELPER
# ---------------------------------------

def get_db_connection():
    return mysql.connector.connect(
        user='root', password='mysql', host='127.0.0.1', database='car_scrapping'
    )

def save_to_db_4nf(company, model_name, variant_name, price, tag, features, v_type):
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # 1. Company
        cursor.execute("INSERT IGNORE INTO companies (company_name) VALUES (%s)", (company,))
        cursor.execute("SELECT company_id FROM companies WHERE company_name = %s", (company,))
        c_id = cursor.fetchone()[0]

        # 2. Segment
        seg_name = ICE_SEGMENTS.get(model_name) if v_type == 'ICE' else EV_SEGMENTS.get(model_name)
        if not seg_name: seg_name = "Other"
        cursor.execute("INSERT IGNORE INTO segments (segment_name) VALUES (%s)", (seg_name,))
        cursor.execute("SELECT segment_id FROM segments WHERE segment_name = %s", (seg_name,))
        s_id = cursor.fetchone()[0]

        # 3. Vehicle Type
        cursor.execute("SELECT vehicle_type_id FROM vehicle_types WHERE type_name = %s", (v_type,))
        vt_id = cursor.fetchone()[0]

        # 4. Car Model
        cursor.execute(
            "INSERT IGNORE INTO car_models (company_id, segment_id, vehicle_type_id, model_name) VALUES (%s, %s, %s, %s)",
            (c_id, s_id, vt_id, model_name)
        )
        cursor.execute("SELECT model_id FROM car_models WHERE company_id = %s AND model_name = %s", (c_id, model_name))
        m_id = cursor.fetchone()[0]

        # 5. Variant
        cursor.execute(
            """
            INSERT INTO variants (model_id, variant_name, price_lakhs, variant_tag) 
            VALUES (%s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE price_lakhs = VALUES(price_lakhs), variant_tag = VALUES(variant_tag)
            """,
            (m_id, variant_name, price, tag)
        )
        cursor.execute("SELECT variant_id FROM variants WHERE model_id = %s AND variant_name = %s", (m_id, variant_name))
        v_id = cursor.fetchone()[0]

        # 6. Features & Specs
        for f in features:
            cursor.execute("INSERT IGNORE INTO feature_categories (category_name) VALUES (%s)", (f['category'],))
            cursor.execute("SELECT category_id FROM feature_categories WHERE category_name = %s", (f['category'],))
            cat_id = cursor.fetchone()[0]

            cursor.execute("INSERT IGNORE INTO features (category_id, feature_name) VALUES (%s, %s)", (cat_id, f['feature']))
            cursor.execute("SELECT feature_id FROM features WHERE category_id = %s AND feature_name = %s", (cat_id, f['feature']))
            f_id = cursor.fetchone()[0]

            cursor.execute(
                "INSERT INTO variant_features (variant_id, feature_id, feature_value) VALUES (%s, %s, %s) ON DUPLICATE KEY UPDATE feature_value = VALUES(feature_value)",
                (v_id, f_id, f['value'])
            )

        conn.commit()
        print(f"      -> Saved {len(features)} features for {variant_name} ({price} Lakh).")

    except mysql.connector.Error as err:
        print(f"   Database Error: {err}")
        conn.rollback()
    finally:
        cursor.close()
        conn.close()

# ---------------------------------------
# MAIN
# ---------------------------------------

def process_mapping(mapping, v_type):
    for company, models in mapping.items():
        show_loading(f"Scrapping {company} ({v_type})")
        print()
        for model_name, url in models.items():
            print(f" -> Processing: {model_name}")
            scraper = FeatureScraper(company, model_name, custom_url=url)
            try:
                variants = scraper.get_all_variants()
                for v_name, v_url, price, tag in variants:
                    print(f"    - Variant: {v_name}")
                    features = scraper.get_features(v_name, v_url)
                    save_to_db_4nf(company, model_name, v_name, price, tag, features, v_type)
                    time.sleep(0.5)
            except Exception as e:
                print(f"    Error processing {model_name}: {e}")
            scraper.close()

if __name__ == "__main__":
    # The Swift test run is now commented out:
    # TEST_ICE = {"MARUTI SUZUKI": {"Swift": "https://www.cardekho.com/maruti/swift"}}
    # process_mapping(TEST_ICE, "ICE")
    
    # The FULL scrape is now active:
    process_mapping(COMPANY_MODELS, "ICE")
    process_mapping(EV_MODELS, "EV")

    print("\nScraping and 4NF Storage completed successfully!")
