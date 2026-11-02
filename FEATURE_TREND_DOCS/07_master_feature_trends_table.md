# Master Feature Trends & Momentum Table

> **Dashboard Reference:** `FEATURE_TREND_DEMO.html` > Master Table Section  
> **Visual Type:** Tabular Catalog with Real-Time Search Filtering  
> **Subtitle:** Comprehensive catalog ranked by Tri-Factor Momentum Engine

---

## 1. Architectural Role: The Single Source of Truth

The **Master Feature Trends & Momentum Table** serves as the empirical bedrock for the entire Feature Trend Intelligence dashboard.

Every higher-level visualization—including the **Executive KPI Alert Cards**, the **Adoption S-Curves**, the **Price Democratization Ladder**, and the **4-Quadrant Matrix**—is computationally derived directly from the rows in this master catalog.

---

## 2. Database Scope vs. Segment Scoping

A critical structural design principle governs this table:

### (A) Total Database Scope vs. Segment Partitioning
* The complete historical SQLite database (`features` table) contains **280+ unique features** spanning all passenger vehicles in India.
* However, passenger car specifications are inherently segment-specific:
  * Features such as *4x4 / All-Wheel Drive Modes*, *Knee Airbags*, or *2nd Row Powered Captain Seats* exist exclusively in **High SUVs (Safari/XUV700)** and are irrelevant to **Mid-Hatchbacks (Altroz/Swift)**.
  * EV-specific features (*Liquid-Cooled Battery Packs, Multi-Mode Regeneration*) are irrelevant to standard ICE powertrains.
* **The Rule:** The table dynamically loads **all features active within the selected segment**.
  * When **Sub-Compact SUV** is selected, every feature associated with competing models in that segment (Tata Nexon, Hyundai Venue, Kia Sonet, Maruti Brezza, Mahindra 3XO) is rendered.
  * Switching to **Mid SUV** or **High SUV** instantly re-queries and populates the table with all features mapped to those vehicle classes.

---

## 3. Column-by-Column Specification

| Column Header | Description & Data Source | Formula / Derivation | Example Row (ESC) | Example Row (Halogen Fog) |
| :--- | :--- | :--- | :--- | :--- |
| **Feature Name** | Canonical specification title | Extracted from `features.feature_name` | `Electronic Stability Control (ESC)` | `Halogen Fog Lamps` |
| **Category** | Functional vehicle domain | Normalized category taxonomy | `Safety` | `Exterior` |
| **2018 Fitment** | 2018 baseline market penetration | % of segment variants standardizing feature in 2018 | `11.3%` | `78.4%` |
| **2022 Fitment** | Mid-horizon diffusion milestone | % of segment variants standardizing feature in 2022 | `58.6%` | `38.1%` |
| **2026 Fitment** | Current market penetration | % of segment variants standardizing feature in 2026 | `88.4%` | `10.4%` |
| **8-Yr Change ($\Delta$)** | Net percentage-point adoption shift | $\Delta = \text{Fitment}_{2026} - \text{Fitment}_{2018}$ | `+77.1%` (Green Badge) | `-68.0%` (Red Badge) |
| **2026 Entry Floor** | Minimum vehicle acquisition barrier | $\min(\text{Prices of variants with Feature})$ | `Rs. 6.99 L` | `Rs. 5.99 L` |
| **Momentum Score** | Tri-Factor Momentum Index (0–100) | Multi-variable weighted index | `95` (Blue Bar) | `16` (Red Bar) |
| **Lifecycle Stage** | Operational quadrant classification | Automated rule classification | `Accelerating` (Blue Badge) | `Declining` (Red Badge) |

---

## 4. Mathematical & Algorithmic Formulations

### (A) Net Adoption Velocity ($\Delta$)
Measures the directional movement and magnitude of feature diffusion across the 8-year span:

$$\Delta = P_{2026} - P_{2018}$$

* If $\Delta > 0$, the feature is expanding its footprint across trim levels.
* If $\Delta < 0$, the feature is in structural decline, being phased out or replaced by modern technology.

---

### (B) Entry Floor Price Derivation
Calculates the lowest capital outlay required by an end-consumer to acquire any variant offering the feature within the segment:

$$\text{Floor Price}(f) = \min_{v \in V_{\text{active}}} \left\{ \text{Price}(v) \mid \text{Variant } v \text{ equips Feature } f \right\}$$

This isolates the exact entry barrier for consumers seeking that equipment.

---

### (C) Tri-Factor Momentum Score Synthesis
The 0–100 score displayed in the progress bar combines:
1. **Adoption Velocity ($V$):** $\Delta = P_{2026} - P_{2018}$
2. **Hedonic Valuation ($\beta$):** Regression coefficient reflecting willingness-to-pay from transaction pricing.
3. **Current Volume ($S$):** Active penetration rate $P_{2026}$.

$$\text{Momentum Score} = \text{Normalize}\left( w_1 \cdot V + w_2 \cdot \beta + w_3 \cdot S \right) \in [0, 100]$$

---

### (D) Lifecycle Stage Determination Rules

The table evaluates each row against four deterministic rules to assign the lifecycle badge:

```
┌────────────────────────────────────────────────────────┬──────────────────────┐
│ Criteria                                               │ Lifecycle Badge      │
├────────────────────────────────────────────────────────┼──────────────────────┤
│ Δ >= +35.0% AND Score >= 80                            │ Accelerating (Blue)  │
│ P_2026 > 75.0% AND Δ >= 0                              │ Mature (Green)       │
│ P_2026 < 50.0% AND Δ > 0 AND 50 <= Score < 85          │ Emerging (Amber)     │
│ Δ < 0.0% AND Score < 30                                │ Declining (Red)      │
└────────────────────────────────────────────────────────┴──────────────────────┘
```

---

## 5. Interactive Real-Time Search & Filtering

* **Instant Search Filter:** The top search input (`#tableSearch`) executes real-time filtering:
  ```javascript
  const filtered = features.filter(f => 
    f.name.toLowerCase().includes(query) || 
    f.cat.toLowerCase().includes(query)
  );
  ```
* Users can instantly filter by feature name (e.g., `"Sunroof"`, `"ADAS"`, `"Camera"`) or by broad category (e.g., `"Safety"`, `"Comfort"`, `"Infotainment"`).

---

## 6. Strategic Utility for Tata Motors Leadership

1. **Granular Component Audit:**  
   Enables vehicle line directors and chief engineers to inspect the empirical adoption history, current floor price, and lifecycle maturity of any individual component.
2. **Competitive Parity Verification:**  
   Allows product planning teams to ensure upcoming Tata vehicle variants match or exceed the segment penetration baseline ($P_{2026}$) for any given feature.
3. **Transparent Evidence Base:**  
   Eliminates guesswork and subjective opinion from executive trim-packaging reviews by providing hard, reproducible time-series data.

