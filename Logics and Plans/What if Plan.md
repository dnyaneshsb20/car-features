# WHAT-IF VARIANT SIMULATOR & PLANNER
## Full Implementation Plan — TATA Motors Internal Dashboard

---

## GROUND RULES FOR THE AI IMPLEMENTING THIS PLAN

- Read this plan fully before writing a single line of code.
- Every frontend file must be created in `.tsx` format — no `.js`, no `.jsx` anywhere.
- Every backend file must be in `.py` format.
- Frontend tech stack: React + Vite + Tailwind CSS v4 + TypeScript.
- Backend tech stack: Python + FastAPI + SQLAlchemy + PostgreSQL.
- All styling is done exclusively with Tailwind CSS utility classes. Do NOT write custom CSS files or CSS modules. Do NOT hardcode hex color values inline — use Tailwind's named utility classes only.
- All icons come from the `react-icons` library, specifically the `fa` subpackage (`react-icons/fa`). No emojis anywhere.
- Charts use the `recharts` library.
- The site is in white mode (light theme only).
- This is a new tab being added to an existing site. Match the existing site's Tailwind config color tokens, spacing scale, and component conventions at all times.

---

## 1. TECH STACK REFERENCE

| Layer | Technology |
|---|---|
| Frontend Framework | React + Vite + TypeScript |
| Styling | Tailwind CSS v4 |
| Icons | react-icons (fa subpackage) |
| Charts | recharts |
| HTTP Client | axios (global instance from `src/services/api.tsx`) |
| State Management | React `useState` + `useReducer` (or existing Redux/Context if project uses one) |
| Backend | Python + FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Migrations | Alembic |
| Schema Validation | Pydantic |

---

## 2. FULL FOLDER STRUCTURE

Every file listed here must be created. Frontend files are `.tsx`. Backend files are `.py`.

```
project-root/
│
├── frontend/
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       │
│       ├── components/                        ← Shared site-wide components
│       │   ├── ui/
│       │   │   ├── Button.tsx
│       │   │   ├── Input.tsx
│       │   │   ├── Select.tsx
│       │   │   ├── Modal.tsx
│       │   │   ├── Badge.tsx
│       │   │   ├── Card.tsx
│       │   │   ├── Table.tsx
│       │   │   └── Toast.tsx
│       │   └── layout/
│       │       ├── Navbar.tsx
│       │       ├── Sidebar.tsx
│       │       └── TabLayout.tsx
│       │
│       ├── pages/
│       │   └── VariantSimulator/              ← ENTIRE NEW TAB LIVES HERE
│       │       ├── index.tsx                  ← Main tab entry point
│       │       │
│       │       ├── components/
│       │       │   ├── SimulatorHeader.tsx
│       │       │   ├── SimulatorConfigurator.tsx
│       │       │   ├── BaseModelSelector.tsx
│       │       │   ├── FeatureConfigurator.tsx
│       │       │   ├── FeatureItem.tsx
│       │       │   ├── PriceInput.tsx
│       │       │   ├── VariantNamer.tsx
│       │       │   ├── SimulatorResults.tsx
│       │       │   ├── ResultsPlaceholder.tsx
│       │       │   ├── ScoreCard.tsx
│       │       │   ├── CompetitorComparison.tsx
│       │       │   ├── MarketProjection.tsx
│       │       │   ├── PlannerInsights.tsx
│       │       │   └── SavedSimulations.tsx
│       │       │
│       │       ├── hooks/
│       │       │   ├── useSimulator.tsx
│       │       │   └── useSavedSimulations.tsx
│       │       │
│       │       ├── services/
│       │       │   └── simulatorService.tsx
│       │       │
│       │       ├── utils/
│       │       │   ├── scoring.tsx
│       │       │   └── formatters.tsx
│       │       │
│       │       ├── constants/
│       │       │   ├── features.tsx
│       │       │   └── models.tsx
│       │       │
│       │       └── types/
│       │           └── simulator.types.tsx
│       │
│       ├── hooks/
│       │   └── useApi.tsx
│       │
│       ├── services/
│       │   └── api.tsx                        ← Global axios base instance
│       │
│       ├── types/
│       │   └── index.tsx
│       │
│       ├── context/
│       │   └── AppContext.tsx
│       │
│       └── utils/
│           └── helpers.tsx
│
└── backend/
    ├── main.py                                ← FastAPI app entry point
    ├── requirements.txt
    ├── .env
    │
    ├── alembic/
    │   ├── env.py
    │   ├── alembic.ini
    │   └── versions/
    │
    └── app/
        ├── __init__.py
        ├── config.py
        ├── database.py
        │
        ├── models/
        │   ├── __init__.py
        │   ├── model.py
        │   ├── feature.py
        │   ├── competitor.py
        │   ├── segment_config.py
        │   └── simulation.py
        │
        ├── schemas/
        │   ├── __init__.py
        │   ├── model.py
        │   ├── feature.py
        │   ├── competitor.py
        │   └── simulation.py
        │
        ├── routers/
        │   ├── __init__.py
        │   ├── models.py
        │   ├── features.py
        │   ├── competitors.py
        │   └── simulations.py
        │
        ├── services/
        │   ├── __init__.py
        │   ├── scoring_service.py
        │   └── recommendation_service.py
        │
        ├── crud/
        │   ├── __init__.py
        │   ├── crud_model.py
        │   ├── crud_feature.py
        │   ├── crud_competitor.py
        │   └── crud_simulation.py
        │
        └── seed/
            ├── __init__.py
            └── seed_data.py
```

---

## 3. TYPESCRIPT INTERFACES
**File:** `frontend/src/pages/VariantSimulator/types/simulator.types.tsx`

All TypeScript interfaces for this entire tab are defined here. Every component, hook, service, and utility in this tab imports its types from this single file only.

```ts
// ─── MODEL ───────────────────────────────────────────────────────────────────
export interface TataModel {
  id: string;
  name: string;
  slug: string;
  segment: string;
  priceMin: number;
  priceMax: number;
  existingVariantsCount: number;
}

// ─── FEATURE ─────────────────────────────────────────────────────────────────
export type FeatureCategory =
  | 'EXTERIOR'
  | 'SAFETY'
  | 'INFOTAINMENT'
  | 'COMFORT'
  | 'POWERTRAIN';

export interface Feature {
  id: string;
  name: string;
  category: FeatureCategory;
  scoreWeight: number;
  costAddition: number;    // in rupees e.g. 15000
  description: string;
}

export interface FeaturesByCategory {
  EXTERIOR: Feature[];
  SAFETY: Feature[];
  INFOTAINMENT: Feature[];
  COMFORT: Feature[];
  POWERTRAIN: Feature[];
}

// ─── COMPETITOR ──────────────────────────────────────────────────────────────
export interface Competitor {
  id: string;
  name: string;
  brand: string;
  price: number;
  baseScore: number;
  marketShare: number;
  monthlySales: number;
}

export interface CompetitorResult {
  id: string;
  name: string;
  brand: string;
  price: number;
  score: number;
  delta: number;    // positive = you score higher, negative = they score higher
  youWin: boolean;
}

// ─── SCORE BREAKDOWN ─────────────────────────────────────────────────────────
export interface ScoreBreakdown {
  featureScore: number;       // max 40
  priceScore: number;         // max 30
  segmentFitScore: number;    // max 20
  uniquenessScore: number;    // max 10
}

// ─── MARKET PROJECTION ───────────────────────────────────────────────────────
export type CompetitiveAdvantage = 'Strong' | 'Moderate' | 'Neutral' | 'Weak';

export interface MarketProjectionData {
  shareGain: number;
  projectedMonthlySales: number;
  competitiveAdvantage: CompetitiveAdvantage;
  monthlyProjection: number[];                    // 12 values, one per month
  topCompetitorName: string;
  topCompetitorMonthlyProjection: number[];       // 12 values
}

// ─── RECOMMENDATION ──────────────────────────────────────────────────────────
export type RecommendationType = 'success' | 'warning' | 'info';

export interface Recommendation {
  type: RecommendationType;
  message: string;
}

// ─── FULL SIMULATION RESULT ──────────────────────────────────────────────────
export interface SimulationResult {
  variantName: string;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  competitors: CompetitorResult[];
  marketProjection: MarketProjectionData;
  recommendations: Recommendation[];
}

// ─── SAVED SIMULATION ────────────────────────────────────────────────────────
export interface SavedSimulation {
  id: string;
  variantName: string;
  baseModelName: string;
  baseModelId: string;
  featuresCount: number;
  selectedFeatureIds: string[];
  targetPrice: number;
  score: number;
  createdAt: string;
  simulationResult: SimulationResult;
}

// ─── SIMULATOR STATE ─────────────────────────────────────────────────────────
export interface SimulatorState {
  selectedModel: TataModel | null;
  availableFeatures: FeaturesByCategory | null;
  selectedFeatureIds: string[];
  targetPrice: string;
  variantName: string;
  isLoadingModels: boolean;
  isLoadingFeatures: boolean;
  isSimulating: boolean;
  modelsError: string | null;
  featuresError: string | null;
  simulationError: string | null;
  simulationResult: SimulationResult | null;
}

// ─── API PAYLOADS ─────────────────────────────────────────────────────────────
export interface SimulatePayload {
  baseModelId: string;
  selectedFeatureIds: string[];
  targetPrice: number;
  variantName: string;
}

export interface SaveSimulationPayload {
  variantName: string;
  baseModelId: string;
  selectedFeatureIds: string[];
  targetPrice: number;
  simulationResult: SimulationResult;
}
```

---

## 4. PAGE LAYOUT

```
┌──────────────────────────────────────────────────────────────────────┐
│  SIMULATOR HEADER  (full width)                                      │
│  [FaFlask] Variant Simulator & Planner   [History btn] [Export btn] │
├────────────────────────────┬─────────────────────────────────────────┤
│                            │                                         │
│  LEFT PANEL                │  RIGHT PANEL                            │
│  THE CONFIGURATOR          │  LIVE RESULTS                           │
│  40% width on desktop      │  60% width on desktop                   │
│                            │                                         │
│  Step 1 — Base Model       │  Before simulation:                     │
│  Step 2 — Features         │    Empty placeholder                    │
│  Step 3 — Target Price     │                                         │
│  Step 4 — Variant Name     │  After simulation runs:                 │
│                            │    1. Score Card                        │
│  [RUN SIMULATION btn]      │    2. Competitor Comparison             │
│                            │    3. Market Projection                 │
│                            │    4. Planner Insights                  │
│                            │                                         │
├────────────────────────────┴─────────────────────────────────────────┤
│  SAVED SIMULATIONS  (full width, below both panels)                  │
│  Table of saved simulations with Load and Delete actions             │
└──────────────────────────────────────────────────────────────────────┘
```

**Responsive breakpoints using Tailwind:**
- Desktop `lg` (≥ 1024px): `flex flex-row` — left `w-2/5`, right `w-3/5`
- Tablet `md` (768px – 1023px): `flex flex-col` — both panels full width stacked
- Mobile (< 768px): `flex flex-col` — single column, all sections stacked

---

## 5. COMPONENT SPECS

---

### 5.1 MAIN ENTRY POINT
**File:** `frontend/src/pages/VariantSimulator/index.tsx`

- Root component for the entire tab.
- Initialises `useSimulator()` and `useSavedSimulations()` hooks at this level.
- Passes all state values and handler functions as props to child components.
- Renders in this order: `SimulatorHeader` → two-panel flex row (`SimulatorConfigurator` + `SimulatorResults`) → `SavedSimulations`.
- Outer wrapper Tailwind: `min-h-screen bg-white p-6 flex flex-col gap-6`.

---

### 5.2 SIMULATOR HEADER
**File:** `frontend/src/pages/VariantSimulator/components/SimulatorHeader.tsx`

**Layout Tailwind:** `flex items-center justify-between pb-5 border-b border-gray-200`

**Left side** (`flex items-center gap-3`):
- Icon `FaFlask` — `text-2xl text-blue-700`
- Title `<h1>` — `text-2xl font-bold text-gray-800` — text: "Variant Simulator & Planner"
- Subtitle `<p>` — `text-sm text-gray-500 mt-1` — text: "Design a virtual variant and test it against the competition before it goes to production."

**Right side** (`flex items-center gap-3`):
- Button "My Saved Simulations" — outline/secondary button style — icon `FaHistory` left of text — `onClick` scrolls page to the Saved Simulations section
- Button "Export Report" — outline/secondary button style — icon `FaFileDownload` left of text — disabled (`opacity-50 cursor-not-allowed pointer-events-none`) when `hasResult` prop is `false` — enabled and triggers `onExport()` when `hasResult` is `true`

**Props:**
```ts
interface SimulatorHeaderProps {
  hasResult: boolean;
  onExport: () => void;
}
```

---

### 5.3 LEFT PANEL — SIMULATOR CONFIGURATOR
**File:** `frontend/src/pages/VariantSimulator/components/SimulatorConfigurator.tsx`

**Tailwind:** `bg-white rounded-xl shadow-md p-6 flex flex-col gap-6 w-full lg:w-2/5`

Wrapper component. Renders Steps 1–4 and the Run Simulation button stacked vertically. Receives all simulator state and handlers as props and passes them into the correct child components.

**Step header pattern (used in all 4 steps):**
`flex items-center gap-2 mb-3`
- Number badge: `<span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">`
- Step icon from `react-icons/fa`
- Step label: `<span className="font-semibold text-gray-700 text-sm">`

**Disabled state for Steps 2, 3, 4:**
When `selectedModel === null`, wrap Steps 2–4 in a `<div className="opacity-40 pointer-events-none">`. Remove these classes once `selectedModel` is not null.

---

### 5.4 BASE MODEL SELECTOR
**File:** `frontend/src/pages/VariantSimulator/components/BaseModelSelector.tsx`

**Step header:**
- Badge: "1" | Icon: `FaCar` | Label: "Select Base TATA Model"

**Dropdown:**
- Full-width `<select>` — Tailwind: `w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500`
- Default option: "— Select a Model —" (disabled, value="")
- Options populated from `modelsList` prop
- `onChange` calls `onModelSelect(e.target.value)`

**Model info card** (renders only when `selectedModel !== null`):
- Tailwind: `mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2`
- Icon `FaInfoCircle` — `text-blue-500 mt-0.5 flex-shrink-0 text-sm`
- Text block showing (all in one `<div className="text-sm">`):
  - Model name: `font-semibold text-blue-800`
  - Segment, price range, existing variants count: `text-blue-600`
  - Example: **Tata Nexon** | Compact SUV | ₹7.99L – ₹16.99L | 5 existing variants

**Props:**
```ts
interface BaseModelSelectorProps {
  modelsList: TataModel[];
  selectedModel: TataModel | null;
  isLoadingModels: boolean;
  onModelSelect: (modelId: string) => void;
}
```

---

### 5.5 FEATURE CONFIGURATOR
**File:** `frontend/src/pages/VariantSimulator/components/FeatureConfigurator.tsx`
**File:** `frontend/src/pages/VariantSimulator/components/FeatureItem.tsx`

**Step header:**
- Badge: "2" | Icon: `FaListUl` | Label: "Add / Remove Features"

**Helper text:** `<p className="text-xs text-gray-400 mb-4">` — "Select the features for your new variant. More features raise your score but also raise the cost."

**Category headings** — `flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 mt-5`:
- EXTERIOR — icon: `FaCar`
- SAFETY — icon: `FaShieldAlt`
- INFOTAINMENT & CONNECTIVITY — icon: `FaTabletAlt`
- COMFORT & CONVENIENCE — icon: `FaCouch`
- POWERTRAIN — icon: `FaCog`
All category icons: `text-gray-400`

**Within each category:** `grid grid-cols-2 gap-1` of `FeatureItem` components.

**`FeatureItem.tsx` — single checkbox row:**
- Outer div Tailwind: `flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors`
  - When selected: `bg-blue-50 border border-blue-200`
  - When not selected: `border border-transparent hover:bg-gray-50`
  - The entire div is `onClick={() => onToggle(feature.id)}`
- Left (`flex items-center gap-2`):
  - Icon: `FaCheckSquare` (`text-blue-600 text-lg`) when selected, `FaRegSquare` (`text-gray-300 text-lg`) when not
  - Feature name: `text-sm text-gray-700`
- Right (`flex items-center gap-1`):
  - Cost badge: `<span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">` showing "+₹XX,XXX"
  - Info icon: `FaInfoCircle` — `text-gray-300 text-xs` — `title={feature.description}` for tooltip

**Feature Summary bar** (bottom of the feature list):
- Tailwind: `mt-4 pt-3 border-t border-gray-100 flex justify-between items-center text-sm`
- Left: `font-semibold text-gray-700` — "{selectedCount} features selected"
- Right: `text-gray-500` — "Est. cost addition: ₹{totalCost formatted}"
- Calculated purely on the frontend: sum of `costAddition` for all `selectedFeatureIds` — no API call needed
- Updates in real time on every check/uncheck

**Props for FeatureConfigurator:**
```ts
interface FeatureConfiguratorProps {
  availableFeatures: FeaturesByCategory | null;
  selectedFeatureIds: string[];
  onToggleFeature: (featureId: string) => void;
}
```
**Props for FeatureItem:**
```ts
interface FeatureItemProps {
  feature: Feature;
  isSelected: boolean;
  onToggle: (featureId: string) => void;
}
```

---

**Feature master list (this is the seed data for the DB and also the fallback in `constants/features.tsx`):**

**EXTERIOR:**
| Feature Name | Score Weight | Cost Addition |
|---|---|---|
| Alloy Wheels (16-inch) | 8 | ₹15,000 |
| Alloy Wheels (17-inch) | 10 | ₹25,000 |
| LED Headlamps | 9 | ₹12,000 |
| LED DRLs | 7 | ₹8,000 |
| Sunroof | 12 | ₹45,000 |
| Panoramic Sunroof | 15 | ₹65,000 |
| Dual-tone Exterior Color | 5 | ₹10,000 |

**SAFETY:**
| Feature Name | Score Weight | Cost Addition |
|---|---|---|
| 6 Airbags | 14 | ₹35,000 |
| Electronic Stability Control | 10 | ₹20,000 |
| Hill Hold Control | 8 | ₹15,000 |
| 360-Degree Camera | 11 | ₹30,000 |
| Rear Parking Sensors | 6 | ₹8,000 |
| Front Parking Sensors | 7 | ₹10,000 |
| TPMS | 6 | ₹9,000 |
| ISOFIX Child Seat Anchors | 5 | ₹5,000 |

**INFOTAINMENT & CONNECTIVITY:**
| Feature Name | Score Weight | Cost Addition |
|---|---|---|
| 7-inch Touchscreen | 9 | ₹18,000 |
| 10.25-inch Touchscreen | 14 | ₹35,000 |
| Wireless Apple CarPlay & Android Auto | 11 | ₹8,000 |
| Harman/JBL Premium Sound System | 10 | ₹25,000 |
| Connected Car Tech (iRA/Arcade EV) | 13 | ₹20,000 |
| OTA Software Updates | 9 | ₹10,000 |
| Voice Commands (Alexa/Google) | 8 | ₹12,000 |
| Digital Instrument Cluster | 9 | ₹22,000 |

**COMFORT & CONVENIENCE:**
| Feature Name | Score Weight | Cost Addition |
|---|---|---|
| Automatic Climate Control | 10 | ₹20,000 |
| Ventilated Front Seats | 11 | ₹28,000 |
| Electrically Adjustable Driver Seat | 8 | ₹18,000 |
| Wireless Phone Charger | 7 | ₹8,000 |
| Manual Cruise Control | 7 | ₹10,000 |
| Adaptive Cruise Control | 12 | ₹30,000 |
| Auto-Dimming IRVM | 6 | ₹8,000 |
| Ambient Interior Lighting | 8 | ₹15,000 |
| Powered Tailgate | 9 | ₹25,000 |
| Keyless Entry & Push-Button Start | 7 | ₹10,000 |

**POWERTRAIN:**
| Feature Name | Score Weight | Cost Addition |
|---|---|---|
| Petrol Engine (base) | 0 | ₹0 |
| Diesel Engine | 8 | ₹80,000 |
| CNG Variant | 6 | ₹60,000 |
| AMT Gearbox | 7 | ₹55,000 |
| DCT / Torque Converter Automatic | 12 | ₹90,000 |
| Electric Powertrain (EV) | 20 | ₹2,00,000 |

---

### 5.6 PRICE INPUT
**File:** `frontend/src/pages/VariantSimulator/components/PriceInput.tsx`

**Step header:**
- Badge: "3" | Icon: `FaRupeeSign` | Label: "Set Target Ex-Showroom Price"

**Input wrapper:** `flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500`
- Prefix `<span>`: `px-3 py-2 bg-gray-50 text-gray-500 text-sm border-r border-gray-300` — text: "₹"
- Number `<input>`: `flex-1 px-3 py-2 outline-none text-sm text-gray-800` — type="number", min=5, max=35, step=0.1, placeholder="e.g. 9.80"
- Suffix `<span>`: `px-3 py-2 bg-gray-50 text-gray-500 text-sm border-l border-gray-300` — text: "Lakhs"

**Error state** (value entered but outside 5–35 range):
- Wrapper border becomes `border-red-400 focus-within:ring-red-400`
- Below input: `<p className="text-xs text-red-500 mt-1">` — "Price must be between ₹5L and ₹35L"

**Helper text** (when selectedModel is not null):
`<p className="text-xs text-gray-400 mt-1">` — "Recommended range for {selectedModel.name}: ₹{priceMin}L – ₹{priceMax}L"

**Price position bar** (renders only when a valid number is entered):
- Track: `h-2 rounded-full bg-gray-200 relative overflow-hidden mt-3`
- Three zones inside the track using absolute divs:
  - Left third: `bg-green-400` — Competitive
  - Middle third: `bg-yellow-400` — Slightly Above Market
  - Right third: `bg-red-400` — Premium Priced
- Circular indicator dot moves left/right based on price vs segment average using inline `style={{ left: '{percent}%' }}`
- Label below: `<p className="text-xs mt-1 font-medium">` — color and text:
  - Price ≤ segment avg: `text-green-600` — "Price Position: Competitive"
  - Price up to ₹0.30L above avg: `text-yellow-600` — "Price Position: Slightly Above Market"
  - Price > ₹0.30L above avg: `text-red-500` — "Price Position: Premium Priced"
- Segment average for this bar is calculated as midpoint of `selectedModel.priceMin` and `selectedModel.priceMax` on the frontend. The backend uses the precise `segmentConfig.avgCompetitorPrice` for scoring.

**Props:**
```ts
interface PriceInputProps {
  targetPrice: string;
  selectedModel: TataModel | null;
  onPriceChange: (price: string) => void;
}
```

---

### 5.7 VARIANT NAMER
**File:** `frontend/src/pages/VariantSimulator/components/VariantNamer.tsx`

**Step header:**
- Badge: "4" | Icon: `FaTag` | Label: "Name Your Variant"

**Input:** Full-width text input — Tailwind: `w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500` — `maxLength={40}` — `placeholder="e.g. Nexon Smart Plus"`

**Character counter:** `<p className="text-xs text-gray-400 text-right mt-1">` — "{variantName.length} / 40"

**Props:**
```ts
interface VariantNamerProps {
  variantName: string;
  onNameChange: (name: string) => void;
}
```

---

### 5.8 RUN SIMULATION BUTTON
**Position:** Directly below Step 4 inside `SimulatorConfigurator.tsx`

**Normal state Tailwind:** `w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg transition-colors cursor-pointer text-sm`

**Disabled state Tailwind:** `w-full flex items-center justify-center gap-2 py-3 px-4 bg-gray-200 text-gray-400 font-semibold rounded-lg cursor-not-allowed text-sm`

**Loading state Tailwind:** Same as normal but with `opacity-75 cursor-wait`

**Icon:** `FaPlay` in normal state — `FaSpinner` with `className="animate-spin"` in loading state

**Text:** "Run Simulation" in normal/disabled — "Calculating..." in loading state

**Disabled condition — button is disabled when ANY of the following is true:**
- `selectedModel === null`
- `selectedFeatureIds.length === 0`
- `targetPrice === ''`
- `parseFloat(targetPrice) < 5` or `parseFloat(targetPrice) > 35`
- `variantName.trim().length === 0`

**onClick:** calls `onRunSimulation()` from `useSimulator` hook

---

### 5.9 RIGHT PANEL — SIMULATOR RESULTS
**File:** `frontend/src/pages/VariantSimulator/components/SimulatorResults.tsx`

**Tailwind:** `bg-white rounded-xl shadow-md p-6 flex flex-col gap-8 w-full lg:w-3/5`

Conditionally renders:
- `<ResultsPlaceholder />` when `simulationResult === null && !isSimulating`
- A loading skeleton (gray pulsing divs using `animate-pulse`) when `isSimulating === true`
- The 4 result sub-sections when `simulationResult !== null`

**Props:**
```ts
interface SimulatorResultsProps {
  simulationResult: SimulationResult | null;
  isSimulating: boolean;
}
```

---

### 5.10 RESULTS PLACEHOLDER
**File:** `frontend/src/pages/VariantSimulator/components/ResultsPlaceholder.tsx`

Tailwind: `flex flex-col items-center justify-center py-24 text-center`
- Icon `FaFlask` — `text-7xl text-gray-200 mb-4`
- `<h3 className="text-lg font-semibold text-gray-300 mb-2">` — "No Simulation Run Yet"
- `<p className="text-sm text-gray-300 max-w-xs">` — "Configure your variant on the left and click Run Simulation to see competitive analysis here."

---

### 5.11 SCORE CARD
**File:** `frontend/src/pages/VariantSimulator/components/ScoreCard.tsx`

**Animated circular SVG gauge:**
- `<svg viewBox="0 0 120 120" className="w-40 h-40 mx-auto">`
- Background ring circle: `stroke="#e5e7eb"` (gray-200), `strokeWidth="10"`, no fill
- Foreground arc circle: `stroke` color mapped from score:
  - 80–100: `#16a34a` (green-600)
  - 60–79: `#ca8a04` (yellow-600)
  - Below 60: `#dc2626` (red-600)
- Arc drawn using `stroke-dasharray` and `stroke-dashoffset`:
  - Full circumference = `2 * π * 50 ≈ 314`
  - `stroke-dasharray="314"`
  - `stroke-dashoffset = 314 - (score / 100) * 314`
- Animate with `useEffect`: on mount and on `score` change, use `requestAnimationFrame` to animate `stroke-dashoffset` from `314` (empty) down to the target value over 1500ms
- Centred text overlay (absolutely positioned over SVG using relative wrapper):
  - Score number: `text-4xl font-bold text-gray-800`
  - "/100" below: `text-sm text-gray-400`
- Below SVG: `<p className="text-center text-sm text-gray-500 mt-2 mb-5">` — "Simulated Variant Score"

**Score breakdown table:**
- Tailwind: `w-full text-sm border-collapse`
- Header row: `text-xs text-gray-400 uppercase` — columns: Score Dimension | Your Score | Max
- Data rows:

| Score Dimension | Your Score | Max |
|---|---|---|
| Feature Completeness | `scoreBreakdown.featureScore` | 40 |
| Price Competitiveness | `scoreBreakdown.priceScore` | 30 |
| Segment Fit | `scoreBreakdown.segmentFitScore` | 20 |
| Uniqueness Factor | `scoreBreakdown.uniquenessScore` | 10 |
| **Total** | **`score`** | **100** |

- "Your Score" column: color each value — ≥ 75% of its max: `text-green-600 font-semibold`, ≥ 50%: `text-yellow-600 font-semibold`, < 50%: `text-red-500 font-semibold`
- Total row: `font-bold border-t-2 border-gray-200 pt-1`

---

### 5.12 COMPETITOR COMPARISON
**File:** `frontend/src/pages/VariantSimulator/components/CompetitorComparison.tsx`

**Section heading:** `flex items-center gap-2 mb-4`
- Icon `FaBalanceScale` — `text-blue-600`
- `<h3 className="font-semibold text-gray-700">` — "Head-to-Head Comparison"

**Comparison table — 5 columns:** Variant | Price | Score | vs. Yours | Status
- First row = your simulated variant — `bg-blue-50` background
- Remaining rows = `simulationResult.competitors` array

**"vs. Yours" column rendering:**
```tsx
delta > 0  → <span className="text-green-600 font-semibold flex items-center gap-1"><FaArrowUp /> +{delta} pts</span>
delta < 0  → <span className="text-red-500 font-semibold flex items-center gap-1"><FaArrowDown /> {delta} pts</span>
delta === 0 → <span className="text-gray-400 flex items-center gap-1"><FaMinus /> Tied</span>
```

**"Status" column rendering:**
```tsx
youWin === true  → <span className="text-green-600 flex items-center gap-1"><FaCheckCircle /> You Win</span>
youWin === false → <span className="text-red-500 flex items-center gap-1"><FaTimesCircle /> They Lead</span>
```

**Horizontal bar chart below the table:**
- `recharts` `BarChart` with `layout="vertical"`
- `<ResponsiveContainer width="100%" height={220}>`
- X-axis: `<XAxis type="number" domain={[0, 100]} />`
- Y-axis: `<YAxis type="category" dataKey="name" width={120} />`
- Your variant bar: `fill="#1d4ed8"` (blue-700)
- Competitor bars: `fill="#9ca3af"` (gray-400)
- `<Tooltip />` showing variant name and exact score
- No `<Legend>` (Y-axis labels sufficient)
- Data shape: `[{ name: variantName, score: totalScore }, ...competitors.map(c => ({ name: c.name, score: c.score }))]`

---

### 5.13 MARKET PROJECTION
**File:** `frontend/src/pages/VariantSimulator/components/MarketProjection.tsx`

**Section heading:** `flex items-center gap-2 mb-4`
- Icon `FaChartLine` — `text-blue-600`
- `<h3 className="font-semibold text-gray-700">` — "Projected Market Impact"

**3 KPI cards in a row:** `grid grid-cols-3 gap-4 mb-6`
- Each card: `bg-gray-50 rounded-xl p-4 text-center`

**KPI Card 1 — Market Share Gain:**
- Icon `FaPercent` — `text-2xl mb-1` — `text-green-500` if positive, `text-red-500` if negative/zero
- Value: `text-2xl font-bold` same color — "+5.2%" or "-1.2%"
- Label: `text-xs text-gray-500 mt-1` — "Projected Market Share Gain"

**KPI Card 2 — Monthly Sales:**
- Icon `FaCar` — `text-2xl text-blue-500 mb-1`
- Value: `text-2xl font-bold text-gray-800` — "~4,200 units"
- Label: `text-xs text-gray-500 mt-1` — "Estimated Monthly Sales"

**KPI Card 3 — Competitive Advantage:**
- Icon `FaMedal` — `text-2xl mb-1` — color: Strong=`text-green-500`, Moderate=`text-yellow-500`, Neutral=`text-gray-400`, Weak=`text-red-500`
- Value: `text-2xl font-bold` same color logic — "Strong" / "Moderate" / "Neutral" / "Weak"
- Label: `text-xs text-gray-500 mt-1` — "Competitive Advantage"

**12-Month Sales Projection Line Chart:**
- `recharts` `LineChart` wrapped in `<ResponsiveContainer width="100%" height={220}>`
- X-axis labels: "M1" through "M12"
- Y-axis: unit counts formatted with commas
- Line 1 (your variant): `stroke="#1d4ed8"`, `strokeWidth={2}`, solid, `name={variantName}`
- Line 2 (top competitor): `stroke="#9ca3af"`, `strokeWidth={2}`, `strokeDasharray="5 5"`, `name={topCompetitorName}`
- `<CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />`
- `<Tooltip />` and `<Legend />` both shown
- Data: array of 12 objects `{ month: 'M1', yourVariant: 1800, topCompetitor: 6200 }` mapped from the two projection arrays in `marketProjection`

---

### 5.14 PLANNER INSIGHTS
**File:** `frontend/src/pages/VariantSimulator/components/PlannerInsights.tsx`

**Section heading:** `flex items-center gap-2 mb-4`
- Icon `FaLightbulb` — `text-yellow-500`
- `<h3 className="font-semibold text-gray-700">` — "Planner Insights"

**Insight cards container:** `flex flex-col gap-3`

Renders 3–5 cards from `simulationResult.recommendations` array. Render each by `type`:

**`type === 'success'`:**
```tsx
<div className="flex items-start gap-3 p-3 bg-green-50 border-l-4 border-green-500 rounded-r-lg">
  <FaCheckCircle className="text-green-500 mt-0.5 flex-shrink-0" />
  <p className="text-sm text-green-800">{recommendation.message}</p>
</div>
```

**`type === 'warning'`:**
```tsx
<div className="flex items-start gap-3 p-3 bg-yellow-50 border-l-4 border-yellow-500 rounded-r-lg">
  <FaExclamationTriangle className="text-yellow-500 mt-0.5 flex-shrink-0" />
  <p className="text-sm text-yellow-800">{recommendation.message}</p>
</div>
```

**`type === 'info'`:**
```tsx
<div className="flex items-start gap-3 p-3 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg">
  <FaInfoCircle className="text-blue-500 mt-0.5 flex-shrink-0" />
  <p className="text-sm text-blue-800">{recommendation.message}</p>
</div>
```

---

### 5.15 SAVED SIMULATIONS
**File:** `frontend/src/pages/VariantSimulator/components/SavedSimulations.tsx`

**Outer wrapper:** `bg-white rounded-xl shadow-md p-6`

**Section heading row:** `flex items-center justify-between mb-5`
- Left: `flex items-center gap-2` — Icon `FaHistory` (`text-blue-600`) + `<h3 className="font-semibold text-gray-700">` — "Saved Simulations"
- Right: "Save This Simulation" button — `flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold px-4 py-2 rounded-lg` — icon `FaSave` left of text — renders only when `hasResult === true`

**On save click:** calls `onSaveSimulation()` → API call → on success show inline success banner: `<div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-2 rounded-lg mb-4 flex items-center gap-2"><FaCheckCircle /> Simulation saved successfully!</div>` — auto-hides after 3 seconds

**Empty state** (when `savedSimulations.length === 0`):
```tsx
<div className="flex flex-col items-center py-14 text-center">
  <FaInbox className="text-5xl text-gray-200 mb-3" />
  <p className="text-sm font-semibold text-gray-400">No saved simulations yet.</p>
  <p className="text-xs text-gray-300 mt-1">
    Run a simulation and click Save to see it here.
  </p>
</div>
```

**Simulations table** (when `savedSimulations.length > 0`):
- Columns: # | Variant Name | Base Model | Features | Price | Score | Saved On | Actions
- Each row data:
  - `#`: index + 1
  - `Variant Name`: `variantName`
  - `Base Model`: `baseModelName`
  - `Features`: `{featuresCount} features`
  - `Price`: `₹{targetPrice}L`
  - `Score`: colored — 80–100: `text-green-600 font-bold`, 60–79: `text-yellow-600 font-bold`, below 60: `text-red-500 font-bold` — shows "{score}/100"
  - `Saved On`: formatted as "12 Jun 2025" using `new Date(createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })`
  - `Actions`: Load button + Delete button

**Load button:** `flex items-center gap-1 text-xs px-2 py-1 border border-blue-300 text-blue-600 rounded-md hover:bg-blue-50` — icon `FaFolderOpen` — text "Load" — `onClick` calls `onLoadSimulation(simulation)` which re-populates left panel and re-runs simulation

**Delete button:** `flex items-center gap-1 text-xs px-2 py-1 border border-red-300 text-red-500 rounded-md hover:bg-red-50` — icon `FaTrash` — text "Delete" — `onClick` opens confirmation modal

**Delete confirmation modal:**
- Title: "Delete Simulation?"
- Body: `Are you sure you want to delete "{variantName}"? This action cannot be undone.`
- Cancel button: outline secondary style
- Delete button: `bg-red-600 hover:bg-red-700 text-white` — on confirm calls `onDeleteSimulation(id)`

**Export CSV button** (bottom right):
`<button className="mt-5 flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 border border-gray-200 px-3 py-1.5 rounded-lg hover:border-gray-300 transition-colors">`
- Icon `FaFileDownload` — text "Export Table as CSV"
- `onClick` calls `onExportCSV()` which generates CSV from `savedSimulations` array and triggers browser download

**Props:**
```ts
interface SavedSimulationsProps {
  savedSimulations: SavedSimulation[];
  hasResult: boolean;
  isSaving: boolean;
  onSaveSimulation: () => void;
  onLoadSimulation: (simulation: SavedSimulation) => void;
  onDeleteSimulation: (id: string) => void;
  onExportCSV: () => void;
}
```

---

## 6. HOOKS

### 6.1 `useSimulator.tsx`
**File:** `frontend/src/pages/VariantSimulator/hooks/useSimulator.tsx`

Manages all simulation logic and state. Uses `useReducer` for state management.

**Reducer actions to implement:**
- `SET_LOADING_MODELS` — sets `isLoadingModels`
- `SET_MODELS_ERROR` — sets `modelsError`
- `SET_SELECTED_MODEL` — sets `selectedModel`, resets `selectedFeatureIds`, `availableFeatures`
- `SET_LOADING_FEATURES` — sets `isLoadingFeatures`
- `SET_FEATURES_ERROR` — sets `featuresError`
- `SET_AVAILABLE_FEATURES` — sets `availableFeatures`
- `TOGGLE_FEATURE` — adds or removes a featureId from `selectedFeatureIds`
- `SET_TARGET_PRICE` — sets `targetPrice`
- `SET_VARIANT_NAME` — sets `variantName`
- `SET_SIMULATING` — sets `isSimulating`
- `SET_SIMULATION_RESULT` — sets `simulationResult`, clears `simulationError`
- `SET_SIMULATION_ERROR` — sets `simulationError`
- `RESET` — resets entire state to `initialState`
- `LOAD_SAVED_CONFIG` — sets model, features, price, name from a saved simulation object

**Functions the hook exposes:**

`selectModel(modelId: string): Promise<void>`
- Finds model from already-loaded models list
- Dispatches `SET_SELECTED_MODEL`
- Dispatches `SET_LOADING_FEATURES = true`
- Calls `simulatorService.fetchFeatures(modelId)`
- Dispatches `SET_AVAILABLE_FEATURES` on success
- Dispatches `SET_FEATURES_ERROR` on failure

`toggleFeature(featureId: string): void`
- If featureId is in `selectedFeatureIds`: remove it
- Otherwise: add it
- Dispatches `TOGGLE_FEATURE`

`setTargetPrice(price: string): void` — Dispatches `SET_TARGET_PRICE`

`setVariantName(name: string): void` — Dispatches `SET_VARIANT_NAME`

`isReadyToSimulate(): boolean`
- Returns `true` only when ALL of:
  - `selectedModel !== null`
  - `selectedFeatureIds.length >= 1`
  - `targetPrice !== ''`
  - `parseFloat(targetPrice) >= 5 && parseFloat(targetPrice) <= 35`
  - `variantName.trim().length > 0`

`runSimulation(): Promise<SimulationResult | null>`
- Guard: return null if `!isReadyToSimulate()`
- Dispatches `SET_SIMULATING = true`
- Calls `simulatorService.runSimulation(payload)`
- Dispatches `SET_SIMULATION_RESULT` on success
- Dispatches `SET_SIMULATION_ERROR` on failure
- Always dispatches `SET_SIMULATING = false` in finally block

`resetSimulator(): void` — Dispatches `RESET`

`loadSavedConfig(simulation: SavedSimulation): void`
- Dispatches `LOAD_SAVED_CONFIG` with the saved simulation data
- Then calls `runSimulation()` automatically

---

### 6.2 `useSavedSimulations.tsx`
**File:** `frontend/src/pages/VariantSimulator/hooks/useSavedSimulations.tsx`

**State managed:**
- `savedSimulations: SavedSimulation[]`
- `isLoading: boolean`
- `isSaving: boolean`

**`useEffect` on mount:** calls `loadSavedSimulations()` automatically when the tab is first rendered.

**Functions the hook exposes:**

`loadSavedSimulations(): Promise<void>`
- Calls `simulatorService.fetchSavedSimulations()`
- Sets `savedSimulations` state with result

`saveSimulation(payload: SaveSimulationPayload): Promise<boolean>`
- Sets `isSaving = true`
- Calls `simulatorService.saveSimulation(payload)`
- On success: calls `loadSavedSimulations()` to refresh list, returns `true`
- On failure: returns `false`
- Always sets `isSaving = false` in finally block

`deleteSimulation(id: string): Promise<void>`
- Calls `simulatorService.deleteSimulation(id)`
- On success: removes item from `savedSimulations` state (optimistic update)

`exportAsCSV(): void`
- Builds CSV string from `savedSimulations` array
- Columns: Variant Name, Base Model, Features Count, Price (L), Score, Saved On
- Creates a `Blob`, generates a URL with `URL.createObjectURL`
- Creates a temporary `<a>` element, sets `href` and `download="saved_simulations.csv"`, clicks it, then revokes the URL

---

## 7. SERVICES

### 7.1 `simulatorService.tsx`
**File:** `frontend/src/pages/VariantSimulator/services/simulatorService.tsx`

All API calls for this tab in one file. Imports the global axios instance from `src/services/api.tsx`.

```ts
import api from '../../../services/api';
import { TataModel, FeaturesByCategory, SimulatePayload,
         SimulationResult, SaveSimulationPayload, SavedSimulation } from '../types/simulator.types';

export const fetchModels = async (): Promise<TataModel[]> =>
  (await api.get('/api/simulator/models')).data;

export const fetchFeatures = async (modelId: string): Promise<FeaturesByCategory> =>
  (await api.get(`/api/simulator/models/${modelId}/features`)).data;

export const fetchCompetitors = async (segment: string): Promise<Competitor[]> =>
  (await api.get(`/api/simulator/competitors/${encodeURIComponent(segment)}`)).data;

export const runSimulation = async (payload: SimulatePayload): Promise<SimulationResult> =>
  (await api.post('/api/simulator/simulate', payload)).data;

export const saveSimulation = async (payload: SaveSimulationPayload): Promise<{ id: string }> =>
  (await api.post('/api/simulator/simulations/save', payload)).data;

export const fetchSavedSimulations = async (): Promise<SavedSimulation[]> =>
  (await api.get('/api/simulator/simulations')).data;

export const deleteSimulation = async (id: string): Promise<void> =>
  api.delete(`/api/simulator/simulations/${id}`);
```

### 7.2 `api.tsx` (global)
**File:** `frontend/src/services/api.tsx`

Global axios base instance used by all services across the site. The `VariantSimulator` tab uses this — do not create a separate axios instance for this tab.

```ts
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach auth token if the project uses JWT authentication
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
```

---

## 8. REACT-ICONS COMPLETE REFERENCE

Every icon used in this tab, with the exact import and its purpose:

```tsx
import { FaFlask }               from 'react-icons/fa';  // Tab icon, empty state placeholder
import { FaCar }                  from 'react-icons/fa';  // Model selector label, EXTERIOR category, KPI monthly sales
import { FaListUl }               from 'react-icons/fa';  // Feature configurator step header
import { FaCheckSquare }          from 'react-icons/fa';  // Feature checked state
import { FaRegSquare }            from 'react-icons/fa';  // Feature unchecked state
import { FaShieldAlt }            from 'react-icons/fa';  // SAFETY category heading
import { FaTabletAlt }            from 'react-icons/fa';  // INFOTAINMENT category heading
import { FaCouch }                from 'react-icons/fa';  // COMFORT category heading
import { FaCog }                  from 'react-icons/fa';  // POWERTRAIN category heading
import { FaRupeeSign }            from 'react-icons/fa';  // Price step header
import { FaTag }                  from 'react-icons/fa';  // Variant name step header
import { FaPlay }                 from 'react-icons/fa';  // Run Simulation button (normal state)
import { FaSpinner }              from 'react-icons/fa';  // Run Simulation button (loading state)
import { FaInfoCircle }           from 'react-icons/fa';  // Model info card, feature tooltips, info insight card
import { FaHistory }              from 'react-icons/fa';  // Saved simulations heading + header nav button
import { FaFileDownload }         from 'react-icons/fa';  // Export Report (header) + Export CSV (bottom)
import { FaBalanceScale }         from 'react-icons/fa';  // Competitor comparison section heading
import { FaChartLine }            from 'react-icons/fa';  // Market projection section heading
import { FaMedal }                from 'react-icons/fa';  // Competitive Advantage KPI card
import { FaPercent }              from 'react-icons/fa';  // Market Share Gain KPI card
import { FaArrowUp }              from 'react-icons/fa';  // Positive score delta in competitor table
import { FaArrowDown }            from 'react-icons/fa';  // Negative score delta in competitor table
import { FaMinus }                from 'react-icons/fa';  // Zero delta (tied) in competitor table
import { FaCheckCircle }          from 'react-icons/fa';  // "You Win" status + success insight card
import { FaTimesCircle }          from 'react-icons/fa';  // "They Lead" status in competitor table
import { FaLightbulb }            from 'react-icons/fa';  // Planner Insights section heading
import { FaExclamationTriangle }  from 'react-icons/fa';  // Warning insight card
import { FaSave }                 from 'react-icons/fa';  // Save This Simulation button
import { FaFolderOpen }           from 'react-icons/fa';  // Load saved simulation button
import { FaTrash }                from 'react-icons/fa';  // Delete saved simulation button
import { FaInbox }                from 'react-icons/fa';  // Empty saved simulations state
```

---

## 9. BACKEND IMPLEMENTATION

### 9.1 `backend/app/database.py`

SQLAlchemy engine and session setup. Uses `DATABASE_URL` from `.env` via `config.py`.

```python
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from app.config import settings

engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

---

### 9.2 Database Schema — `backend/app/models/`

**`model.py`:**
```python
# SQLAlchemy model for table: models
# Columns:
# id                      UUID, primary_key=True, default=uuid4
# name                    String(100), not null            — "Tata Nexon"
# slug                    String(50), unique, not null     — "nexon"
# segment                 String(50), not null             — "Compact SUV"
# price_min               Numeric(5,2), not null           — 7.99 in Lakhs
# price_max               Numeric(5,2), not null           — 16.99 in Lakhs
# existing_variants_count Integer, default=0
# created_at              DateTime, default=datetime.utcnow
```

**`feature.py`:**
```python
# SQLAlchemy model for table: features
# Columns:
# id                    UUID, primary_key=True, default=uuid4
# name                  String(150), not null
# category              String(50), not null     — 'EXTERIOR'|'SAFETY'|'INFOTAINMENT'|'COMFORT'|'POWERTRAIN'
# score_weight          Integer, not null        — points this feature adds to the feature score
# cost_addition         Integer, not null        — cost in rupees e.g. 15000
# description           Text                     — shown as tooltip in the frontend
# applicable_model_ids  ARRAY(UUID), nullable    — None = applicable to all models
# is_active             Boolean, default=True
# created_at            DateTime, default=datetime.utcnow
```

**`competitor.py`:**
```python
# SQLAlchemy model for table: competitors
# Columns:
# id             UUID, primary_key=True, default=uuid4
# name           String(150), not null     — "Hyundai Venue S"
# brand          String(50), not null      — "Hyundai"
# segment        String(50), not null      — "Compact SUV"
# price          Numeric(5,2), not null    — ex-showroom in Lakhs
# base_score     Integer, not null         — pre-calculated score 0-100
# feature_ids    ARRAY(UUID)               — features this competitor has (references features.id)
# market_share   Numeric(5,2)              — current market share %
# monthly_sales  Integer                   — current monthly sales units
# is_active      Boolean, default=True
# created_at     DateTime, default=datetime.utcnow
```

**`segment_config.py`:**
```python
# SQLAlchemy model for table: segment_configs
# Columns:
# id                          UUID, primary_key=True, default=uuid4
# segment                     String(50), unique, not null      — "Compact SUV"
# total_monthly_market_size   Integer, not null                 — total segment monthly units e.g. 45000
# max_feature_points          Integer, not null                 — sum of top 10 features' weights for this segment
# must_have_feature_ids       ARRAY(UUID)                       — critical features for segment buyers
# nice_to_have_feature_ids    ARRAY(UUID)                       — valued but not critical
# avg_competitor_price        Numeric(5,2)                      — in Lakhs, used in price scoring
# created_at                  DateTime, default=datetime.utcnow
```

**`simulation.py`:**
```python
# SQLAlchemy model for table: simulations
# Columns:
# id                   UUID, primary_key=True, default=uuid4
# user_id              String(100), nullable              — from auth middleware or anonymous session
# variant_name         String(100), not null
# base_model_id        UUID, ForeignKey('models.id'), nullable, ondelete='SET NULL'
# selected_feature_ids ARRAY(UUID), not null
# target_price         Numeric(5,2), not null             — in Lakhs
# simulation_result    JSONB, not null                    — full SimulateResponse stored as JSON
# created_at           DateTime, default=datetime.utcnow
# updated_at           DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
```

---

### 9.3 Pydantic Schemas — `backend/app/schemas/simulation.py`

```python
from pydantic import BaseModel, validator
from typing import List
from uuid import UUID

class SimulateRequest(BaseModel):
    baseModelId: str
    selectedFeatureIds: List[str]    # minimum 1 item
    targetPrice: float               # must be between 5.0 and 35.0
    variantName: str                 # 1 to 40 characters

    @validator('selectedFeatureIds')
    def at_least_one_feature(cls, v):
        if len(v) < 1:
            raise ValueError('At least one feature must be selected')
        return v

    @validator('targetPrice')
    def price_in_range(cls, v):
        if v < 5.0 or v > 35.0:
            raise ValueError('Target price must be between 5 and 35 Lakhs')
        return v

    @validator('variantName')
    def name_not_empty(cls, v):
        if not v.strip() or len(v) > 40:
            raise ValueError('Variant name must be 1 to 40 characters')
        return v

class ScoreBreakdownResponse(BaseModel):
    featureScore: int
    priceScore: int
    segmentFitScore: int
    uniquenessScore: int

class CompetitorResultResponse(BaseModel):
    id: str
    name: str
    brand: str
    price: float
    score: int
    delta: int
    youWin: bool

class MarketProjectionResponse(BaseModel):
    shareGain: float
    projectedMonthlySales: int
    competitiveAdvantage: str
    monthlyProjection: List[int]              # 12 values
    topCompetitorName: str
    topCompetitorMonthlyProjection: List[int] # 12 values

class RecommendationResponse(BaseModel):
    type: str     # 'success' | 'warning' | 'info'
    message: str

class SimulateResponse(BaseModel):
    variantName: str
    score: int
    scoreBreakdown: ScoreBreakdownResponse
    competitors: List[CompetitorResultResponse]
    marketProjection: MarketProjectionResponse
    recommendations: List[RecommendationResponse]

class SaveSimulationRequest(BaseModel):
    variantName: str
    baseModelId: str
    selectedFeatureIds: List[str]
    targetPrice: float
    simulationResult: dict             # full SimulateResponse as dict
```

---

### 9.4 API Endpoints — `backend/app/routers/`

---

**`models.py` — `GET /api/simulator/models`**
- No request body or params
- Query `models` table for all active rows
- Return list of model objects
- Response 200: list of `{ id, name, slug, segment, priceMin, priceMax, existingVariantsCount }`

---

**`features.py` — `GET /api/simulator/models/{model_id}/features`**
- Path param: `model_id` (string)
- Validate: model with this ID must exist — return HTTP 404 if not
- Query `features` table: `is_active = True` AND (`applicable_model_ids IS NULL` OR `model_id` is in `applicable_model_ids`)
- Group results by `category`
- Return grouped dict with keys: `EXTERIOR`, `SAFETY`, `INFOTAINMENT`, `COMFORT`, `POWERTRAIN`
- Response 200: `{ "EXTERIOR": [...], "SAFETY": [...], "INFOTAINMENT": [...], "COMFORT": [...], "POWERTRAIN": [...] }`
- Response 404: `{ "detail": "Model not found" }`

---

**`competitors.py` — `GET /api/simulator/competitors/{segment}`**
- Path param: `segment` (string, e.g. "Compact SUV", URL-encoded)
- Optional query params: `price_min` (float), `price_max` (float)
- Query `competitors` table: `segment = segment` AND `is_active = True`
- If `price_min` provided: add filter `price >= price_min`
- If `price_max` provided: add filter `price <= price_max`
- Return list ordered by `base_score DESC`
- Response 200: list of competitor objects

---

**`simulations.py` — 4 endpoints:**

`POST /api/simulator/simulate`
- Request body: `SimulateRequest`
- Validate with Pydantic (auto-handled, 422 on failure)
- Additional validation — return HTTP 404 if model not found in DB
- Fetch: model, features by IDs, competitors for segment, segment_config for segment
- Call `scoring_service.calculate_score(...)` — returns full `SimulateResponse`
- Call `recommendation_service.generate_recommendations(...)` — appends recommendations
- Return: `SimulateResponse` as HTTP 200
- Do NOT save to DB here — saving is a separate user-triggered action
- Return HTTP 500 with `{ "detail": "Simulation failed. Please try again." }` on any unexpected error

`POST /api/simulator/simulations/save`
- Request body: `SaveSimulationRequest`
- Extract `user_id` from auth middleware (or use anonymous placeholder if no auth)
- Insert into `simulations` table
- Response 201: `{ "id": "uuid", "message": "Simulation saved successfully." }`
- Response 400: validation errors

`GET /api/simulator/simulations`
- Get `user_id` from auth middleware
- Query `simulations` table where `user_id = user_id`, ordered by `created_at DESC`
- Join with `models` table to get `baseModelName`
- Compute `featuresCount` as `len(selected_feature_ids)` for each row
- Extract `score` from `simulation_result['score']`
- Response 200: list of summary objects with all fields needed for the table

`DELETE /api/simulator/simulations/{simulation_id}`
- Validate simulation exists — HTTP 404 if not
- Validate `user_id` matches — HTTP 403 if not (ownership check)
- Delete from DB
- Response 200: `{ "message": "Simulation deleted successfully." }`

---

### 9.5 Scoring Algorithm — `backend/app/services/scoring_service.py`

Implement as a single pure function: `calculate_score(model, selected_features, competitors, segment_config, target_price, variant_name)` that returns the full response dict. No DB access inside this function — all data is passed in.

**Total Score = Feature Score (max 40) + Price Score (max 30) + Segment Fit Score (max 20) + Uniqueness Score (max 10)**

---

**STEP A — Feature Score (max 40):**
```python
raw_feature_points = sum(f.score_weight for f in selected_features)
max_feature_points = segment_config.max_feature_points
feature_score = min(40, round((raw_feature_points / max_feature_points) * 40))
```

---

**STEP B — Price Score (max 30):**
```python
segment_avg_price = float(segment_config.avg_competitor_price)
price_delta = segment_avg_price - target_price
# positive price_delta = your price is LOWER than average = good
# negative price_delta = your price is HIGHER than average = bad

if price_delta >= 0.5:    price_score = 30
elif price_delta >= 0.0:  price_score = 25
elif price_delta >= -0.3: price_score = 20
elif price_delta >= -0.7: price_score = 15
else:                     price_score = 8
```

---

**STEP C — Segment Fit Score (max 20):**
```python
must_have_ids = set(segment_config.must_have_feature_ids or [])
nice_to_have_ids = set(segment_config.nice_to_have_feature_ids or [])
selected_ids = set(str(f.id) for f in selected_features)

must_have_selected = len(selected_ids & must_have_ids)
nice_to_have_selected = len(selected_ids & nice_to_have_ids)

must_have_score = (must_have_selected / len(must_have_ids)) * 14 if must_have_ids else 0
nice_to_have_score = (nice_to_have_selected / len(nice_to_have_ids)) * 6 if nice_to_have_ids else 0
segment_fit_score = round(min(20, must_have_score + nice_to_have_score))
```

---

**STEP D — Uniqueness Score (max 10):**
```python
total_competitors = len(competitors)
unique_feature_count = 0

for feature in selected_features:
    feature_id_str = str(feature.id)
    competitors_with_feature = sum(
        1 for c in competitors
        if c.feature_ids and feature_id_str in [str(fid) for fid in c.feature_ids]
    )
    prevalence_rate = competitors_with_feature / total_competitors if total_competitors > 0 else 0
    if prevalence_rate < 0.3:
        unique_feature_count += 1

uniqueness_score = min(10, unique_feature_count * 2)
```

---

**STEP E — Total Score and Competitor Results:**
```python
total_score = feature_score + price_score + segment_fit_score + uniqueness_score

competitor_results = []
for c in competitors:
    delta = total_score - c.base_score
    competitor_results.append({
        "id": str(c.id),
        "name": c.name,
        "brand": c.brand,
        "price": float(c.price),
        "score": c.base_score,
        "delta": delta,
        "youWin": delta > 0
    })
```

---

**STEP F — Market Projection:**
```python
top_competitor = max(competitors, key=lambda c: c.base_score)
score_delta = total_score - top_competitor.base_score

base_share_gain = round(score_delta * 0.4, 1)
# Each score point above the top competitor = +0.4% projected market share gain
# Can be negative if your score is lower

total_segment_sales = segment_config.total_monthly_market_size
projected_monthly_sales = round(max(0, base_share_gain / 100) * total_segment_sales)

# 12-month production ramp-up factors (new variant builds momentum month by month)
ramp_factors = [0.43, 0.57, 0.74, 0.86, 0.93, 0.98, 1.0, 1.01, 1.02, 1.02, 1.0, 0.98]
monthly_projection = [round(projected_monthly_sales * f) for f in ramp_factors]

# Top competitor gradually loses slight share as your variant enters market
top_competitor_monthly = top_competitor.monthly_sales or 0
competitor_projection = [round(top_competitor_monthly * (1 - (i * 0.003))) for i in range(12)]

if score_delta > 10:      competitive_advantage = "Strong"
elif score_delta > 0:     competitive_advantage = "Moderate"
elif score_delta == 0:    competitive_advantage = "Neutral"
else:                     competitive_advantage = "Weak"
```

---

### 9.6 Recommendation Engine — `backend/app/services/recommendation_service.py`

Implement as `generate_recommendations(total_score, feature_score, price_score, selected_features, selected_feature_ids, all_segment_features, competitors, segment_config, target_price, top_competitor)` returning a list of `{ "type": str, "message": str }`.

Run ALL 5 rules. Include every rule that triggers. Return all triggered recommendations.

```python
recommendations = []

# ─── RULE 1 (success): your total score beats the top competitor ─────────────
if total_score > top_competitor.base_score:
    price_diff = abs(float(target_price) - float(top_competitor.price))
    direction = "lower" if float(target_price) < float(top_competitor.price) else "higher"
    delta = total_score - top_competitor.base_score
    recommendations.append({
        "type": "success",
        "message": (
            f"Your variant outperforms the {top_competitor.name} by {delta} points "
            f"while being priced ₹{price_diff:.2f}L {direction} than theirs."
        )
    })

# ─── RULE 2 (warning): best unselected feature that meaningfully boosts score ─
unselected = [f for f in all_segment_features if str(f.id) not in selected_feature_ids]
if unselected:
    best_unselected = max(unselected, key=lambda f: f.score_weight)
    boost_estimate = round((best_unselected.score_weight / segment_config.max_feature_points) * 40)
    if boost_estimate >= 4:
        recommendations.append({
            "type": "warning",
            "message": (
                f"Adding '{best_unselected.name}' would raise your score by approximately "
                f"{boost_estimate} points for only ₹{best_unselected.cost_addition:,} more."
            )
        })

# ─── RULE 3 (info): a competitor beats your total score ──────────────────────
leading_competitor = max(competitors, key=lambda c: c.base_score)
if leading_competitor.base_score > total_score:
    gap_features = [
        f for f in all_segment_features
        if f.id in (leading_competitor.feature_ids or [])
        and str(f.id) not in selected_feature_ids
    ]
    if gap_features:
        top_gap = max(gap_features, key=lambda f: f.score_weight)
        recommendations.append({
            "type": "info",
            "message": (
                f"The {leading_competitor.name} leads overall. "
                f"Consider adding '{top_gap.name}' to close the gap."
            )
        })

# ─── RULE 4 (success): price is very competitive ─────────────────────────────
if price_score >= 25:
    recommendations.append({
        "type": "success",
        "message": (
            f"Your variant is priced very competitively for this segment, "
            f"giving buyers a strong value proposition."
        )
    })

# ─── RULE 5 (warning): missing must-have features ────────────────────────────
if feature_score < 20:
    must_have_ids = set(str(fid) for fid in (segment_config.must_have_feature_ids or []))
    missing_must_haves = [
        f for f in all_segment_features
        if str(f.id) in must_have_ids and str(f.id) not in selected_feature_ids
    ]
    if missing_must_haves:
        first_missing = missing_must_haves[0]
        recommendations.append({
            "type": "warning",
            "message": (
                f"Your variant is light on features critical for this segment. "
                f"Buyers strongly expect '{first_missing.name}'."
            )
        })

return recommendations
```

---

## 10. SEED DATA — `backend/app/seed/seed_data.py`

Run this once after DB migration. Populates the DB so the simulator works immediately on day one.

**TATA Models:**
| name | slug | segment | price_min | price_max | existing_variants_count |
|---|---|---|---|---|---|
| Tata Nexon | nexon | Compact SUV | 7.99 | 16.99 | 5 |
| Tata Punch | punch | Micro SUV | 5.99 | 9.99 | 4 |
| Tata Altroz | altroz | Premium Hatchback | 6.59 | 10.99 | 6 |
| Tata Tiago | tiago | Entry Hatchback | 4.99 | 7.99 | 5 |
| Tata Harrier | harrier | Mid-size SUV | 13.99 | 21.99 | 6 |
| Tata Safari | safari | Full-size SUV | 15.49 | 24.99 | 7 |
| Tata Curvv | curvv | Coupe SUV | 9.99 | 19.99 | 4 |

**Competitors (Compact SUV segment):**
| name | brand | segment | price | base_score | market_share | monthly_sales |
|---|---|---|---|---|---|---|
| Hyundai Venue S | Hyundai | Compact SUV | 9.50 | 77 | 8.5 | 6200 |
| Kia Sonet HTX | Kia | Compact SUV | 9.90 | 82 | 6.2 | 4500 |
| Maruti Brezza ZXi | Maruti Suzuki | Compact SUV | 10.20 | 89 | 11.3 | 8200 |
| Mahindra XUV3XO AX5 | Mahindra | Compact SUV | 10.50 | 84 | 5.8 | 4200 |

**Segment Config for Compact SUV:**
- `total_monthly_market_size`: 45000
- `max_feature_points`: 85
- `must_have_feature_ids`: IDs of — 6 Airbags, LED Headlamps, 7-inch Touchscreen, Keyless Entry, Rear Parking Sensors
- `nice_to_have_feature_ids`: IDs of — Sunroof, Wireless CarPlay, Automatic Climate Control, Cruise Control, Connected Car Tech
- `avg_competitor_price`: 9.90

All features from the master feature list in Section 5.5 must also be seeded with `applicable_model_ids = None` (applies to all models) as a starting point.

---

## 11. COMPLETE USER FLOW (Step by Step)

1. User clicks the "Variant Simulator" tab in the existing navigation.
2. Page loads. `GET /api/simulator/models` fires automatically (in `useEffect` inside `useSimulator`). `GET /api/simulator/simulations` fires automatically (in `useEffect` inside `useSavedSimulations`). Left panel shows Steps 1–4 with 2–4 dimmed. Right panel shows `ResultsPlaceholder`. Bottom shows saved simulations table or empty state.
3. User selects "Tata Nexon" from Step 1 dropdown. `GET /api/simulator/models/{nexonId}/features` fires. Feature list populates in Step 2. Model info card appears. Steps 2–4 become fully interactive.
4. User checks: "Alloy Wheels (16-inch)", "LED Headlamps", "6 Airbags", "7-inch Touchscreen", "Keyless Entry". Summary bar updates: "5 features selected | Est. cost addition: ₹58,000".
5. User types "9.8" in Step 3. Price position bar appears — shows "Competitive" (green). Helper text shows: "Recommended range for Tata Nexon: ₹7.99L – ₹16.99L".
6. User types "Nexon Smart Plus" in Step 4. Character counter shows "17 / 40".
7. "Run Simulation" button becomes active (all 4 steps are complete and valid).
8. User clicks "Run Simulation". Button shows `FaSpinner` (animate-spin) + "Calculating...". `POST /api/simulator/simulate` fires.
9. Response received. Right panel animates in: score gauge counts up 0→85 over 1.5 seconds, competitor table fills in, bar chart renders, KPI cards appear, line chart renders, insight cards appear.
10. User reads results. Decides to add "Sunroof" to improve the score. Checks it in the left panel (still interactive). Clicks "Run Simulation" again. Right panel updates with new score (now higher).
11. User satisfied. Clicks "Save This Simulation". `POST /api/simulator/simulations/save` fires. Green success banner appears. Simulation appears as first row in the Saved Simulations table at the bottom.
12. User clicks "Export Report" in the header. Current simulation data downloads as a CSV file.
13. Next session: User returns to the tab. Clicks "Load" on a previous simulation in the table. Left panel resets and fills with that simulation's config. Simulation auto-runs. User tweaks and re-runs.

---

## 12. ADDITIONAL NOTES FOR THE AI IMPLEMENTING THIS

**Navigation registration:**
Add "Variant Simulator" to the existing site navigation using the project's existing routing pattern (React Router `<Route>`). Tab icon in nav: `FaFlask`. Route path: follow the project's existing URL structure.

**`FaSpinner` animation:**
Use Tailwind's built-in `animate-spin` class — no custom CSS needed: `<FaSpinner className="animate-spin" />`

**Score gauge animation:**
On each new `simulationResult`, use `useEffect` to animate `stroke-dashoffset` using `requestAnimationFrame` from `314` (empty arc) down to `314 - (score/100) * 314` (filled arc) over 1500ms.

**Real-time feature cost calculation:**
Done entirely on the frontend. No API call. On each `toggleFeature`, sum `costAddition` of all features in `selectedFeatureIds` using the `availableFeatures` state object. Format with `toLocaleString('en-IN')` for Indian number formatting.

**Error handling:**
All API calls are wrapped in `try/catch`. On any API error: set the relevant error state variable and display an inline error message in red below the relevant component. On network failure: show a site-level error banner.

**Accessibility:**
- All icon-only buttons must have `aria-label` attributes
- All `<input>` elements must have a linked `<label>` via `htmlFor` and `id`
- Score gauge SVG must have `role="img"` and `aria-label="Variant score: {score} out of 100"`
- All interactive elements must have `focus-visible:ring-2 focus-visible:ring-blue-500` for keyboard navigation

**Tab routing:**
Use the project's existing React Router setup. Do NOT change any existing routes. Only add the new route for this tab.

**No new dependencies beyond:** `react-icons`, `recharts`, `axios` — all of which should already be present in the project or added. Do not introduce any other new libraries.

---

*End of Plan — Version 3.0*
*Frontend: React + Vite + Tailwind CSS v4 + TypeScript — all files .tsx*
*Backend: Python + FastAPI + SQLAlchemy + PostgreSQL — all files .py*