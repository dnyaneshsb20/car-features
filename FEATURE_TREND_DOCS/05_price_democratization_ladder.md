# Chart 2: Price Democratization Ladder (Floor Price in Rs. Lakhs)

> **Dashboard Reference:** `FEATURE_TREND_DEMO.html` > Charts Grid (Chart 2)  
> **Visual Type:** Clustered Comparative Bar Chart (Chart.js)  
> **Subtitle:** Historical entry-level price required to acquire feature

---

## 1. What This Chart Displays

The **Price Democratization Ladder** visually tracks the deflation of entry barriers across top premium automotive features over time.

It answers a fundamental competitive pricing question:
> *"How much capital did an Indian consumer need to spend in 2018 to acquire a specific premium feature, versus how accessible that exact feature has become in 2026?"*

### Visual Breakdown:
* **X-Axis (Horizontal):** The top 5 high-impact democratized features within the active segment:
  1. *Electronic Stability Control (ESC)*
  2. *ADAS Level 2*
  3. *360 Surround View Camera*
  4. *Electric Sunroof*
  5. *Ventilated Front Seats*
* **Y-Axis (Vertical):** Ex-showroom vehicle floor price in Indian Rupees (₹ Lakhs) spanning from `Rs. 0L` to `Rs. 25L`.
* **Paired Bars per Feature:**
  * ⚪ **Grey Bar (`#cbd5e1`):** **2018 Entry Floor** — The minimum ex-showroom vehicle price required to access the feature in 2018.
  * 🔵 **Blue Bar (`#1d4ed8`):** **2026 Entry Floor** — The minimum ex-showroom price required to purchase any variant equipped with the feature in 2026.

---

## 2. Mathematical Formulations & Derivations

### (A) Floor Acquisition Price Definition
The Floor Price does not represent the cost of the isolated component or optional accessory. It denotes the **minimum ex-showroom price of the lowest-priced vehicle variant that includes the feature as standard factory equipment**:

$$\text{Floor Price}(f, t) = \min_{v \in V_t(f)} \left\{ \text{Price}(v) \right\}$$

Where:
* $V_t(f)$ = Set of all cataloged vehicle variants in the segment during year $t$ where Feature $f = \text{True}$.
* $\text{Price}(v)$ = Ex-showroom price of variant $v$ in Lakhs.

### (B) Absolute Price Deflation Gap ($\Delta P$)
Measures the nominal rupee reduction in the entry threshold:

$$\Delta P(f) = \text{Floor Price}_{2018}(f) - \text{Floor Price}_{2026}(f)$$

* **Sunroof Deflation:** $₹ 18.50\text{L} - ₹ 7.99\text{L} = \mathbf{₹ 10.51\text{ Lakhs Drop}}$
* **360° Camera Deflation:** $₹ 18.30\text{L} - ₹ 10.49\text{L} = \mathbf{₹ 7.81\text{ Lakhs Drop}}$
* **Ventilated Seats Deflation:** $₹ 22.00\text{L} - ₹ 11.49\text{L} = \mathbf{₹ 10.51\text{ Lakhs Drop}}$
* **ADAS Level 2 Deflation:** $₹ 20.90\text{L} - ₹ 11.99\text{L} = \mathbf{₹ 8.91\text{ Lakhs Drop}}$

### (C) Relative Entry Barrier Collapse Percentage (% Drop)
$$\text{Drop \%}(f) = \left( \frac{\Delta P(f)}{\text{Floor Price}_{2018}(f)} \right) \times 100$$

---

## 3. Selection Filter: How Are These 5 Features Chosen?

The engine dynamically filters the segment catalog to identify the 5 representative features displayed on the ladder:

1. **Threshold Filter (`price > 6.0`):**  
   Excludes baseline commodities (e.g., standard power windows, central locking, rear parking sensors) where floor prices are simply the base car price (₹5–6L). Only features with premium historical pedigree qualify.
2. **Deflation Magnitude Sorting:**  
   Candidate features are ranked by the absolute and relative drop in floor price between the baseline year and current year.
3. **Top 5 Slicing:**  
   The top 5 ranked items are formatted and rendered on the ladder canvas.

---

## 4. Segment-Wise Ladder Variations

When switching between segments, the ladder re-calibrates to reflect segment-specific price boundaries:

| Segment | Top Democratized Features | 2018 Floor | 2026 Floor | Net Entry Barrier Drop |
| :--- | :--- | :--- | :--- | :--- |
| **Sub-Compact SUV** | Sunroof, 360° Cam, Ventilated Seats, ADAS L2, ESC | ₹18.5L – ₹22.0L | ₹6.99L – ₹11.99L | **-48% to -58%** |
| **Mid SUV** | Panoramic Sunroof, Full ADAS L2, EPB, 10.25" Cockpit, Ventilated Seats | ₹24.0L – ₹32.0L | ₹11.50L – ₹15.99L | **-45% to -52%** |
| **High SUV** | Ventilated 2nd Row Seats, ADAS L2+, Voice Pan Sunroof, 7 Airbags | ₹32.0L – ₹60.0L | ₹15.49L – ₹21.49L | **-40% to -64%** |
| **Mid Hatch** | Single Pane Sunroof, Wireless Charger, ESC Standard, 6 Airbags | ₹12.0L – ₹16.0L | ₹6.20L – ₹7.99L | **-45% to -55%** |

---

## 5. Strategic & Pricing Utility for Tata Motors

1. **Mapping Consumer Psychological Price Thresholds:**  
   The ladder provides Tata Motors' Product Planning and Revenue Management teams with clear market ceilings for packaging features into vehicle personas:
   * **The ₹8 Lakh Threshold:** Consumers now expect Sunroof availability (addressed by *Nexon Smart+ S*).
   * **The ₹10–11 Lakh Threshold:** Consumers expect 360° Cameras and Connected Car suites (addressed by *Nexon Creative*).
   * **The ₹12–14 Lakh Threshold:** Consumers expect Level 2 ADAS and Seat Ventilation (addressed by *Nexon Fearless+*).
2. **Margin Protection & De-risking Trim Packaging:**  
   Prevents Tata Motors from overcharging for a feature that the market has already democratized, which would otherwise lead to customer perception of poor value versus Hyundai, Kia, or Mahindra.
3. **Bill of Materials (BOM) Target Costing:**  
   Informs engineering procurement targets: if competitor entry pricing for 360° cameras is ₹10.49L, the Tier-1 component sourcing cost must align to sustain variant gross margins at that retail price point.

