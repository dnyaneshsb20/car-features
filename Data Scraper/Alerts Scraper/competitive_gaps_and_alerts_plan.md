# Architectural Analysis & Implementation Plan: Competitive Gaps and Alerts

---

## A. Feasibility Analysis

### 1. Is the Concept Feasible?
**Yes, 100% feasible and strategically valuable.**

### 2. Strategic Rationale
* **Current "Competitive Gaps" (Backward-Looking / Reactive):**
  Currently, `CompetitiveGap.py` and `CompetitiveGapAlerts.tsx` compare existing Tata models against existing rivals already selling in the market (e.g., Tata Punch vs. Hyundai Exter). It calculates price-to-feature advantages on live variants.
* **New "Upcoming Car Alerts" (Forward-Looking / Proactive):**
  Adding an **Alerts** track brings market forecasting intelligence. For instance, when Hyundai prepares a *Venue Facelift* or Skoda prepares the *Slavia Facelift*, Tata’s product and strategy teams can see what segments are about to face competitive pressure, the estimated price band, and the expected launch timeline.
* **Unified Section ("Competitive Gaps and Alerts"):**
  Grouping them together under a single cohesive tab with two toggle views ([Competitive Gaps] and [Alerts]) provides a complete 360° competitive intelligence cockpit—covering both **current market feature gaps** and **upcoming market threat alerts**—without disturbing any existing code or functionality.

---

## B. System Architecture Overview

```
                                  [ CarDekho Source ]
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
       [ Live Models Scraper ]                      [ Upcoming Cars Scraper ]
     car_scraper_production_mysql.py               upcoming_cars_scraper.py
                    │                                             │
                    │ (1,250 Variants, 163k Specs)                │ (Upcoming models, dates, prices)
                    └──────────────────────┬──────────────────────┘
                                           │
                                           ▼
                     ┌───────────────────────────────────────────┐
                     │           CENTRAL ORCHESTRATOR            │
                     │                 main.py                   │
                     └─────────────────────┬─────────────────────┘
                                           │
                                           ▼
                     ┌───────────────────────────────────────────┐
                     │          SQLITE DATABASE (4NF)            │
                     │         car_scrapping_export.db           │
                     │  ├── companies, segments, vehicle_types   │
                     │  ├── car_models, variants, features       │
                     │  └── [NEW] upcoming_cars                  │
                     │  └── [NEW] upcoming_car_alerts            │
                     └─────────────────────┬─────────────────────┘
                                           │
                                           ▼
                     ┌───────────────────────────────────────────┐
                     │           FASTAPI BACKEND (app.py)        │
                     │  ├── POST /market-alerts (Existing Gaps)  │
                     │  └── [NEW] GET/POST /upcoming-alerts      │
                     └─────────────────────┬─────────────────────┘
                                           │
                                           ▼
                     ┌───────────────────────────────────────────┐
                     │              REACT FRONTEND               │
                     │    [ Competitive Gaps and Alerts Tab ]    │
                     │     ├── (•) Competitive Gaps (Unchanged)  │
                     │     └── ( ) Upcoming Alerts (New View)    │
                     └───────────────────────────────────────────┘
```

---

## C. Scraper Architecture: Separate vs. Unified Scraper

### Recommendation: **A Dedicated `upcoming_cars_scraper.py` File**

Do **not** merge the upcoming-cars logic into `car_scraper_production_mysql.py`. They should remain separate files for the following architectural reasons:

| Evaluation Metric | Existing Production Scraper (`car_scraper_production_mysql.py`) | New Upcoming Cars Scraper (`upcoming_cars_scraper.py`) |
| :--- | :--- | :--- |
| **Target URL Structure** | Model pages (`/tata/punch`) & Variant spec pages (`/overview/...htm`) | Listing page (`/upcomingcars`) & category/brand carousels |
| **Execution Time** | ~1 to 2 hours (processes 1,250+ variants with full DOM hydration) | **~30 to 45 seconds** (processes 50–80 upcoming vehicle cards) |
| **Data Granularity** | 120+ technical specs per variant (4NF relational data) | Model-level forecast: Estimated Price Range, Launch Timeline, Powertrain |
| **Scrape Frequency** | Weekly or monthly (variant prices rarely change daily) | Daily or twice-weekly (launch dates and new reveals change frequently) |
| **Risk & Regression** | High risk if touched (already calibrated and working) | **Zero risk** of breaking current production database scraping |

---

## D. Central `main.py` Orchestrator

A central orchestrator `main.py` placed at the root of `Data Scraper/` is the recommended standard practice.

### Proposed Architecture for `main.py`
Instead of hardcoding a sequential script that always forces a 2-hour scrape, `main.py` will be built with **modular CLI arguments and error isolation**:

```python
# Conceptual Workflow of main.py
def run(mode="all"):
    if mode in ("upcoming", "all"):
        print(">>> Starting Upcoming Cars Scraper...")
        run_upcoming_scraper()  # ~45 seconds
        
    if mode in ("live", "all"):
        print(">>> Starting Production Live Cars Scraper...")
        run_production_scraper() # ~1.5 hours
```

### Key Advantages:
1. **Isolated Execution:** A network timeout or structure change on the upcoming page will not abort the production variant scraper, and vice-versa.
2. **Flexible Scheduling:** You can set a lightweight daily cron for `python main.py --mode=upcoming`, and a weekly cron for `python main.py --mode=live`.
3. **Unified Logging:** Logs both operations into timestamped audit logs.

---

## E. Realistically Available Data Fields (from `cardekho.com/upcomingcars`)

Based on our direct DOM and network inspection of `https://www.cardekho.com/upcomingcars`:

### 1. Directly Available & Reliable Fields
1. **OEM / Manufacturer:** Parsed from car title or parent container (e.g., `Skoda`, `Honda`, `Volvo`, `Tata`).
2. **Model Name:** Clean vehicle name (e.g., `Slavia Facelift`, `Elevate Facelift`, `EX90`).
3. **Model Badge / Tag:** Explicit badges provided on the cards: `Facelift`, `Electric`, `New Generation`, `New Car`.
4. **Expected Price String:** Raw text (e.g., `Rs 10.50 - 18.50 Lakh Estimated`, `Rs 1.20 Cr Estimated`).
5. **Expected Price Range (Normalized):**
   * `expected_price_min` (e.g., `10.50` Lakh)
   * `expected_price_max` (e.g., `18.50` Lakh)
   * `price_unit` (`Lakh` or `Cr`)
6. **Expected Launch Date String:** Raw textual timeline (e.g., `Oct 06, 2026: Expected Launch`, `Nov 2026`, `Mid 2027`).
7. **Expected Launch Date (Parsed):** Standardized ISO date or Month/Year timestamp (`2026-10-06`) for sorting and timeline alerts.
8. **Vehicle Type / Powertrain:** Categorized as `EV` (if badge is `Electric` or powertrain matches) or `ICE`.
9. **Segment / Body Type:** Inferred from CarDekho’s upcoming categories (`SUV`, `Sedan`, `Hatchback`, `MUV`) and mapped directly to existing `segments.segment_name`.
10. **Target Tata Rival:** Mapped using existing `ICE_MAPPING` / `EV_MAPPING` in `CompetitiveGap.py`.
11. **Source Page URL:** Link to detail page (e.g., `https://www.cardekho.com/skoda/slavia-facelift`).
12. **Thumbnail Image URL:** Card image URL for visual rendering in the frontend.

### 2. Fields NOT Obtainable (Must NOT be Promised or Fabricated)
* **Specific Variant List:** Upcoming cars do not have variant breakdowns until launch.
* **Full Technical Specifications:** 120-feature spec sheets do not exist on CarDekho prior to vehicle release.
* **Definite On-Road Pricing:** Only ex-showroom estimates are published.

---

## F. Database Design (Fourth Normal Form - 4NF)

### 1. Golden Rule
**Do NOT modify existing tables** (`companies`, `segments`, `vehicle_types`, `car_models`, `variants`, `features`, `variant_features`). The existing 1,250 variants and 163,446 data points remain untouched.

### 2. Proposed Tables for Upcoming Vehicles & Alerts

To satisfy **4NF**, we isolate independent multi-valued facts and decouple entity state from event history:

#### Table 1: `upcoming_cars` (Current State of Upcoming Vehicles)
Stores the current known state of an upcoming car model.

```sql
CREATE TABLE upcoming_cars (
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
    first_detected_at TEXT NOT NULL,   -- Timestamp when first scraped
    last_updated_at TEXT NOT NULL,     -- Timestamp when last confirmed
    UNIQUE(company_id, model_name, vehicle_type_id),
    FOREIGN KEY (company_id) REFERENCES companies(company_id),
    FOREIGN KEY (segment_id) REFERENCES segments(segment_id),
    FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(vehicle_type_id)
);
```

#### Table 2: `upcoming_car_alerts` (Historical Event & Audit Log)
Stores detected alerts whenever a new car is announced, a launch date slips, or price expectations change.

```sql
CREATE TABLE upcoming_car_alerts (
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
```

---

## G. 4NF Normalization Analysis

A relational schema is in **Fourth Normal Form (4NF)** if and only if:
1. It is in Boyce-Codd Normal Form (BCNF).
2. For every non-trivial multivalued dependency (MVD) $X \twoheadrightarrow Y$, $X$ is a superkey.

### Verification of 4NF in Our Design:
* **No Repeating Groups or Arrays (1NF satisfied):** Price range is split into `expected_price_min` and `expected_price_max` rather than an unnormalized string.
* **No Partial Key Dependencies (2NF satisfied):** Every attribute depends on the full composite natural key `(company_id, model_name, vehicle_type_id)` or surrogate `upcoming_id`.
* **No Transitive Dependencies (3NF/BCNF satisfied):** Company name is referenced via `company_id` (in `companies`), segment via `segment_id`, vehicle type via `vehicle_type_id`.
* **Multivalued Dependency (MVD) Elimination (4NF satisfied):**
  * If we tried to store historical alert events inside `upcoming_cars` (e.g. tracking past launch date revisions while simultaneously tracking past price revisions), we would have had two independent multivalued facts:
    $$\text{upcoming\_id} \twoheadrightarrow \text{launch\_date\_history}$$
    $$\text{upcoming\_id} \twoheadrightarrow \text{price\_history}$$
    Combining these in one table violates 4NF (causes spurious Cartesian product tuples).
  * **Solution:** By decoupling `upcoming_cars` (current entity state) from `upcoming_car_alerts` (point-in-time discrete events), all MVDs are strictly isolated.

---

## H. Alert Detection Logic (Zero Duplicates)

```
                       [ Run Upcoming Scraper ]
                                  │
                                  ▼
                 [ Scrape Car Card from CarDekho ]
            (OEM, ModelName, PriceRange, LaunchDate)
                                  │
                                  ▼
             [ Check DB: company_id + model_name exists? ]
                                  │
                 ┌────────────────┴────────────────┐
                 ▼                                 ▼
               [ NO ]                            [ YES ]
                 │                                 │
                 ▼                                 ▼
         [ 1. INSERT into ]              [ Compare Attributes: ]
         [ upcoming_cars  ]              - Launch date changed?
                 │                       - Price range changed?
                 ▼                       - Status changed?
         [ 2. INSERT into ]                        │
         [ upcoming_alerts]             ┌──────────┴──────────┐
         (Type: NEW_MODEL)              ▼                     ▼
                                     [ YES ]                [ NO ]
                                        │                     │
                                        ▼                     ▼
                               [ UPDATE upcoming_cars ]  [ UPDATE only ]
                               [ INSERT upcoming_alerts] [ last_updated ]
                               (Type: DATE/PRICE_DIFF)   (NO NEW ALERT)
```

### Alert Classification Rules:
1. **`NEW_MODEL` Alert (Severity: Medium/High):** First time this vehicle appears on CarDekho.
2. **`TIMELINE_SHIFT` Alert (Severity: Medium):** When expected launch date moves earlier or is delayed.
3. **`PRICE_REVISION` Alert (Severity: High):** When expected price band is revised by $\ge 5\%$.
4. **`IMMINENT_LAUNCH` Alert (Severity: Critical):** Launch date is within the next 30 days.
5. **`LAUNCHED` Alert (Severity: Info):** When the car appears in our live `car_models` table, its status transitions from `UPCOMING` to `LAUNCHED`.

---

## I. UI/UX Proposal: "Competitive Gaps and Alerts"

### 1. Section Header & Segmented Control
At the top of the existing section (inside `CompetitiveGapAlerts.tsx` or a parent wrapper):

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│  COMPETITIVE GAPS & ALERTS                                  [ Vehicle Type: (•) ICE  ( ) EV ]    │
│  Strategic market analysis and upcoming competitor pipeline intelligence                         │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                  │
│   [ (•) Competitive Gaps (Current Market) ]     [ ( ) Upcoming Market Alerts (New Threat Feed) ] │
│                                                                                                  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2. View 1: "Competitive Gaps" (Existing Functionality)
* Triggered when `(•) Competitive Gaps` is active.
* **100% identical** to the current implementation: filters by Tata Model, Feature Category, and displays feature price gap cards. Zero visual or functional disruption.

### 3. View 2: "Upcoming Market Alerts" (New Functionality)
* Triggered when `(•) Upcoming Market Alerts` is active.
* **Layout Structure:**
  1. **Executive Metric Cards:**
     * **Total Upcoming Competitors** (e.g., `18 Models`)
     * **Immediate Launches (< 30 Days)** (e.g., `3 Imminent Launches`)
     * **Most Pressured Segment** (e.g., `Compact SUV - 5 New Entrants`)
     * **Electric Pipeline** (e.g., `7 EV Threats`)
  2. **Filter & Search Bar:**
     * Dropdown: Filter by Target Tata Model (e.g., `Rival to Nexon`, `Rival to Harrier`, `All`)
     * Dropdown: Filter by Segment (`SUV`, `Sedan`, `Hatchback`)
     * Dropdown: Timeline (`Next 30 Days`, `Q4 2026`, `2027`)
     * Text Search input
  3. **Alert Cards Feed:**
     * **Card Header:** Brand logo/name, Model Name, and Badges (`Facelift`, `Electric`, `Imminent`).
     * **Competitive Impact Banner:** *"Direct threat to: Tata Nexon (Sub-Compact SUV)"*.
     * **Price Comparison:** Expected Ex-Showroom: `₹10.50 L – ₹18.50 L` vs. Current Tata model price band.
     * **Timeline Badge:** `Expected Launch: Oct 06, 2026` with countdown tag (`In 10 days`).
     * **Action:** Direct external link to CarDekho overview / source page.

---

## J. Complete Data Flow

```
1. SCRAPING LAYER:
   CarDekho (/upcomingcars) 
   ──> upcoming_cars_scraper.py extracts card entities, prices, launch dates.

2. PIPELINE & STORAGE LAYER:
   Scraper matches OEM against `companies` table and segment against `segments` table.
   ──> Upserts into SQLite `upcoming_cars`.
   ──> Detects diffs against previous state and appends into `upcoming_car_alerts`.

3. BACKEND API LAYER:
   FastAPI (`backend/app.py`):
   ──> Endpoint `POST /market-alerts` handles existing gap calculation.
   ──> [NEW] Endpoint `GET /upcoming-alerts` serves upcoming models, filters, and alert feeds.

4. FRONTEND PRESENTATION LAYER:
   `CompetitiveGapAlerts.tsx`:
   ──> Radio switch selects between `Competitive Gaps` and `Upcoming Alerts`.
   ──> Renders existing gap logic or new alert feed based on selected mode.
```

---

## K. Step-by-Step Implementation Roadmap

1. **Step 1: Database Migration**
   * Add `upcoming_cars` and `upcoming_car_alerts` tables to `car_scrapping_export.db` with foreign keys and unique constraints (zero changes to existing tables).
2. **Step 2: Upcoming Cars Scraper Engine**
   * Create `Data Scraper/upcoming_cars_scraper.py` using Playwright/HTTP scraping to extract cards, prices, badges, and launch dates from `/upcomingcars`.
   * Implement automated diffing and alert generation logic.
3. **Step 3: Central Orchestrator (`main.py`)**
   * Create `Data Scraper/main.py` allowing execution of `--mode=upcoming`, `--mode=live`, or `--mode=all`.
4. **Step 4: Backend API Integration**
   * Add `/upcoming-alerts` and `/upcoming-cars` endpoints in `backend/app.py` with filtering support (`vehicle_type`, `segment`, `tata_rival`).
5. **Step 5: Frontend UI Development**
   * Update `CompetitiveGapAlerts.tsx` (and `BrandIntelligence.tsx` tab label) to introduce the radio switch:
     * Mode 1: Existing Competitive Gaps view (100% preserved).
     * Mode 2: New Upcoming Competitor Alerts view with metric badges, filters, and threat cards.
6. **Step 6: End-to-End Validation**
   * Verify existing Competitive Gaps tab works with exact previous output.
   * Verify new Upcoming Alerts tab correctly displays scraped upcoming cars and timeline badges.

---

## L. File Architecture & Responsibilities (Frontend, Backend & Scraper)

This section defines the exact files involved in the implementation, their structural purpose, and what each file is responsible for (without including raw code).

```
Project Root
│
├── Data Scraper/
│   ├── car_scraper_production_mysql.py      [Existing - Unchanged] Production live variant scraper
│   ├── upcoming_cars_scraper.py              [New] Dedicated upcoming vehicles scraper & alert generator
│   └── main.py                               [New] Central CLI orchestrator with execution flags
│
├── backend/
│   ├── main.py                               [Production Entrypoint] Master FastAPI app mounting modular routers
│   └── brand_intelligence_module/           [Enterprise Module Package]
│       ├── __init__.py                       Package marker
│       ├── brand_intelligence_main_router.py [APIRouter] Houses all 20+ brand intelligence routes
│       ├── car_scrapping_export.db           SQLite database housing normalized 4NF tables
│       ├── db_utils.py                       Database connection factory
│       ├── CompetitiveGap.py                 Feature-gap computation logic
│       ├── UpcomingCarsService.py            [New] Dedicated service layer for upcoming models & alerts
│       ├── MarketPositioning.py              Comparator backend
│       ├── VariantSimulator.py               Variant simulation logic
│       ├── PricePoint.py                     Price analytics logic
│       ├── FeaturePriceBucket.py             Feature price buckets logic
│       ├── MinimumPriceFeature.py            Minimum price feature logic
│       └── ml_scoring.py                     Lasso/clustering ML scoring engine
│
└── For Dynanesh/src/pages/Competitive-Intelligence/BrandIntelligence/
    ├── BrandIntelligence.tsx                [Modified] Navigation tab bar; updates tab label
    ├── CompetitiveGapAlerts.tsx              [Modified] Parent container; adds the radio/pill toggle switcher
    ├── UpcomingMarketAlerts.tsx              [New] Dedicated view component for upcoming competitor cards & filters
    └── types/upcomingAlerts.ts               [New] TypeScript interface definitions for upcoming cars & alerts
```

---

### 1. Backend Layer Specifications

#### **A. `backend/main.py` [MASTER APPLICATION ENTRYPOINT]**
* **Role:** Production enterprise FastAPI orchestrator that mounts modular sub-service routers and sets up global middleware.
* **What this file contains:**
  1. Root FastAPI application initialization (`title="Brand Intelligence Platform API"`).
  2. Centralized CORS middleware (`CORSMiddleware`) for development and production origins.
  3. Mounts `brand_intelligence_router` without prefix (`app.include_router(brand_intelligence_router)`) for 100% backward compatibility with all current frontend calls.
  4. Health check endpoint (`GET /health`).

#### **B. `backend/brand_intelligence_module/brand_intelligence_main_router.py` [ENTERPRISE MODULE ROUTER]**
* **Role:** Sub-application APIRouter housing all 20 Brand Intelligence endpoints.
* **What this file contains:**
  1. Defines `router = APIRouter()`.
  2. All existing routes (`/first-dropdown`, `/second-dropdown`, `/market-alerts`, `/smart-model-to-model-analyzer`, `/simulate`, `/save`, etc.) are declared on `@router.post` and `@router.get`.
  3. Seamless sibling imports inside `brand_intelligence_module`.

#### **C. `backend/brand_intelligence_module/UpcomingCarsService.py` [NEW SERVICE FILE]**
* **Role:** Dedicated business logic and data access service for upcoming vehicles and market alerts.
* **What this file contains:**
  1. **Executive KPI Calculation (`get_upcoming_summary_metrics`):**
     * Queries total active upcoming vehicles.
     * Computes the count of imminent launches (launching in $\le 30$ days).
     * Calculates segment threat intensity (which segment has the highest incoming competitor count).
     * Counts the EV vs. ICE pipeline distribution.
  2. **Filtered Upcoming Query Engine (`get_upcoming_cars_feed`):**
     * Queries `upcoming_cars` joined with `companies`, `segments`, and `vehicle_types`.
     * Applies dynamic filters: `vehicle_type` (`ICE` or `EV`), `segment_id`, `tata_rival_model`, and `timeline` (`Next 30 Days`, `Current Quarter`, `All`).
     * Associates each upcoming competitor model with Tata’s corresponding model (e.g., mapping an upcoming Hyundai compact SUV as a direct threat to Tata Nexon).
  3. **Alert Audit Log Retriever (`get_recent_alerts`):**
     * Fetches event records from `upcoming_car_alerts` sorted by `created_at DESC` to feed the recent changes notification stream (new models added, dates postponed, prices changed).

---

### 2. Frontend Layer Specifications

#### **A. `BrandIntelligence.tsx` [LIGHT MODIFICATION]**
* **Role:** Master page tab navigation for the Brand Intelligence suite.
* **What this file contains:**
  * Updates the existing tab button label from `"Competitive Gap Alerts"` to `"Competitive Gaps & Alerts"`.
  * Retains the exact same state key (`mode === "gapalerts"`), ensuring zero breakage in URL params or parent state.

#### **B. `CompetitiveGapAlerts.tsx` [MODIFIED - CONTAINER COMPONENT]**
* **Role:** The main container component mounted when the user selects the "Competitive Gaps & Alerts" tab.
* **What this file contains:**
  1. **Sub-Navigation Toggle State:**
     * Manages a local state (`activeSubTab: 'gaps' | 'alerts'`).
     * Displays a clean, modern segmented radio switch / pill bar at the top of the page:
       * Option 1: `(•) Competitive Gaps (Current Market Analysis)`
       * Option 2: `( ) Upcoming Alerts (New Competitor Threat Pipeline)`
  2. **Conditional View Rendering:**
     * **When `activeSubTab === 'gaps'`:** Renders the exact existing Competitive Gaps UI (dropdown filters for Tata Model, Feature Category, Feature, the summary alert banner, and feature gap comparison cards).
     * **When `activeSubTab === 'alerts'`:** Renders the new `<UpcomingMarketAlerts vehicleType={vehicleType} />` component.

#### **C. `UpcomingMarketAlerts.tsx` [NEW COMPONENT]**
* **Role:** Dedicated visual cockpit for upcoming vehicle intelligence and competitor launch alerts.
* **What this file contains:**
  1. **Local State & Data Fetching:**
     * States for `loading`, `error`, `alertsData`, `metrics`, `searchQuery`, `selectedTataModel`, `selectedSegment`, and `selectedTimeline`.
     * Triggers fetch to `/upcoming-alerts` whenever `vehicleType` or filters change.
  2. **Top Metric Cards Section (KPI Badges):**
     * 4 responsive summary cards: Total Upcoming Threats, Imminent Launches (<30 Days), Most Impacted Segment, and EV/ICE Pipeline split.
  3. **Filter & Search Controls:**
     * Dropdowns to filter by impacted Tata model, market segment, launch timeframe, and a search input for car/brand names.
  4. **Threat Alert Cards Feed:**
     * Responsive card grid displaying:
       * OEM logo/name, Model title, and Badges (`Facelift`, `Electric`, `New Generation`).
       * Target Tata Rival Callout: *"Direct Competitor to Tata [ModelName]"*.
       * Price Expectation Band: Estimated ex-showroom price range (`₹X.XX L – ₹Y.YY L`).
       * Expected Launch Date Badge: Formatted launch date with countdown/timeline tag (e.g. `Oct 06, 2026 • Launching Soon`).
       * Direct link to CarDekho source page.

#### **D. `types/upcomingAlerts.ts` [NEW FILE]**
* **Role:** Centralized TypeScript definitions ensuring type safety between backend responses and frontend props.
* **What this file contains:**
  * `UpcomingCar`: Defines shape of upcoming vehicle entity (id, OEM, model, badge, price min/max, launch date, rival Tata model).
  * `UpcomingAlert`: Defines event log shape (alert type, title, diff description, severity, timestamp).
  * `UpcomingMetrics`: Defines KPI statistics shape (total upcoming, imminent count, top segment, etc.).
  * `UpcomingFilterParams`: Defines query parameter shape.

---

### 3. Data Scraper Layer Specifications

#### **A. `Data Scraper/upcoming_cars_scraper.py` [NEW FILE]**
* **Role:** Autonomous scraper dedicated exclusively to collecting upcoming car intelligence from CarDekho and updating the database.
* **What this file contains:**
  1. **Page Extractor:**
     * Loads `https://www.cardekho.com/upcomingcars` using Playwright or HTTP requests.
     * Extracts upcoming car cards, badges (`Facelift`, `Electric`), raw price strings, and launch dates.
  2. **Data Parser & Normalizer:**
     * Normalizes brand names to match the existing `companies` table.
     * Parses price strings into numeric min/max Lakh values.
     * Converts date strings (e.g., `"Oct 06, 2026"`, `"Nov 2026"`) into ISO-compliant date strings.
  3. **Diffing Engine & Alert Generator:**
     * Queries `upcoming_cars` in `car_scrapping_export.db`.
     * If vehicle is new $\rightarrow$ Inserts record and logs a `NEW_MODEL` alert into `upcoming_car_alerts`.
     * If launch date or price changed $\rightarrow$ Updates record and logs a `TIMELINE_SHIFT` or `PRICE_REVISION` alert.
     * If no change $\rightarrow$ Simply updates `last_updated_at` without generating duplicate alerts.

#### **B. `Data Scraper/main.py` [NEW FILE]**
* **Role:** Command-line orchestrator that coordinates both scraping engines.
* **What this file contains:**
  1. CLI argument parser supporting `--mode=upcoming`, `--mode=live`, and `--mode=all`.
  2. Execution runner that executes `upcoming_cars_scraper.py` (fast ~45 sec) and/or `car_scraper_production_mysql.py` (comprehensive ~1.5 hr) with independent exception handling.
  3. Structured terminal status output and summary reporting.

#### **C. `Data Scraper/car_scraper_production_mysql.py` [UNCHANGED]**
* **Role:** Production scraper for live variants and 160k+ technical specs. Remains 100% untouched to guarantee zero regression on existing data.

