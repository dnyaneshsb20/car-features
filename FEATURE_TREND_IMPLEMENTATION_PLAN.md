# Feature Trend Analysis: repository audit and implementation plan

Prepared: 18 October 2026, Asia/Kolkata. Scope: inspection and planning only.

Repository root: `C:/Feature Work/car-features`. All proposed repository paths below resolve under this root. Existing application code, datasets, scraper state and deployment configuration were not changed by this audit.

## 1. Recommendation and decision status

Build on the existing React/TypeScript, FastAPI and SQLite application. Start with a reviewed **current equipment baseline for Creta and Seltos, eight feature definitions and all eligible equipment configurations**. Show comparison, missing evidence, entry prices and calculation details first. Add historical change only when two comparable, dated observations pass review.

**Finding:** multiple recoverable dataset revisions exist. **Verified dated feature observations have not yet been established.** The working database, two archived databases and two Git revisions provide useful retrospective leads, but no row-level equipment effective dates, retrieval dates or source evidence. Packaging or commit dates cannot supply those missing facts.

**Proposed decisions:** use model-level standard offering as the headline availability measure after source verification; retain configuration-level details; make percentage-point change the primary historical output; keep the provisional 0–100 score optional and unavailable without verified history. These are recommendations, not previously approved business definitions.

**Immediate blockers to verified historical results:** effective dates, source evidence, independently checked eligible rosters, configuration continuity and review of source corrections. Current exploratory calculations can be reproduced from local rows, but their source accuracy, freshness and standard/optional meaning remain unverified.

The existing untracked [research strategy](<C:/Feature Work/car-features/AUTOMOTIVE_FEATURE_TREND_ANALYSIS_RESEARCH_AND_STRATEGY.md:6>) is background, not implementation or approval evidence. Its historical schema and formulas need revision: model year and snapshot quarter are conflated at lines 228–233; the proposed status enum omits unknown at 265–275; standard, optional and package offering are combined at 308–311. Its accuracy percentages, historical coverage and feasibility assertions were not established by repository evidence. This plan follows the later handoff's narrower requirements.

## 2. Audit scope and current implementation

No root or ancestor `AGENTS.md` was found. The only repository instruction file found was `For Dynanesh Mobile/AGENTS.md`, scoped to the separate mobile app and read during inspection. Existing root documentation uses root-level Markdown plans, so this document follows that convention.

Inspection covered the three application source trees, both backends, scraper/export code, actual Excel cells, the local SQLite schema and rows, ZIP data members, Git-stored database blobs, URL metadata, available tests and source permission records. SQLite was opened with `mode=ro&immutable=1` and query-only settings. Archived/Git databases were deserialized into memory. No application was imported or started: router imports initialize comparators and ML training, so importing it would not be a clean read-only profiling method. No scraper, reset, migration, production connection or deployment was run.

### Application map

| Component | Repository evidence | Finding / reuse decision |
| --- | --- | --- |
| Primary deployment candidate | [vercel.json](<C:/Feature Work/car-features/vercel.json:3>) selects `frontend` and `backend` | Strongest local indication of intended web entry point; actual deployed frontend remains to be confirmed. |
| Root React app | [App.tsx](<C:/Feature Work/car-features/frontend/src/App.tsx:249>) | Six tools selected by local mode state, with ICE/EV mode. Add a seventh analysis tool within this app if it is the maintained deployment. |
| Fuller desktop app | [App.tsx](<C:/Feature Work/car-features/For Dynanesh/src/App.tsx:159>) and `For Dynanesh/src/pages/Competitive-Intelligence/BrandIntelligence/BrandIntelligence.tsx:163` | Separate SPA at `/spiroai-pv/competitiveintelligence/brand-intelligence`; richer minimum-price/fuel functionality. Do not maintain both integrations without a deployment decision. |
| Mobile app | `For Dynanesh Mobile/App.tsx:75`, `src/pages/CompetitiveIntelligence.tsx:31` | Separate Expo implementation; defer parity. Its instructions reference Expo v57 while its package declares `~54.0.0`; resolve before mobile implementation. |
| FastAPI | [main.py](<C:/Feature Work/car-features/backend/main.py:15>) and [router](<C:/Feature Work/car-features/backend/brand_intelligence_module/brand_intelligence_main_router.py:38>) | Includes comparison router; initializes ICE/EV engines at import. Reuse framework, not import side effects in metric tests. |
| Database | [db_utils.py](<C:/Feature Work/car-features/backend/brand_intelligence_module/db_utils.py:4>) | Local SQLite, despite legacy MySQL/Excel comments. Existing database technology is sufficient for the pilot. |
| Current equipment tools | `PricePoint.py`, `MinimumPriceFeature.py`, `FeaturePriceBucket.py`, `CompetitiveGap.py`, `MarketPositioning.py`, `ml_scoring.py`, `VariantSimulator.py` | Existing comparisons, feature-price accessibility, gaps and scores; no date-selected fitment history or endpoint Trend Score found. |
| Offer time series | [routes.py](<C:/Feature Work/car-features/backend-MarketIntell/app/routes.py:160>) and `business_logic.py:170` | Monthly maximum promotional offers, not feature adoption. Keep separate. |

No feature-trend component, observation-selection API, historical equipment table or `trend_score` implementation was found in the inspected application scopes. Simulator change-detection snapshots and unrelated news/offer charts do not provide feature history. No first-party automated test suite or test runner configuration was found outside dependency/build/Git trees.

### One complete existing comparison flow

1. `Data Scraper/car_scraper_production_mysql.py:1456–1552` extracts feature cells and saves through `save_to_db_4nf()`.
2. Lines 824–905 select the local SQLite database and upsert `variants.price_lakhs` and `variant_features.feature_value`. Lines 965–1076 separately replace a model block in the Excel export.
3. [MinimumPriceFeature.tsx](<C:/Feature Work/car-features/frontend/src/components/MinimumPriceFeature.tsx:89>) requests `/first-dropdown`, `/second-dropdown`, `/third-dropdown`, then `/search_by_feature` at line 179 with `module="menu4", action="logic"`.
4. `brand_intelligence_main_router.py:176–197` dispatches to `MinimumPriceFeature.menu4_logic()`; [MinimumPriceFeature.py](<C:/Feature Work/car-features/backend/brand_intelligence_module/MinimumPriceFeature.py:302>) joins feature, variant, model and company, filters values and selects minima at 343–357.
5. Its response contains `company_min` and `model_min`, with display names and price strings. The root frontend renders these at lines 434–506 and reparses the first numeric substring of price strings for sorting/export. It receives no source, date, configuration ID or denominator.

The handoff's `/segments`, `/cars` and `/menu4` endpoint names are historical clues, not the current contract. Reuse the actual shared dropdown patterns where appropriate; add a separately typed trend API rather than another loosely validated dispatch action.

Production routing also needs checking: [util.ts](<C:/Feature Work/car-features/frontend/src/util.ts:1>) points at localhost, while root deployment configuration routes the backend under `/_/backend`. The absolute URL bypasses the Vite `/api` proxy. This audit did not test a running deployment.

## 3. Actual data inventory and time semantics

### Working SQLite database

File: [car_scrapping_export.db](<C:/Feature Work/car-features/backend/brand_intelligence_module/car_scrapping_export.db>). Size: 6,197,248 bytes. SHA-256: `cf52376a0bab196c1477d448c4e472bcbc9e5528f7a75be601f1c00245d7a158`.

| Table | Rows | Actual fields relevant to analysis |
| --- | ---: | --- |
| `companies` | 16 | `company_id`, `company_name` |
| `segments` | 6 | `segment_id`, `segment_name` |
| `vehicle_types` | 2 | `vehicle_type_id`, `type_name`: ICE / EV |
| `car_models` | 67 | `model_id`, company/segment/type foreign keys, `model_name` |
| `variants` | 1,353 | `variant_id`, `model_id`, `variant_name`, `price_lakhs REAL`, `variant_tag` |
| `feature_categories` | 12 | `category_id`, `category_name` |
| `features` | 286 | `feature_id`, `category_id`, `feature_name` |
| `variant_features` | 175,384 | `(variant_id, feature_id)` primary key, `feature_value TEXT` |

`sqlite_sequence` is an additional internal table, not automotive data. Integrity check returned `ok`; foreign-key check returned zero violations. Unique keys prevent duplicate stored variant/feature keys, but do not prove semantic identity or source completeness.

ICE: 46 models, 1,193 variants, 152,968 values. EV: 21 models, 160 variants, 22,416 values. Segments are `Sub compact SUV`, `Compact SUV`, `Mid SUV`, `High SUV`, `Mid Hatch`, `Entry Sedan`. The 12 categories include powertrain, dimensions, Charging and ADAS, so the handoff's seven broad categories cannot be copied directly.

There are **no market, model-year, generation/facelift, effective-date, retrieval-date, source URL/page, standard/optional status, package-price, active-variant or review fields** in these tables. Fuel and transmission are feature values, not structured configuration dimensions. Numeric IDs are local keys; name-based upserts and the reset utility mean they are not durable cross-dataset identities by themselves.

### Excel exports actually inspected

Each OEM sheet contains repeated model blocks: a `Model Name / Feature Category / Feature / variant columns` header, feature rows, and PRICE/TAG metadata rows. Category cells need forward filling **within each model block only**. Blank columns outside a block's actual variant headers are padding, not unknown configurations.

| File | OEM sheets / model blocks | Distinct configurations | Equipment/spec cells | PRICE + TAG cells |
| --- | --- | ---: | ---: | ---: |
| [Variant_Features_ICE.xlsx](<C:/Feature Work/car-features/Data Scraper/Variant_Features_ICE.xlsx>) | 14 / 46 | 1,137 | 158,082 | 2,274 |
| [Variant_Features_EV.xlsx](<C:/Feature Work/car-features/Data Scraper/Variant_Features_EV.xlsx>) | 9 / 21 | 159 | 23,196 | 318 |
| Combined | 67 blocks | 1,296 | 181,278 | 2,592 |

Across populated block cells, zero blank values, zero formulas and zero duplicate `(OEM, model, variant header, filled category, feature)` keys were found. This is an export-shape check, not proof of complete equipment coverage: exports contain 13,072 `Not Available` equipment cells.

ICE sheets and configuration counts: TATA 426; HYUNDAI 199; MARUTI SUZUKI 165; RENAULT 41; NISSAN 28; TOYOTA 50; KIA 61; MAHINDRA 89; SKODA 11; VOLKSWAGEN 11; JEEP 14; MG MOTOR 11; HONDA 17; CITROEN 14. These total 1,137. EV sheets: TATA 59; CITROEN 3; MAHINDRA 33; MG MOTOR 19; HYUNDAI 29; MARUTI SUZUKI 4; VINFAST 8; TOYOTA 1; BYD 3, totaling 159.

Workbook properties: ICE created `2026-10-17 02:11:15`, modified `03:51:44`; EV created `03:52:23`, modified `03:58:57`. No timezone is stored in those properties. They describe workbook processing, not an equipment effective date. The exports have no dated observation axis. `Car_segments.xlsx` and the older `App.js/api.js` files named in the handoff were not found as current inputs.

### Recoverable dataset revisions

| Artifact | Artifact timestamp, not effective date | Models | Variants | Feature values |
| --- | --- | ---: | ---: | ---: |
| `backend.zip` → `backend/car_scrapping_export.db` | ZIP member 25 Aug 2026 19:43:48, timezone unknown | 60 | 1,151 | 150,331 |
| `Brand Intelligence backend for deployment.zip` → `backend/brand_intelligence_module/car_scrapping_export.db` | ZIP member 29 Sep 2026 22:36:44, timezone unknown | 66 | 1,279 | 166,333 |
| Git `17d42b7`, primary DB path | Commit 1 Oct 2026 01:05:18 +05:30 | 66 | 1,279 | 166,333 |
| Git `498981e`, primary DB path | Commit 12 Oct 2026 23:13:36 +05:30 | 67 | 1,301 | 169,125 |
| Working DB | Audited 18 Oct 2026; row dates absent | 67 | 1,353 | 175,384 |

Deployment ZIP DB and Git `17d42b7` are byte-identical: SHA-256 `b682fd330fb45a4545a4029f4c8e1f6c24f05f9929582b635f22bf643d7da30e`. They are one dataset revision, not independent observations. August ZIP DB hash: `0174e594c6414c1ebfafd61d5ab9f34f9f37034239d79d3f7b2b2d7635b596e5`. October 12 DB hash: `c69fb9a75bf6420f51b3de2a8907eab02c22d2da16e57d5eb143aef95d2b3557`.

All have undated current-state schemas. Against the working DB, exact five-part name keys share 120,480 facts with the August ZIP, of which 627 values differ. The September/deployment revision shares all 166,333 of its keys, of which 272 values differ. These are **dataset differences**, not verified additions/removals. Example: Kiger width changes from `1750 mm` to `1912 mm`, and some Yes values become Wireless. Definition changes, corrections and extraction changes must be investigated before product-change labels.

### Other data and missing supporting materials

| Source | Profile / semantics | Use |
| --- | --- | --- |
| `Data Scraper/model_urls_registry.json` | 67 models; `url`, `source`, `last_updated`; 17 Oct 2026 07:36:12–07:37:11, timezone unspecified | Model-page discovery only. `source=sitemap/manual` is not source verification or a rights grant. |
| `Data Scraper/sitemap_cache.json` | 296 groups / 2,146 URLs; epoch timestamp corresponds to 17 Oct 2026 02:04:27 UTC | Discovery cache; not historical feature records. |
| `Data Scraper/debug_captures` | 55 HTML + 55 PNG; 48 HTML files are 39-byte empty documents | Failure diagnostics. Seven larger HTML files are potential evidence leads, not accepted observations. |
| `backend-MarketIntell/offer_intelligence.csv` | 15,644 rows; inspected with Windows-1252 decoding after UTF-8 failed; Year values 2025/2026, Month, heterogeneous Date Range, OEM/model/dealer, offer fields, Source Link | Separate promotional dataset. Not sales, actual transaction prices, equipped configurations or market-weighted fitment. Monetary Value/Source Link populated, but Consumer Offer blank in 8,487 rows and Exchange Bonus blank in 14,786. Completeness does not validate offer interpretation. |
| Offer backend's default source | `backend-MarketIntell/app/main.py:27–44` defaults to `For Dynanesh/src/data/marketingintelligence-data.ts`; `data.py:95–105` supports CSV/fallback | CSV counts above are not a claim that all those rows are served in the running app. Existing offer logic also filters EVs and competitor scope. |
| Honda City/ZR-V PDFs, earlier PDF/DOCX research reports | Not present in the inspected repository, ZIP data inventory or supplied attachment directory, which contains the handoff text only | Relevant pages could not be visually verified. Report claims in the handoff are not accepted local facts. No PDF-derived historical backfill is included. |

No source permission register or customer JATO entitlement was found in the inspected files. This says nothing about agreements held outside the repository.

## 4. Data-quality findings and concrete evidence

| Finding | Measured evidence | Consequence |
| --- | --- | --- |
| Database and exports disagree on roster | DB 1,353 versus Excel 1,296 configurations; 57 DB configurations are not in current export blocks | Do not select one as complete without review. Disappearance may reflect failure, rename or discontinuation. |
| Likely name-based identity duplication | Scorpio-N has 62 DB variants versus 31 exported; 31 pairs differ only by added `Scorpio-N ` prefix, e.g. `Scorpio N Z2 Diesel MT` / `Scorpio-N Scorpio N Z2 Diesel MT` | Candidate aliases, not 31 confirmed distinct configurations. Verify equipment, fuel/transmission and lineage before merging. Glanza also has 22 DB rows versus 13 exported. |
| Unresolved export statuses | 12,973 equipment keys exist only in Excel, all `Not Available`; 7,079 DB equipment keys are absent from Excel | Missing export statuses must remain unknown. DB-only facts may be stale; absence from one file does not establish removal. |
| Conflicting shared facts | Of 168,305 shared equipment keys, 99 have Excel `Not Available` against populated DB values: 98 Harrier/Safari NCAP-rating values versus `5 Star`, one Sierra fuel-tank value versus `50 Litres` | No automatic latest-file-wins policy. Quarantine conflicting claims and record resolution evidence. One additional `✔` versus `YES` difference is casing/encoding only. |
| Null-free table hides missing observations | DB has 0 null/blank values but only 942 rows for Ventilated Seats, 1,020 for 360 View Camera, and 1,235 for Touchscreen Size across 1,353 variants | Absent feature rows are unknown unless applicability/absence is evidenced. These counts are not global feature denominators. |
| Mixed encodings and typed values | DB: 78,342 `Yes`, 26,719 `No`, 70,323 other values. Also `NA` 10, numeric-text `0` 13, `no inch` 7 / `No inch` 2; 17 text values mention optional | Per-feature parsing is required. Zero can be a real typed value. Optional information embedded in prose is not an equipment status for the whole field. |
| Non-equivalent names / categories | `Additional Features` occurs under four categories; `Inbuilt APPs` under two. Wireless Phone Charging ID 105 differs from Wireless Charging ID 95708 | Use canonical definition + category + predicate, not name-only deduplication. Do not use ML co-occurrence to assert semantic equivalence. |
| Prices pass basic checks only | All 1,353 prices positive/non-null, range 4.70–34.49 lakh | Does not prove price accuracy or comparability. Currency, location, tax basis and valid date are absent; `REAL` lacks exact decimal semantics. |
| Prices can be parsed incorrectly in future imports | Scraper `parse_price()` at 813–822 takes first number, returns 0.0 on failure; crore units are ignored; card path at 1332–1334 appends Lakh | Reject missing/ambiguous units; parse rupee/lakh/crore deliberately. Current positive values do not exercise those failure cases. |
| Stale facts survive partial extraction | Upserts at scraper 876–902 do not remove unseen variants/features. Failure at 1456–1468 returns `[]`, and save is still called at 1551–1552 | New price and old features can coexist. This explains a plausible divergence mechanism, not the proven cause of each observed discrepancy. |
| Display editions can affect equipment | Seltos DB includes `(O)`, X-Line, powertrain variants; Creta includes Summer Edition | Do not apply cosmetic/Opt exclusions by regex before reviewing equipment. Retain separate configurations beneath display trim grouping. |

### Real pilot audit fixtures

Stored ICE Mid SUV population is 13 models / 362 configurations. The proposed initial pilot is deliberately only **Creta and Seltos**, not a market or whole-segment estimate. Creta model ID 535 has 54 stored configurations; Seltos model ID 900 has 44. Excel has 54 and 38 respectively, making Seltos' six DB-only configurations a mandatory roster review.

| Exact feature / existing ID | Creta raw local values | Seltos raw local values | Proposed definition |
| --- | --- | --- | --- |
| 360 View Camera / 99 | Yes 25; No 29 | Yes 15; No 29 | Binary 360-degree camera; distinguish rear-only camera. |
| Ventilated Seats / 34 | Yes 25; No 29 | Yes 29; No 15 | At least front-seat ventilation; preserve location subtype. |
| Wireless Phone Charging / 105 | Yes 28; No 26 | Yes 32; No 12 | Phone charging, not vehicle wireless charging. |
| Sunroof / 76 | Panoramic 48; No 6 | Panoramic 32; No 12 | Predicate exactly panoramic roof under reviewed taxonomy. |
| Adaptive Cruise Control / 10774 | Yes 12; No 42 | Yes 13; No 31 | ACC specifically, not generic ADAS. |
| Automatic Emergency Braking / 116 | 54 missing rows | 44 missing rows | Unknown for both models. FCW ID 115 is not a substitute. |
| Electronic Stability Control (ESC) / 96 | Yes 54 | Yes 44 | ESC specifically. |
| Touchscreen Size / 108 | 8 inch 24; 10.25 inch 28; 2 missing | 10.25 inch 18; 12.3 inch 26 | Typed diagonal in inches; preserve No/unknown separately, no quality score. |

These are local-data checks, **not accepted STANDARD statuses or verified vehicle specifications**. The two missing Creta touchscreen records are variant 535 `Creta E`, stored ₹10.91 lakh, and variant 538 `Creta E Diesel`, ₹12.61 lakh.

Independent SQL minima among raw-positive rows, with sole minimum in each case:

| Feature / model | Stored minimum | Variant ID / exact name | Cross-check in ICE workbook |
| --- | ---: | --- | --- |
| Camera and ventilated seats / Creta | ₹16.33 lakh | 562 / `Creta SX Premium Summer Edition` | HYUNDAI `BA172` ventilation ✔, `BA244` price, `BA245` camera ✔ |
| Camera / Seltos | ₹17.02 lakh | 927 / `Seltos HTX A` | KIA `AB274` price, `AB275` camera ✔ |
| Ventilated seats / Seltos | ₹15.82 lakh | 919 / `Seltos HTK (O) iVT` | KIA `W213` ventilation ✔, `W274` price; `W275` camera ✖ |

The same raw camera data yields 2/2 models with a positive versus 40/98 configurations = 40.8163265…%. These answer different questions. Neither is sales-weighted fitment, and neither establishes current verified standard offering before source/roster review. AEB must yield insufficient data, not 0% adoption.

## 5. Capability matrix and MVP boundary

| Capability | With data as it stands | Required next step |
| --- | --- | --- |
| Inspect recorded model/variant/feature values and reproduce local minima | Available as a clearly labelled recorded-dataset exploration | Display version/hash, raw status and missing values; do not assert current date or standard/optional meaning. |
| Validated current competitor matrix and feature gaps | After specific cleaning/review | Resolve roster aliases/stale rows, accept canonical definitions and source-backed statuses. Unknown is not a competitor deficiency. |
| Model offering, configuration shares, coverage/bounds | After review | Independent eligible roster and appropriate accepted status rules; scopes and counts visible. |
| Lowest recorded equipped price | Mechanically available; verified entry price after review | Exact configuration match, comparable price basis/date and standard inclusion; flag incomplete-price search. |
| Trim progression | Limited current comparison after mapping | Preserve configurations, review trim order; do not infer transfer over time from sorted prices. |
| Archived dataset-difference report | Available for forensic review | Label artifact revisions and unresolved changes. No historical trend score. |
| Endpoint availability change and optional Trend Score | Requires additional dated/source evidence | Two accepted comparable snapshots, matched cohort, fixed definition and time window. |
| Launch/facelift additions/removals | Requires additional identity/history evidence | Explicit version relationship, comparable states and effective evidence at both dates. |
| Sales-weighted fitment, demand, willingness to pay | Unsupported | Configuration sales / option take rates or suitable independent research. |
| Price purchasing-power affordability | Unsupported by nominal prices alone | Consistent prices plus an explicitly chosen inflation/income comparison dataset. |
| Market sales, fuel/body shares, incentives | Separate / deferred | Offer rows are not sales or whole-market incentive data. Define those projects independently. |
| Forecasting / ML priority scores | Deferred | Adequate historical series, validation design and justified policy weights. No ML is needed for this MVP. |

MVP views: current matrix; availability and coverage with raw counts; entry price with configuration/evidence links; calculation drawer; and a history panel that explains the missing prerequisite without inventing dates or drawing interpolated history. When history becomes eligible, add two-date comparison and a reviewed change list. Defer feature rankings until a shared comparable cohort and window can be formed; two models are too narrow to characterize the segment.

Pilot choice: the 98 stored configurations and eight definitions above exercise binary values, subtypes, typed measurements, missing records, editions and price checks with only 784 expected configuration/feature slots. They also match the handoff's early Creta/Seltos suggestion. The intended eligible count is determined by review, not fixed at 98. Expand to five models only after this baseline passes; likely candidates already present are Grand Vitara, Elevate and Kushaq. Do not promise historical endpoints before checking dated evidence.

## 6. Metric dictionary and calculation rules

Every result must declare: market, geography, dataset/snapshot revision, supported effective date or interval, retrieval/knowledge cutoff, vehicle type, segment-policy version, eligible model/configuration IDs, edition exclusions, feature-definition version, standard/optional rule, price basis, price band and formula version. Country India / INR is a proposed scope based on source and price conventions, not a populated database dimension.

Default population after review: **model-level offering, meaning at least one eligible configuration includes the defined feature as standard**. The positively equipped configuration itself must satisfy fuel/transmission and price filters. Do not select a model because its base trim is in band and then use an equipped trim outside that band.

Model aggregation: Yes if any eligible configuration has an accepted STANDARD positive. No for this standard-offering question only if all relevant configurations are accounted for and verified not to include it as standard, or explicit equivalent model-wide evidence exists. An OPTIONAL-only configuration is a known negative for standard inclusion; preserve its optional status for the separate any-offering question. If there is no qualifying positive and a relevant configuration/equipment/price eligibility remains unresolved, classify Unknown. A verified positive can establish Yes despite unresolved siblings; report their separate configuration coverage. A justified model-wide NOT_APPLICABLE excludes that model; one inapplicable trim does not automatically exclude its whole model.

Let E = eligible units after justified N/A exclusions, Y = known Yes, N = known No, U = Unknown, K = Y+N, so E=Y+N+U. The eligible roster must not shrink to successfully extracted rows.

| Metric / question | Unit / filters | Formula and denominator | Unknown, optional, period and interpretation |
| --- | --- | --- | --- |
| Observed standard offering: how many covered models offer it as standard somewhere? | Model, fixed selected group and snapshot | `100*Y/K` | E=0 → not applicable; K=0 → insufficient data. Optional alone does not count as standard. This is not all-trim inclusion or sales fitment. |
| Known coverage | Same model question | `100*K/E` | Measures known classification share, not probability of correctness. Also show source-review and configuration coverage separately. |
| Missing-status offering bounds | Same roster | Lower `100*Y/E`; upper `100*(Y+U)/E` | Deterministic missing-data bounds, not statistical confidence intervals. Show Y,N,U,E and excluded IDs/reasons. |
| Standard / optional / absent shares | Configuration, same snapshot | Each known class count divided by known classified eligible configurations; show counts and unknown/E separately | Do not combine with model offering. N/A has evidence/reason. Optional is not half a point. Package dependency remains an attribute of optional/standard status. |
| Any offering, if requested | Configuration or model, explicitly selected | Positive = accepted STANDARD or OPTIONAL under satisfiable package rules; model aggregation follows same completeness rule | Label separately from standard inclusion. Optional acquisitions do not prove actual customer fitment. |
| Endpoint change | Same matched models, definition and two supported dates | `delta_pp=P_later-P_earlier` | Use models eligible and known at both dates for the point comparison. Show matched count / common eligible count / each full endpoint roster. If no matched models, unavailable. No annual-average claim. |
| Change bounds with incomplete endpoint status | Fixed common eligible roster | `[L_later-H_earlier, H_later-L_earlier]` | Conservative missing-data bounds; distinct from the matched-known point estimate, and may include zero. Never mix denominators silently. |
| Relative growth | Same point cohort/window | `100*(P_later-P_earlier)/P_earlier` | Earlier=0 → undefined, not infinity or 100%. Always retain percentage-point change. |
| Entry price | Configuration with accepted qualifying fitment inside the scope | Minimum comparable positive total price; return all tied IDs | Use standard price, or base plus required options/packages for explicitly optional acquisition. Unknown mandatory price → unavailable. Missing candidate prices mean lowest known price, not certified population minimum. |
| Nominal entry-price reduction | Comparable acquisition scope at two dates | `100*(old-new)/old`, old>0 | Require matching geography/basis/currency and supported dates. Not standalone feature cost or real purchasing-power affordability. |
| Current competitor gap | Model/configuration states at same supported date | Selected subject known No versus rival known Yes | Separate optional/standard and typed capability comparisons; subject Unknown is unresolved, not a gap. |
| Added / removed / changed | Comparable model version/configuration with reviewed lineage | Explicit old absence→presence; presence→explicit absence; typed value/capability change under a versioned predicate | Unknown→present is newly resolved evidence. Distinguish product event from source correction; no automatic introduction-date claim. |
| Optional endpoint-change index | Same point cohort/window as delta | `50+delta_pp/2` | Proposed `endpoint_change_index_v1`. Null whenever change is unavailable. See section 7. |

Use nonoverlapping `[min_price, max_price)` bands, with null upper bound for an open band. Explicitly define any final inclusive maximum; adjacent bands cannot both own a boundary. Missing price produces unresolved price eligibility, not exclusion as if outside the band. No price band means missing price need not invalidate non-price offering classification.

For time comparisons, form the common eligible model-line cohort and then the known-both subset for the point estimate. Configuration-version changes within a continuing model are allowed for model offering but must be explained as product/roster changes; trim-transfer claims require more specific configuration/trim lineage. Keep full-roster results separate. Identify launches, exits, generation changes and price-band migration; do not call them continuing-model equipment adoption. Cross-feature rankings need the same known-both cohort and window or an explicit incomparable status.

Keep exact counts, full arithmetic precision and decimal/integer-minor-unit prices internally; round only for screen/export. Typed screen size is a measurement, not an implied quality ranking. No optional price or missing year may be synthesized.

## 7. Critical review of the proposed Trend Score

The handoff's `50 + delta_pp/2` is mathematically bounded by 0–100 when both input percentages are valid. In the supplied synthetic example, 3/10→6/10 means 30%→60%, +30 pp, +100% relative growth and score 65. These arithmetic identities were checked independently with exact fractions during this audit. They do not validate source facts or a production engine.

The score adds no information beyond delta. It ignores intermediate changes, market prevalence, consumer importance and elapsed duration. A feature at 100% at both dates scores 50, as does one unchanged at 0%. A 30-point increase over one month and over five years gets the same score. Missingness and cohort selection can dominate it.

**Recommendation:** lead with `availability %`, `change in percentage points`, `coverage/counts`, `entry price` and evidence. If a numeric score is required, retain this transparent rescaling as a secondary **Endpoint Change Index**, label 50 as unchanged, show its formula and dates, and state it is a proposed dashboard convention. It is not a JATO formula, quality score, confidence estimate or demand/priority score. Do not invent weights for importance or treat completeness as statistical confidence. Do not publish this index for the current undated dataset.

Do not reuse the existing price/rarity/ML scores as a substitute. They answer a different question and depend on the selected comparison pool. A future priority score would need explicit business weights, normalization, reference population and sensitivity analysis before approval as a separate method.

## 8. Required schema, import and backfill changes

Use **additive tables in the existing SQLite technology**, leaving current comparison tables intact in the first release. A new database service is not justified by this pilot. First run the migration on a disposable copy, with a verified backup and rollback procedure; no migration was performed in this task. Prefer module prefix `ft_` to avoid collisions. The implementation should make the following logical structures concrete in versioned migrations:

| New structure | Required fields / constraints |
| --- | --- |
| `ft_sources` | Source type, source/rights reference, permission scope/retention restrictions, review state; no credentials in records/exports. |
| `ft_imports` | Source artifact hash/revision, parser version, collection/import timestamps with timezone semantics, import state and quality report. Unique `(source_id, artifact_hash, parser_version)` for idempotent raw import. |
| `ft_model_lines`, `ft_configurations`, `ft_identity_aliases` | Stable internal IDs; market/OEM; generation/version links; raw and display trim; fuel/transmission/battery/drive/seat configuration; observed source IDs/URLs; alias mapping version/reviewer. Retain existing DB IDs as import references, not cross-snapshot identity proof. |
| `ft_feature_definitions`, `ft_feature_aliases` | Canonical ID, definition/predicate version, category, value type/unit, positive/negative rules, explicit non-equivalence and alias review state. Match aliases in source/category context. |
| `ft_snapshots`, `ft_roster_entries` | Candidate/accepted state, market and supported effective date/interval distinct from artifact/retrieval time, roster scope/policy, expected configuration IDs, collection outcome and eligibility reason, roster completeness evidence. Freeze accepted membership. |
| `ft_claims` | Immutable raw source label/value and source configuration, artifact/URL/document/page/cell locator, excerpt/evidence hash, effective-date claim, retrieval time, raw price text/currency/basis/location, parser/import ID. Unique stable source locator within an import; preserve conflicts. |
| `ft_fact_revisions` | Accepted configuration/feature definition, STANDARD / OPTIONAL / NOT_AVAILABLE / UNKNOWN / NOT_APPLICABLE, typed value/unit, applicability reason, package dependencies and required option costs, accepted price in integer paise, supported validity, evidence claim IDs, reviewer, recorded time and superseded revision link. Absence of a row remains unknown. |
| `ft_snapshot_facts` | Immutable links from a snapshot and configuration/definition to exact accepted fact revisions, including accepted price/configuration metadata; unique per snapshot/configuration/definition. Result reproduces original knowledge without silently absorbing later corrections. |

Price observations may be implemented as dedicated revision records rather than repeated feature prices. Whichever representation is chosen, a query must bind price and equipment to the same valid configuration/time scope; membership/configuration revisions cannot change silently under an accepted snapshot. Store missing date/price as null with a reason, not zero or today's date. A package is a dependency/pricing structure, not a fifth fitment class.

Import/backfill sequence:

1. Inventory and hash the current DB, exports and archived/Git blobs. Deduplicate the byte-identical deployment/Git revision. Preserve their artifact timestamps separately and leave unknown collection/effective timestamps unknown.
2. Import raw claims from existing inputs into staging, without changing legacy rows. Excel importer must reset headers/category at each block and separate PRICE/TAG from equipment. Missing-like export tokens become unresolved claims; raw `Yes`/✔ is reported presence, not automatically verified STANDARD.
3. Create the intended roster independently of extraction success. Reconcile the 57 DB-only configurations, Scorpio-N/Glanza aliases and the Seltos six-row discrepancy. Retain failures, exclusions and unresolved eligibility explicitly.
4. Review the eight canonical pilot definitions, then source-verify fitment and prices from permitted dated evidence. Preserve distinct configurations under grouped UI trim names. Explicitly resolve unknown and optional states; do not convert nonempty strings to Yes.
5. Compare archived/Git claims only as dataset revisions. Accept historical facts individually only when supported date, identity and evidence can be established. Leave unsupported periods missing. Corrections and product changes get distinct event types.
6. Produce a quality report, freeze accepted roster/fact links and atomically promote the candidate snapshot. Partial imports never overwrite an accepted baseline. Reimport of identical bytes/parser creates no extra claims/counts; new mapping versions produce explainable fact revisions.
7. For future permitted collection, retain raw source IDs and URLs already available transiently in scraper DOM extraction (`data-variant-id` at 1312, URLs at 1273/1366/1431). Add an independent manifest and immutable accepted snapshots before enabling scheduled refresh. This is a later implementation action, not permission to start scraping.

Use retrieval and recorded-time cutoffs to prevent look-ahead leakage. A later correction may explicitly restate an earlier period, but must produce a new result revision and preserve the original calculation's evidence/fact links.

## 9. Reusable code and exact proposed file/interface changes

All paths in this table are proposed changes under the declared repository root, not files changed in this task. New files are marked **new**.

| File / path | Proposed change and reuse |
| --- | --- |
| `backend/brand_intelligence_module/feature_trend/domain.py` **new** | Typed domain objects, enums, canonical identity, dates and eligibility rules. No scorer or scraper imports. |
| `backend/brand_intelligence_module/feature_trend/status.py` **new** | Definition-specific raw parsing, optional/package logic, typed units and unknown classification. Preserve raw evidence. |
| `backend/brand_intelligence_module/feature_trend/repository.py` **new** | Query accepted snapshots, fixed rosters, fact revisions and exact configuration/price identities; dedicated read-only connection. |
| `backend/brand_intelligence_module/feature_trend/metrics.py` **new** | Pure deterministic counts, model aggregation, coverage/bounds, matched comparisons, gaps and entry-price calculations. |
| `backend/brand_intelligence_module/feature_trend/schemas.py` **new** | Pydantic request/response models and validation, policy/formula versions, structured unavailable reasons. |
| `backend/brand_intelligence_module/feature_trend/router.py` **new** | Dedicated `/feature-trends` API. Dependency-inject repository for isolated tests. |
| `backend/main.py` | Include new router; preserve current tool responses. Isolate new tests from old router ML initialization. |
| `backend/brand_intelligence_module/db_utils.py` | Add explicit read-only connection helper if shared; migration writer remains deliberate and separate. |
| `backend/brand_intelligence_module/migrations/001_feature_trend.sql` **new** | Versioned additive SQLite schema, keys, checks and query indexes. Add schema-version tracking and tested rollback procedure. Do not use legacy MySQL `Data Scraper/db_setup.py` as SQLite migration source. |
| `backend/brand_intelligence_module/feature_trend/import_existing.py` **new** | Offline, explicitly invoked existing-artifact ingestion, hash/idempotency, manifests, conflicts and review report. No automatic network collection. |
| `backend/brand_intelligence_module/feature_trend/config/pilot_features.json` and `pilot_roster.json` **new** | Eight versioned definitions, reviewed identities, roster/exclusion policy, supported dates and source references. No guessed historical states. |
| `backend/brand_intelligence_module/segment_normalizer.py` | Reuse clean-key/alias helpers after review; version analysis mapping. Broad sedan/MPV→SUV fallbacks are business rules, not universal taxonomy. |
| `Data Scraper/car_scraper_production_mysql.py` | Later add raw source IDs, provenance, explicit price units and roster/staging adapter after baseline/import tests. Replace current-state publication with accepted-snapshot promotion only in a later authorized change. Preserve user's current edits. |
| `Data Scraper/reset_database.py` | Later ensure trend tables cannot be silently wiped and backup names do not overwrite the only retained revision. No change now. |
| `frontend/src/components/FeatureTrendAnalysis.tsx` **new** | Filters, current matrix, coverage, entry price, unavailable-history state, then historical view when eligible. |
| `frontend/src/components/FeatureTrendAnalysis.css` **new** | Existing dashboard visual conventions, readable status/source/detail tables. |
| `frontend/src/api/featureTrends.ts` and `frontend/src/types/featureTrends.ts` **new** | Typed API client/results; request cancellation and numeric price fields. All calculations owned by backend. |
| `frontend/src/App.tsx` | Add mode/navigation branch and pass ICE/EV state consistently. |
| `frontend/src/util.ts` | Resolve API base/prefix using deployment environment; verify existing tools still work. Add configuration example only if needed. |
| `frontend/src/components/MinimumPriceFeature.tsx`, `MarketPositioning.tsx` | Reuse table styles, category colors and export patterns. Do not copy availability/scoring assumptions or reparse numeric prices for new metrics. Existing tabs can later adopt shared accepted facts via compatible APIs. |
| `backend/tests/test_feature_trend_status.py`, `test_feature_trend_metrics.py`, `test_feature_trend_imports.py`, `test_feature_trend_repository.py`, `test_feature_trend_api.py` **new**, all under `backend/tests/` | Fixtures and isolated DB tests described below. |
| `backend/requirements-dev.txt` **new** | Declare pytest and API test dependencies separately from runtime requirements. |
| `frontend/src/components/FeatureTrendAnalysis.test.tsx`, `frontend/src/api/featureTrends.test.ts` **new** | Meaningful state/contract/export tests. |
| `frontend/vitest.config.ts`, `frontend/src/test/setup.ts` **new**; `frontend/package.json` and `frontend/package-lock.json` | Configure Vitest/testing-library and test scripts/dependencies; update the lockfile through the selected package manager. |
| `For Dynanesh/src/pages/Competitive-Intelligence/BrandIntelligence/BrandIntelligence.tsx` | Alternative integration point if this is the maintained web app. Add sibling feature-trend component/client there instead of duplicating root web work. |
| `backend-MarketIntell/*`, mobile app | No fitment-history work in MVP. |

### Existing algorithms requiring caution

- `MinimumPriceFeature.py:348–350` treats almost any nonempty value outside a short negative list as offered; `412–419` converts exceptions into successful empty data. Its dropdown and calculation negative lists differ. Fuel lookup at 302–325 hardcodes feature ID 11 and defaults missing ICE fuel to Petrol. Reuse joins/filter concepts, not those assumptions.
- `PricePoint.py:148–157` maps missing to No. Its price windows overlap and include both ends (`7`, `61–62`), while `FeaturePriceBucket.py:125–128` uses half-open buckets. First appearance across **price** buckets at 135–142 is not first introduction in time.
- `MarketPositioning.py:143–155` can return an earlier fuzzy price match before a later exact match. Trend identity and entry price require exact accepted IDs.
- `MarketPositioning.py:1041–1059` infers S/O/P from base trim, assigns ₹15,000 to optional features and divides trim-price difference across added features. These are heuristic outputs, not observed package prices or standard/optional source facts.
- `ml_scoring.py:163–232` derives price-associated Lasso/rarity weights; training R² at 234 is not independent fitment accuracy. Missing model facts become false at 402–405. Do not reuse as trend calculations.
- Static isolation risks exist in class-level scarcity state (`MarketPositioning.py:597,617,716–719`) and class-method mutation during ML attachment (`ml_scoring.py:562–604,654`). Runtime effects were not tested. Track their repair separately; the new metric service must be independent of these engines.
- Competitor lists differ across `CompetitiveGap.py`, `VariantSimulator.py` and offer services. Use one explicit versioned analysis roster. The current gap engine's importance threshold and substring identity matching are not suitable for a complete coverage matrix.

### Proposed API contract

- `GET /feature-trends/catalog`: accepted snapshots with supported dates, source/roster review states, models and versioned feature definitions. Undated imports appear as candidate datasets, not selectable historical dates.
- `POST /feature-trends/analyze`: snapshot IDs, optional endpoint pair, explicit model IDs or versioned cohort ID, ICE/EV, feature definition IDs, market, price band in paise, fuel/transmission, edition policy, population unit and fitment rule.
- `GET /feature-trends/results/{result_id}/details`: included/excluded/unknown IDs, fact revisions, source evidence and corrections. Exports consume the same stored/versioned result or the same deterministic result service.

Response fields: `result_id`, dataset/snapshot hashes, effective dates, knowledge cutoff, cohort/definition/formula versions, normalized filters, eligibility/coverage, Y/N/U/E, exclusions, observed percentage and bounds, matched-cohort endpoints, `delta_pp`, relative growth, optional index, entry-price amount/currency/basis and tied configurations, matrix statuses, evidence links, and structured unavailability/conflict reasons. Numeric rates are numbers or null; no NaN/Infinity or fabricated zeros. An example unavailable block is `{ "delta_pp": null, "endpoint_change_index": null, "reason": "NO_VERIFIED_COMPARABLE_ENDPOINTS" }`.

Use 422 for invalid windows/filters/definitions, normal structured unavailable results for valid requests with insufficient data, and visible server errors for failed queries. Do not make database errors indistinguishable from zero offerings. UI request changes must discard stale responses. Neither charts nor spreadsheet exports may recompute rates from formatted strings.

## 10. Validation plan and acceptance criteria

Completed in this audit: actual schema/row profiling; SQLite integrity/foreign-key checks; workbook block/key/null/formula inspection; artifact hashing/deduplication; archived/Git schema/count checks; pilot raw-count and minimum-price SQL calculations; workbook-cell spot checks; exact synthetic 30→60 arithmetic. **Not completed:** production metric implementation tests, source validation, accepted pilot roster, deployment/browser tests, or visual inspection of unavailable Honda PDFs. No existing app build/test run was needed for this documentation-only task.

| Test family | Required cases and expected behavior |
| --- | --- |
| Counts/statuses | All Yes → 100%; all known No → 0%; all Unknown → null observed rate, 0% known coverage, [0,100] bounds; E=0 → N/A. Counts satisfy E=Y+N+U. |
| Partial evidence | E=10,Y=3,N=5,U=2 → observed 37.5%, coverage 80%, bounds [30,50]. Missing roster/configuration rows remain represented. |
| Model aggregation | One accepted in-band standard positive establishes Yes; no positive + unresolved relevant variant → Unknown; complete optional-only roster → No for standard / Yes for any-offering. |
| Real unknown fixture | Pilot AEB feature 116, 98 missing records → two Unknown models, no adoption point estimate or gap; FCW cannot fill them. Creta touchscreen two missing rows remain unknown. |
| Real numeric fixture | Reproduce raw camera 2/2 models versus 40/98 configurations and four price minima in section 4. Freeze reviewed fixtures; raw rows are not counted as independent source verification. |
| Optional/package rules | Optional-only, mixed standard/optional, conditional packs, mandatory costs and impossible combinations. Unknown option price cannot produce an acquisition minimum. |
| Dates/cohorts | Synthetic 3/10→6/10 → +30 pp, +100% relative, optional index 65. Also decreasing/unchanged; missing endpoint; zero previous rate; no common cohort; irregular dates; incompatible windows; differing feature coverage. |
| Roster events | Launch, discontinuation, rename, generation/facelift, edition exclusion and price-band migration. Separate full-roster and matched-model changes; no false trim-transfer claim. |
| Price | Exact IDs independent of row order, tied minima, missing/zero/negative prices, lakh/crore/rupee units, decimal precision, band boundaries, geography/basis mismatches. Unknown candidate price must prevent an unqualified population minimum. |
| Imports/revisions | Identical import twice unchanged; shuffled/duplicate mentions unchanged; conflicting duplicate goes to review; mapping revision explainable; partial/empty extraction never promotes over accepted snapshot; missing variant not automatically discontinued. |
| Definitions | Same label in multiple categories; Wireless Charging versus Phone Charging; AEB versus FCW; roof subtypes; raw `No inch` versus valid numeric size. Nonempty text alone never proves inclusion. |
| Historical corrections | Later claim cannot silently revise earlier snapshot; original result reproduces by fact revisions and cutoff; explicit restatement gets new revision and explanation. Artifact dates cannot become effective dates. |
| API/UI/export | Backend and export values/counts/rounding agree; unknown/optional/absent distinct; no-history state has no score; IDs/evidence accessible; numeric sorting; stale response cancellation; ICE/EV scope isolation; old API clients remain compatible. |

Release gates:

1. Every published pilot status/price links to accepted evidence, supported time scope, canonical configuration/feature definition and review record. Unresolved facts remain visibly unknown. No source-verification percentage is claimed from parser success.
2. Eligible roster, exclusions, unknowns and all metric numerators/denominators are inspectable. No unreviewed aliases or unresolved conflicts are counted as accepted facts.
3. Pure calculation, import idempotency, price/identity and API contract tests pass; independently hand-check the complete two-model/eight-feature pilot output and all entry-price winners against source evidence. Count every resolved/unknown slot, not only positive matches.
4. Current screen and exports agree with the calculation service. New UI passes type/build/lint checks and browser checks at narrow/wide widths. Existing minimum-price/comparison smoke checks pass.
5. Historical gate additionally requires two accepted dated endpoints, reviewed common cohort, explained roster changes and review of each claimed product addition/removal. If not met, release only the current verified scope and keep history unavailable.

No arbitrary coverage threshold can guarantee correctness. For this small pilot, review every eligible model and feature; permit honest unknowns with bounds in the current matrix. Do not publish a historical feature ranking on a selectively complete subset without an explicit common-cohort policy. Do not add random-sampling confidence intervals to this convenience collection.

## 11. Phased work packages, dependencies and effort

These are engineering estimates, not measured delivery commitments. They assume one developer familiar with this repository, access to a reviewer and permitted source documents, one maintained web frontend, two pilot models and eight definitions. Waiting for evidence, agreements or business decisions is not estimated as developer time.

| Package | Work and exit condition | Dependency | Estimated person-days |
| --- | --- | --- | ---: |
| A. Baseline contract and reversible import | Confirm frontend; freeze/hashes; schema on copy; manifest, aliases and raw claim import; 57-row roster discrepancy report, with focus on pilot | Follow-up implementation authorization and local dataset ownership | 2–4 |
| B. Reviewed current evidence | Verify pilot roster, eight definitions, fitment, optional status, dates and comparable prices; no unresolved claims promoted | A and accessible permitted evidence/reviewer | 3–5 |
| C. Deterministic service | Status/metric engine, accepted snapshot repository, typed API, synthetic/real fixtures | A; B facts can arrive incrementally | 2–3 |
| D. Web integration | Current matrix, coverage, entry price, details, exports and unavailable-history state | C and selected maintained frontend | 3–4 |
| E. Release verification | Independent source-to-result review, integration/regression tests, browser/export checks, methodology documentation | B–D | 2–3 |
| H. Historical evidence and comparison | Review archives against dated sources; establish two valid endpoints; matched-cohort/change tests and history UI | Current gates plus two supported dates | Additional 5–9 after evidence is available |

Current pilot estimate: **12–19 person-days**. A historical pilot would total **17–28 person-days** under those assumptions, excluding source-access delays. Add roughly 20% planning contingency if needed after the maintained app and source-review workload are confirmed. Expansion to more models/features, mobile, sales analytics and forecasts is outside these ranges. If dated evidence cannot be found, H cannot be completed merely by spending the estimated engineering days.

## 12. Remaining questions and source constraints

Only decisions not resolved from available files remain:

1. Is `frontend` the maintained deployment, or is the fuller `For Dynanesh` SPA the intended integration target? Root deployment configuration favors the former, while richer minimum-price/fuel behavior favors the latter.
2. Which permission-cleared dated brochures/specification exports or other source documents are accessible, and who accepts the equipment/price/roster review? No such evidence pack or rights record was found locally.
3. Is the business satisfied with standard offering plus percentage-point change and an optional secondary Endpoint Change Index? The handoff's score is provisional.
4. What precise market, geographic price basis, tax/charging-package treatment and edition policy should the pilot publish? Defaults proposed here are India/INR, comparable ex-showroom configuration prices where confirmed, and no silent equipment-relevant edition exclusions.
5. Can historical artifact owners establish retrieval dates and provide source evidence for the archived/Git revisions? Packaging/commit times alone cannot answer this.

Public-source checks were limited to confirming integration constraints, not redoing broad market research. [JATO website terms, section 8](https://www.jato.com/term-of-use) restrict site mining/scraping. Its [developer getting-started documentation](https://developer.jato.com/getting-started) distinguishes public documentation from approved trial/customer API access and product credentials. [CarDekho terms](https://www.cardekho.com/info/terms_and_condition) restrict extraction and commercial/derivative use. Checked 18 October 2026; actual customer agreements were not inspected. Record permitted collection, retention and dashboard reuse in the source register before new collection or redistribution. Use an authorized export/feed/API or permission-cleared OEM evidence if available; no paid subscription or portal automation is assumed.

These constraints do not prevent the authorized local audit or the implementation of deterministic calculations over approved inputs. They determine which new evidence may support published results. The other team's JATO implementation remains unknown, and the supplied report summaries do not establish its architecture or score formula.

## 13. First implementation milestone and exact next actions

**Milestone 1: a reproducible candidate baseline and evidence review pack, with no historical claim.** This is the first future implementation package, not a change already made.

1. Select the maintained web target using the deployment decision above. Record the pilot's standard-offering, edition, geography and price policies.
2. Preserve current hashes and an isolated backup. Build additive migrations and the offline importer against a disposable SQLite copy; keep legacy comparison tables and the user's modified scraper untouched.
3. Import raw current/archived claims idempotently, deduplicate the identical deployment/Git artifact, create the two-model expected roster and eight definitions, and report disagreements. Preserve all 98 stored pilot configurations pending review rather than assuming they are all active.
4. Produce reviewer-facing evidence slots for the 784 current pilot configuration/feature combinations, explicit missing AEB/touchscreen facts, the six Seltos roster discrepancies, and each candidate entry-price winner. No guessed evidence, status or historical effective date.
5. Demonstrate import repeatability, no source-file changes, no unknown→No conversion and no duplicate/row-order count changes. Obtain the source-backed review needed to accept a current snapshot in package B.

After that milestone, implement pure calculations and API contracts, validate against reviewed facts, then integrate the dashboard. Investigate archived history in parallel only where source evidence supports it. A useful current baseline can ship without inventing a historical trend.

## Audit reproducibility notes

Key audit queries, run against the fingerprinted read-only database:

```sql
SELECT name, sql FROM sqlite_master WHERE type = 'table';
PRAGMA integrity_check;
PRAGMA foreign_key_check;

SELECT co.company_name, m.model_name, v.variant_id, v.variant_name,
       v.price_lakhs, fc.category_name, f.feature_id, f.feature_name,
       vf.feature_value
FROM car_models m
JOIN companies co USING (company_id)
JOIN variants v USING (model_id)
JOIN variant_features vf USING (variant_id)
JOIN features f USING (feature_id)
JOIN feature_categories fc USING (category_id)
WHERE m.model_id IN (535, 900)
  AND f.feature_id IN (99, 34, 105, 76, 10774, 116, 96, 108);
```

For missingness, cross-join the expected roster and selected definitions, then **left** join `variant_features`; the inner join above deliberately shows only stored facts and cannot supply denominators. For equipment workbook reconciliation, exclude PRICE/TAG, forward-fill category within block, and match `(OEM, model, exact variant header, category, feature)`. Of 181,278 equipment cells, 168,305 match a DB key, 12,973 are workbook-only missing-like claims; DB-only keys total 7,079. Glyph/case normalization is an encoding check, not acceptance of source facts. The 99 missing-versus-populated conflicts require review.

Source fingerprints of inspected Excel exports: ICE `5d7da4f05ccaabc75d8d352df26c67e94dceea82b7346fcd3243531ebc145277`; EV `7b6fbb0e62693d479d5d59ce19b5043c2ce2d4b86eeed163b996cf978202b9e2`. Counts are tied to these bytes and the working DB hash, not a live market census. Temporary profiling scripts/results were used only for this audit; their summarized evidence and reproduction rules are recorded here.
