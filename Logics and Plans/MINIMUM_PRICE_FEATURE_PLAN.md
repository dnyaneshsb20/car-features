# Implementation Plan: Minimum Starting Price for Any Feature
## TATA Motors Brand Intelligence Platform — Technical & Functional Specification

---

## 1. Executive Summary & Problem Statement

### 1.1 Business Context
The **"Minimum Starting Price for Feature"** tab is a strategic pricing tool used by TATA Motors product planning, pricing, and competitive intelligence teams. It identifies the absolute lowest price point at which any OEM (TATA, Hyundai, Maruti Suzuki, Kia, Mahindra, etc.) offers a specific automotive feature (e.g., *Panoramic Sunroof*, *360-Degree Camera*, *Ventilated Seats*, *ADAS Level 2*).

### 1.2 Current Limitations (The Problem)
1. **Mandatory Category Dependency**:
   - Currently, a user **must** select a `Category` (e.g., *Comfort & Convenience*, *Safety*, *Exterior*) before the `Feature` dropdown is unlocked.
   - **Pain Point**: Product managers and dealership trainers do not always know which internal category a feature belongs to. For example, is *"360-Degree Camera"* categorized under *Safety*, *Technology*, or *Comfort & Convenience*? Is *"Sunroof"* under *Exterior* or *Comfort*? This creates friction and forces trial-and-error.
2. **Fuel Type Blindness (Petrol vs. Diesel vs. CNG)**:
   - The current backend groups results strictly by `(Company, Model)`.
   - **Pain Point**: Petrol variants are inherently ₹1.5L to ₹2.5L cheaper than Diesel variants. Because the system only picks the single lowest price for a model, **Petrol variants completely erase and hide Diesel & CNG options**.
   - *Example*: In the TATA Nexon, a Sunroof starts at **₹8.52 Lakhs** in Petrol (`Nexon Smart Plus S`), but starts at **₹9.57 Lakhs** in Diesel (`Nexon Smart Plus S Diesel`). Currently, a user comparing diesel SUVs cannot see the Nexon Diesel starting price at all because Petrol overwrites it.
3. **EV vs. ICE Differentiation**:
   - While ICE vehicles have distinct fuel options (Petrol, Diesel, CNG), Electric Vehicles (EV) only have electric powertrains. The UI must cleanly adapt when toggled between ICE and EV modes without displaying redundant or confusing fuel filters.

---

## 2. Core Functional Requirements

| # | Requirement | Specification |
|---|---|---|
| **FR-1** | **Independent Feature Selection** | Allow users to search and select any feature across the entire database without selecting a category first. Category selection will become optional. |
| **FR-2** | **Category Hinting / Sub-Badging** | When searching or viewing features, display the feature's category as a subtle badge/tag (e.g., `Sunroof [Exterior]`, `360 Camera [Safety]`) to maintain context. |
| **FR-3** | **Fuel Type Differentiation (ICE Mode)** | In ICE mode, treat Petrol, Diesel, and CNG variants of the same model as distinct price entities (e.g., `Nexon (Petrol)` vs `Nexon (Diesel)` vs `Nexon (CNG)`). |
| **FR-4** | **Fuel Type Filtering Controls** | Provide filter tabs (`All Fuel Types`, `Petrol`, `Diesel`, `CNG`) allowing users to filter the entire view by fuel preference. |
| **FR-5** | **Smart EV Mode Adaptability** | When `vehicleType === 'EV'`, automatically hide the Fuel Type filter controls and table badges, maintaining a clean, EV-specific interface while retaining independent feature search. |
| **FR-6** | **Enhanced Table & Excel Export** | Add a color-coded `Fuel Type` column to both the on-screen UI tables and the downloadable Excel `.xlsx` report. |

---

## 3. Database & Data Model Analysis

### 3.1 Relational Architecture in `car_scrapping_export.db`
```
┌─────────────┐       ┌────────────┐       ┌────────────────────┐
│   variants  │──────<│ car_models │──────<│     companies      │
└──────┬──────┘       └────────────┘       └────────────────────┘
       │
       │ (1 to N)
       ▼
┌──────────────────┐       ┌────────────┐       ┌────────────────────┐
│ variant_features │──────>│  features  │──────>│ feature_categories │
└──────────────────┘       └────────────┘       └────────────────────┘
```

### 3.2 Fuel Type Representation in SQLite
In `car_scrapping_export.db`:
- **Feature ID `10`** represents `'Fuel Type'` under the `'Fuel & Performance'` category.
- Current database breakdown across variants:
  - **Petrol**: 702 variants
  - **Diesel**: 267 variants
  - **Electric**: 154 variants
  - **CNG**: 127 variants

### 3.3 Optimized SQL Extraction Query
By executing a `LEFT JOIN` on `feature_id = 10`, fuel type can be extracted directly alongside any requested feature in a single high-performance query:

```sql
SELECT 
    c.company_name,
    m.model_name,
    v.variant_name,
    v.price_lakhs,
    vf.feature_value AS value,
    COALESCE(vf_fuel.feature_value, 'Petrol') AS fuel_type
FROM variant_features vf
JOIN variants v ON vf.variant_id = v.variant_id
JOIN car_models m ON v.model_id = m.model_id
JOIN companies c ON m.company_id = c.company_id
JOIN vehicle_types vt ON m.vehicle_type_id = vt.vehicle_type_id
JOIN features f ON vf.feature_id = f.feature_id
LEFT JOIN feature_categories fc ON f.category_id = fc.category_id
LEFT JOIN variant_features vf_fuel ON v.variant_id = vf_fuel.variant_id AND vf_fuel.feature_id = 10
WHERE f.feature_name = :feature_name 
  AND vt.type_name = :vehicle_type
  /* Optional: AND fc.category_name = :category (if selected) */
  /* Optional: AND vf_fuel.feature_value = :fuel_type (if filtered) */
ORDER BY v.price_lakhs ASC;
```

---

## 4. Backend Implementation Plan

### 4.1 Target File: `backend/brand_intelligence_module/MinimumPriceFeature.py`

#### A. New Function: `get_all_features(vehicle_type="ICE")`
* **Purpose**: Retrieves all unique features across all categories so the frontend can populate the feature dropdown immediately on page load.
* **Return Format**:
  ```json
  [
    { "feature": "Sunroof", "category": "Exterior" },
    { "feature": "360 View Camera", "category": "Safety" },
    { "feature": "Ventilated Front Seats", "category": "Comfort & Convenience" }
  ]
  ```

#### B. Update Function: `get_features(category=None, vehicle_type="ICE")`
* Make `category` optional. If `category` is `None` or `"All"`, return all features instead of failing.

#### C. Upgrade Function: `menu4_logic(...)`
* **Signature**:
  ```python
  def menu4_logic(category=None, feature=None, feature_value=None, vehicle_type="ICE", fuel_type="All"):
  ```
* **Grouping Algorithm Upgrade**:
  * **Old Key**: `key = (company, model)`
  * **New Key**: `key = (company, model, fuel_type)`
  * If `fuel_type != "All"`: filter rows before grouping so only variants of the selected fuel type are considered.
  * In the output dictionaries, attach `fuel_type` to every row in `company_min` and `model_min`:
    ```json
    {
      "company": "TATA",
      "model": "Nexon",
      "fuel_type": "Diesel",
      "variant": "Nexon Smart Plus S Diesel",
      "price": "₹ 9.57 Lakhs",
      "num_price": 9.57
    }
    ```

### 4.2 Target File: `backend/brand_intelligence_module/brand_intelligence_main_router.py`

* Update `Menu4Request` Pydantic model:
  ```python
  class Menu4Request(BaseModel):
      category: Optional[str] = None
      feature: str
      feature_value: Optional[str] = None
      vehicle_type: Optional[str] = "ICE"
      fuel_type: Optional[str] = "All"
  ```
* Update router handlers for:
  - `POST /menu4-all-features` or `/first-dropdown` with `type: "all-features"`
  - `POST /search_by_feature` / `menu4_logic` dispatch passing `fuel_type` and optional `category`.

---

## 5. Frontend Implementation Plan

### 5.1 Target File: `For Dynanesh/src/pages/Competitive-Intelligence/BrandIntelligence/MinimumPriceFeature.tsx`
*(and standalone `frontend/src/components/MinimumPriceFeature.tsx`)*

### 5.2 UI Layout & Visual Specifications

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  🏷️ Search by Features                                                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  [ Optional Category Filter ▼ ]   [ 🔍 Select / Search Feature Directly ▼ ]   [ Value ▼]│
│                                                                                        │
│  Fuel Type Filter (ICE Mode Only):                                                     │
│  [ 🔘 All Fuel Types ]   [ 🟢 Petrol ]   [ 🟠 Diesel ]   [ 🔵 CNG ]                    │
│                                                                    [ 🔍 Search Cars ]  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

#### A. Feature Dropdown Behavior
* **On Component Mount**: Immediately fetch all features using `get_all_features()`.
* **Dropdown Enablement**: The feature dropdown is **enabled by default** (no longer disabled waiting for a category).
* **Search / Filter**: User can type into a searchable dropdown or filter by category if they choose.
* If a category is selected, the feature list narrows to that category. If the category is cleared, the feature list expands to all features.

#### B. Fuel Type Selector Tabs (Only in ICE Mode)
* Rendered conditionally: `{vehicleType === "ICE" && ( ... )}`
* Interactive buttons with active pill highlight:
  - `All Fuel Types` (default)
  - `Petrol`
  - `Diesel`
  - `CNG`
* In `EV` mode, these tabs are completely hidden from the DOM to avoid confusion.

#### C. Upgraded Results Tables
* Add a dedicated **Fuel Type** column with stylized color badges:
  - `Petrol`: Soft green pill with dot (`bg-emerald-50 text-emerald-700 border-emerald-200`)
  - `Diesel`: Soft orange pill with dot (`bg-amber-50 text-amber-700 border-amber-200`)
  - `CNG`: Soft blue pill with dot (`bg-sky-50 text-sky-700 border-sky-200`)
  - `Electric`: Soft teal pill with dot (`bg-teal-50 text-teal-700 border-teal-200`)

```
TABLE: Model-Wise Starting Price
┌──────┬───────────────┬────────────┬─────────────┬───────────────────────────┬──────────────┐
│ Rank │ Company       │ Model      │ Fuel Type   │ Lowest Variant            │ Price        │
├──────┼───────────────┼────────────┼─────────────┼───────────────────────────┼──────────────┤
│  1   │ TATA          │ Nexon      │ 🟢 Petrol   │ Nexon Smart Plus S        │ ₹ 8.52 Lakhs │
│  2   │ TATA          │ Nexon      │ 🟠 Diesel   │ Nexon Smart Plus S Diesel │ ₹ 9.57 Lakhs │
│  3   │ TATA          │ Nexon      │ 🔵 CNG      │ Nexon Smart Plus S CNG    │ ₹ 9.57 Lakhs │
│  4   │ HYUNDAI       │ Venue      │ 🟢 Petrol   │ Venue S(O) Plus           │ ₹ 9.99 Lakhs │
│  5   │ HYUNDAI       │ Venue      │ 🟠 Diesel   │ Venue S Plus Diesel       │ ₹ 10.71 Lakhs│
└──────┴───────────────┴────────────┴─────────────┴───────────────────────────┴──────────────┘
```

#### D. Excel Export (`exportToExcel`)
* Update the `.xlsx` export schema to insert the `Fuel Type` column between `Model` and `Variant`:
  - `ws['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 15 }, { wch: 30 }, { wch: 15 }]`
  - Exported headers: `["Company", "Model", "Fuel Type", "Variant", "Price"]`

---

## 6. Real-World Case Studies (Before vs. After)

### Case Study 1: TATA Nexon — "Sunroof" Starting Price
* **Before**:
  * Output: Only `Nexon Smart Plus S (Petrol)` at **₹8.52 Lakhs**.
  * *Flaw*: Diesel and CNG completely disappear. A customer asking for a diesel sunroof car sees nothing for Nexon Diesel.
* **After**:
  * In "All Fuel Types":
    - `Nexon (Petrol)`: ₹8.52 Lakhs (`Smart Plus S`)
    - `Nexon (Diesel)`: ₹9.57 Lakhs (`Smart Plus S Diesel`)
    - `Nexon (CNG)`: ₹9.57 Lakhs (`Smart Plus S CNG`)
  * In "Diesel" filter: Shows `Nexon Smart Plus S Diesel` at ₹9.57 Lakhs competing head-to-head with `Venue S Plus Diesel` at ₹10.71 Lakhs.

### Case Study 2: Hyundai Alcazar — "Panoramic Sunroof"
* **Before**:
  * Output: Only `Alcazar Prestige (Petrol)` at **₹16.81 Lakhs**.
* **After**:
  * `Alcazar (Petrol)`: ₹16.81 Lakhs (`Prestige`)
  * `Alcazar (Diesel)`: ₹17.44 Lakhs (`Corporate Diesel`)

---

## 7. Step-by-Step Implementation Sequence

```
  ┌───────────────────────────────────────────────────────────┐
  │ Step 1: Backend Database & Query Implementation           │
  │   - Add get_all_features() in MinimumPriceFeature.py      │
  │   - Update menu4_logic() with fuel_type LEFT JOIN         │
  └─────────────────────────────┬─────────────────────────────┘
                                │
                                ▼
  ┌───────────────────────────────────────────────────────────┐
  │ Step 2: Router & Schema Updates                           │
  │   - Update Menu4Request in brand_intelligence_main_router │
  │   - Add endpoint support for all-features & fuel_type     │
  └─────────────────────────────┬─────────────────────────────┘
                                │
                                ▼
  ┌───────────────────────────────────────────────────────────┐
  │ Step 3: Frontend UI & State Overhaul                      │
  │   - Update MinimumPriceFeature.tsx in "For Dynanesh"       │
  │   - Enable independent feature picker with category tags  │
  │   - Add Fuel Type filter pills (ICE only)                 │
  │   - Add Fuel Type badges to table and Excel export        │
  └─────────────────────────────┬─────────────────────────────┘
                                │
                                ▼
  ┌───────────────────────────────────────────────────────────┐
  │ Step 4: Verification & Automated Testing                  │
  │   - Validate Petrol/Diesel/CNG price differentiation      │
  │   - Validate EV mode smart adaptability (hidden filters)  │
  │   - Verify Excel export formatting                        │
  └───────────────────────────────────────────────────────────┘
```

---

## 8. Verification & Acceptance Criteria

1. **Category Independence**:
   - [ ] User can open the page, leave Category blank, and select any feature (e.g. *Sunroof*).
   - [ ] Search immediately returns valid results without category-related errors.
2. **Fuel Type Segmentation**:
   - [ ] Searching for *Sunroof* in ICE mode displays separate rows for *Nexon Petrol*, *Nexon Diesel*, and *Nexon CNG*.
   - [ ] Selecting the *Diesel* pill hides all Petrol and CNG models, displaying strictly Diesel variants.
   - [ ] Selecting the *CNG* pill displays strictly CNG variants across OEMs.
3. **EV Mode Verification**:
   - [ ] When the top-level vehicle toggle is switched to **EV**, the Fuel Type filter buttons disappear.
   - [ ] Tables display cleanly without Petrol/Diesel tags.
4. **Data Accuracy**:
   - [ ] Prices match SQLite database records.
   - [ ] Excel download includes the new `Fuel Type` column with correct cell widths.
