# Historical Car Data Scraper

Specialized scraper module designed to scrape specifications, variants, and pricing for **discontinued / older generation car models** (e.g., Hyundai Creta 2020–2024, Kia Seltos 2019–2023, Honda City 2020–2023).

---

## Dual Output Architecture

Every scraped model is saved simultaneously in two places:
1. **SQLite Database** (`historical_cars.db`): Full 4NF relational structure with a dedicated `model_year_range` column.
2. **Excel Workbook** (`Historical_Variant_Features.xlsx`): Formatted matching standard automotive intelligence templates with variant columns and checkmarks (`✔`/`✖`).

---

## 4NF Database Schema

Located at: `Data Scraper/Historical Scraper/historical_cars.db`

* `companies` (`company_id`, `company_name`)
* `segments` (`segment_id`, `segment_name`)
* `vehicle_types` (`vehicle_type_id`, `type_name` e.g., 'ICE', 'EV')
* **`car_models`**:
  * `model_id` (PRIMARY KEY)
  * `company_id` (FOREIGN KEY)
  * `segment_id` (FOREIGN KEY)
  * `vehicle_type_id` (FOREIGN KEY)
  * `model_name` (e.g. `Creta`)
  * **`model_year_range`** (e.g. `2020-2024`) &larr; **Distinguishes historical generations**
  * `full_display_name` (e.g. `Hyundai Creta (2020-2024)`)
  * `is_discontinued` (`1`)
* `variants` (`variant_id`, `model_id`, `variant_name`, `price_lakhs`, `variant_tag`, `variant_url`)
* `feature_categories` (`category_id`, `category_name`)
* `features` (`feature_id`, `category_id`, `feature_name`)
* `variant_features` (`variant_id`, `feature_id`, `feature_value`)

---

## How to Run

Kontihi command-line flag takaychi garaj nahi. Direct file run karu shakta:

```bash
cd "Data Scraper/Historical Scraper"

python main.py
# or
python historical_car_scraper.py
```

### In-Code Configuration (Inside `historical_car_scraper.py`)
File chya top var he settings dilele ahet:
```python
# Set False to scrape ALL variants, True for quick test
TEST_MODE = False

# Variants count when TEST_MODE is True
TEST_VARIANT_LIMIT = 2

# None = scrape all cars in registry, or filter by name e.g. "Creta"
TARGET_MODEL = None
```

---

## How to Add or Remove Cars

[`historical_car_scraper.py`](./historical_car_scraper.py) madhe `COMPANY_MODELS` array dila ahe. Fakt car che naav add kiwa remove kara:

```python
COMPANY_MODELS = {
    "HONDA": [
        "City"
    ],
    "HYUNDAI": [
        "Creta"
    ]
}
```

### Dynamic Live Sitemap + Backup Registry Workflow
1. **Live Sitemap Discovery (Default)**: Scraper direct CarDekho chya live XML sitemap madhe jaun `COMPANY_MODELS` madhil gadyan shodhto (konta hi disk cache JSON file nahi).
2. **Auto Backup**: Shodhlel links fakt `COMPANY_MODELS` chya gadyan sathi [`historical_models_registry.json`](./historical_models_registry.json) madhe `last_scraped` timestamp sobat store hotat.
3. **Fallback Protection**: Jar sitemap network issue kiwa block mule access nahi zala, tarach code backup registry madhil links vaparto!
