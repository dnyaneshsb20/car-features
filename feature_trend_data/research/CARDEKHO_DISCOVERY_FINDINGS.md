# CarDekho old-car discovery check

Checked: 19 October 2026, Asia/Kolkata.

**Confirmed: CarDekho retains useful discontinued-model and variant pages. The current sitemap alone did not reveal the historical examples checked.**

## Actual old pages checked

| Page | What remains available |
| --- | --- |
| [Creta 2020–2024 variants](https://www.cardekho.com/hyundai/creta-2020-2024/variants.htm) | Discontinued model directory with actual old variant links. |
| [Creta 2020–2024 SX](https://www.cardekho.com/overview/Hyundai_Creta_2020-2024/Hyundai_Creta_2020-2024_SX.htm) | Detailed engine, transmission, comfort, safety and infotainment fields. |
| [Seltos 2019–2023 HTK G](https://www.cardekho.com/overview/Kia_Seltos_2019-2023/Kia_Seltos_2019-2023_HTK_G.htm) | Discontinued petrol/manual variant with detailed specification/feature sections. |
| [Honda City 2020–2023](https://www.cardekho.com/carmodels/Honda/Honda_City_2020-2023) | Old-generation model page with nine linked variants. |

These were readable through the web tool. That tool did not expose HTTP status codes. A readable old page is not proof that the current scraper extracts every field correctly.

## Live sitemap check

The robots file identifies [sitemap.xml](https://www.cardekho.com/sitemap.xml). The fetched index contained **49 child sitemap links**, with no explicitly archive/discontinued-named child.

Five relevant child maps were fully downloaded and parsed, in addition to that index:

| Child sitemap | Entries |
| --- | ---: |
| `car-model-variant-sitemap.xml` | 20,856 |
| `car-model-price-sitemap.xml` | 49,557 |
| `car-model-deep-linking-sitemap.xml` | 1,776 |
| `new-cars-indexed-url.xml` | 228 |
| `brochure-sitemap.xml` | 1,506 |

The current variant map contains **2,149 `/overview/` links** matching the production scraper's English URL filter. Its other URLs have different paths; the total is not a count of English variants.

**No matching URLs for the three checked old identities** (`Creta_2020-2024`, `Seltos_2019-2023`, `City_2020-2023`, including hyphenated equivalents) were found in these five child maps. No year-range URL matching the audit pattern was found there. This does not prove that no other historical URL or unexamined sitemap exists.

The existing local cache contains **296 model groups / 2,146 variant URLs** and no year-range model groups. Current Creta has 54 cached variant URLs; current Seltos has 38. This cache was inspected, not refreshed or overwritten.

## What the existing scraper does

Reviewed `Data Scraper/car_scraper_production_mysql.py` without importing or running it.

- `fetch_model_groups()` (line 427) uses a 24-hour cache or live variant sitemap discovery. It does not explicitly reject discontinued cars; the discovery input lacks the old identities checked.
- `find_best_model_match()` (line 548) prefers an exact current model-name match. It does not separately track generation/equipment revision.
- `resolve_car_url()` (line 623) prioritizes sitemap resolution over the manual registry. An old URL entered under the existing `Creta` key can be replaced by the current match.
- Variant extraction includes a legacy table fallback (line 1383), so some old layouts may be reusable. This has **not** been tested on the old pages above.
- `get_features()` (line 1451) depends on `#technicalSpecs h3`, sibling tables and specific check/cross icons. Old-page compatibility and correct boolean extraction need sample validation.
- The usual workflow still saves to the existing database. It was not executed during this audit.

## Practical implication

An old-data collector can start with verified **old-generation model URLs**, follow their actual variant links, and store them separately under model + generation + variant + powertrain identifiers. Preserve requested URL, landed URL, collection time and the raw evidence. Check for redirects into a current-generation page. Reuse extraction logic only after testing representative old pages.

The year range **2020–2024 is not four annual equipment snapshots**. For example, the retained Creta SX page reports BS VI 2.0 and six airbags inside that broad range; do not assign that equipment to every year. A feature label with a lost check/cross icon is also not a positive equipment claim. Exact annual history still needs dated supporting evidence.

Technical availability and reuse permission remain separate. This check confirms available links/content, not a bulk-data licence. [CarDekho's terms](https://www.cardekho.com/info/terms_and_condition) are the relevant source for its stated restrictions.

## Retained evidence

- [Machine-readable audit](cardekho_discovery_audit.json): fetch times, URLs, counts, hashes and cache summary.
- [Bounded audit script](audit_cardekho_sitemaps.py): six fixed XML requests; no car-page crawl, database or production-script imports.
- `cardekho_sitemap_audit/`: the six original XML responses used in this check.

All added audit material stays under `feature_trend_data/research`. Existing scraper, registry, cache and database were left unchanged by this audit.
