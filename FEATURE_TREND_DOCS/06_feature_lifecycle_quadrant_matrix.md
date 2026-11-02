# Feature Lifecycle 4-Quadrant Matrix

> **Dashboard Reference:** `FEATURE_TREND_DEMO.html` > Matrix Section  
> **Visual Type:** 4-Quadrant Responsive Classification Grid  
> **Subtitle:** Automated classification based on Market Saturation (%) and Tri-Factor Momentum Score

---

## 1. Architectural Concept: Technology Lifecycle in Automotive

Every automotive feature undergoes an evolutionary lifecycle: it is introduced in niche applications (**Emerging**), diffuses rapidly through consumer demand (**Accelerating**), reaches universal baseline adoption (**Mature / Table-Stakes**), and is eventually superseded by newer technologies (**Declining / Obsolete**).

The **4-Quadrant Matrix** automatically evaluates each cataloged feature and assigns it into one of four operational quadrants:

```
┌───────────────────────────────────────────────┬───────────────────────────────────────────────┐
│  🔵 QUADRANT 1: Accelerating Megatrends       │  🟢 QUADRANT 2: Mature / Table-Stakes         │
│     Rapid adoption, high economic weight      │     >75% Saturation, baseline expectation     │
├───────────────────────────────────────────────┼───────────────────────────────────────────────┤
│  🟡 QUADRANT 3: Emerging Tech / Differentiator│  🔴 QUADRANT 4: Declining / Phasing Out       │
│     <40% Saturation, strong growth momentum   │     Negative growth, cost deletion targets    │
└───────────────────────────────────────────────┴───────────────────────────────────────────────┘
```

---

## 2. Numerical Badges: What They Mean & How They Are Calculated

Next to each feature chip, an integer badge is displayed (e.g., `ESC 95`, `ADAS 93`, `Sunroof 88`, `Halogen Fog 16`).

### (A) Definition
These badges represent the **Tri-Factor Momentum Score (0 to 100)**, measuring the strategic vitality, consumer pull, and diffusion velocity of that specific feature in the market.

### (B) Visual Badge Thresholds:
* 🔵 **Blue Badge (`Score >= 85`):** Hyper-Growth & Megatrend status (e.g., ESC: **95**, ADAS L2: **93**, 360° Camera: **89**, Sunroof: **88**).
* 🟢 **Green Badge (`60 <= Score < 85`):** Established benchmark or high-potential differentiator (e.g., 6 Airbags: **92**, TPMS: **82**, Ventilated Seats: **84**, Wireless Charger: **81**).
* 🔴 **Red Badge (`Score < 30`):** Phasing-out or obsolete status (e.g., Halogen Fog: **16**, Manual Day/Night Mirror: **20**, CD/Aux: **6**).

### (C) Tri-Factor Mathematical Synthesis
The score combines three distinct data streams:
1. **Adoption Velocity ($V$):** Net percentage-point market growth between baseline year and current year:
   $$\Delta P = P_{2026} - P_{2018}$$
2. **Hedonic Valuation ($\beta$):** Cross-sectional price elasticity derived from vehicle transaction pricing regression:
   $$\ln(\text{Price}) = \alpha + \sum \beta_i \cdot \text{Feature}_i + \epsilon$$
   A high $\beta$ (e.g., $\beta = 0.088$ for ESC/ADAS) indicates consumers place premium economic value on the feature.
3. **Current Market Volume ($S$):** Active fitment percentage across all competing variants in the segment ($P_{2026}$).

Normalizing and blending these factors on a 0–100 scale produces the **Tri-Factor Momentum Score**.

---

## 3. Scope of Display: Are All Features Rendered Here?

* **No. The matrix displays a curated set of 15 to 25 High-Impact Strategic Features.**
* **Rationale:** A modern passenger vehicle catalog contains 250+ individual attributes (door handles, cup holders, glove boxes, child locks, sun visors, etc.). Rendering all 250+ items inside the 4 quadrant boxes would result in severe visual clutter.
* **Master Catalog Access:** All remaining cataloged features across every category are fully searchable, filterable, and viewable in the **Master Feature Specification Table** immediately below this matrix.

---

## 4. Automated Classification Logic: How Features Are Assigned to Quadrants

The classification engine processes each feature using explicit deterministic boundary rules:

### 🔵 Quadrant 1: Accelerating Megatrends
* **Boundary Rules:**
  $$\Delta P \ge +35\% \quad \text{AND} \quad \text{Momentum Score} \ge 80$$
* **Market Behavior:** Features exhibiting explosive velocity across mid-tier trims.
* **Representative Features:** Electronic Stability Control (ESC: 95), ADAS Level 2 (93), 360° Surround View Camera (89), Electric Sunroof (88), Wireless Smartphone Charger (81).
* **Strategic Action for Tata Motors:** **Fast-track engineering fitment and standardize across mid-tier variants (Pure / Creative trims) to protect market share.**

---

### 🟢 Quadrant 2: Mature / Table-Stakes
* **Boundary Rules:**
  $$P_{2026} > 75\% \quad \text{AND} \quad \Delta P \ge 0$$
* **Market Behavior:** Baseline consumer expectations. Omission leads to immediate showroom rejection.
* **Representative Features:** 6 Airbags Standard (92), Android Auto & Apple CarPlay (91), All-LED DRL Headlamps (85), Connected Car Tech (86), TPMS (82), Follow-Me-Home Headlamps (72).
* **Strategic Action for Tata Motors:** **Mandatory baseline. Must remain standard across 100% of the vehicle portfolio.**

---

### 🟡 Quadrant 3: Emerging Tech / Differentiator
* **Boundary Rules:**
  $$P_{2026} < 50\% \quad \text{AND} \quad \Delta P > 0 \quad \text{AND} \quad 50 \le \text{Momentum Score} < 85$$
* **Market Behavior:** High-potential features currently diffusing through premium/flagship trims.
* **Representative Features:** Ventilated Front Seats (84), Air Purifier with AQI Display (62), Paddle Shifters (68).
* **Strategic Action for Tata Motors:** **Package as unique selling propositions (USPs) in top trims (Fearless persona) to outmaneuver competitors.**

---

### 🔴 Quadrant 4: Declining / Phasing Out
* **Boundary Rules:**
  $$\Delta P < 0 \quad \text{AND} \quad \text{Momentum Score} < 30$$
* **Market Behavior:** Technologies experiencing negative growth, displaced by modern equivalents.
* **Representative Features:**
  * *Halogen Fog Lamps (16):* Fitment dropped from 78.4% to 10.4% (displaced by All-LED projector fog lamps).
  * *Manual Day/Night Mirror (20):* Fitment dropped from 88.5% to 22.1% (displaced by Auto-Dimming IRVM).
  * *CD / Aux-in Audio Player (6):* Fitment dropped from 42.5% to 0.0% (displaced by touchscreen infotainment).
* **Strategic Action for Tata Motors:** **Target for aggressive Bill-of-Materials (BOM) cost reduction. Eliminate from specifications to save manufacturing cost.**

---

## 5. Segment & Fuel Dynamic Updates

When the user selects a different segment control, the matrix dynamically recalculates and re-populates:

| Segment | Accelerating Features | Mature Features | Emerging Features | Declining Features |
| :--- | :--- | :--- | :--- | :--- |
| **Sub-Compact SUV** | ADAS L2, 360° Cam, Sunroof, ESC, Wireless Charger | 6 Airbags, Android Auto/CarPlay, TPMS, LED DRLs | Ventilated Front Seats, Air Purifier, Paddle Shifters | Halogen Fog Lamps, CD Player, Manual Day/Night Mirror |
| **Mid SUV** | Panoramic Sunroof, 360° Cam, ADAS L2, EPB, Digital Cockpit | 10.25" Touchscreen, Wireless Auto/CarPlay, Rear Disc Brakes, Ventilated Seats | Air Purifier AQI, Ambient Lighting | Halogen Headlamps, Manual Handbrake |
| **High SUV** | ADAS L2+, Ventilated 1st & 2nd Row Seats | Voice Panoramic Sunroof, 12.3" Dual HD Cockpit, 7 Airbags, ESP | Memory Seats with Welcome Gesture | Analog Tripmeter, Manual Tailgate |
| **Mid Hatch** | ESC Standard, Wireless Phone Charger | Android Auto/CarPlay, 6 Airbags Standard | Single Pane Sunroof, 360° Surround Camera | Halogen Headlamps, Single Din Stereo |

---

## 6. Executive & Strategic Value for Tata Motors

1. **Precision R&D Allocation:** Focuses engineering resources exclusively on Quadrants 1 & 3 (Accelerating and Emerging technologies) where competitive market share is won or lost.
2. **Defensive Benchmarking:** Ensures no vehicle model goes to market with deficiencies in Quadrant 2 (Mature Table-Stakes).
3. **Direct Bill-of-Materials (BOM) Cost Optimization:** Identifies obsolete components in Quadrant 4 that can be safely phased out, saving significant manufacturing costs per vehicle.

