# Feature evidence collection — first review batch

Prepared: 18 October 2026, Asia/Kolkata.

Start with **[review/index.html](review/index.html)**. It works offline in a browser. This is collected source data, not the earlier fictional dashboard demo.

## What was actually collected

- **2 models:** India-market ICE Hyundai Creta and Kia Seltos.
- **7 official sources:** five OEM brochures and two current OEM webpages. The original downloaded bytes, URLs, retrieval times and SHA-256 hashes are retained.
- **8 pilot definitions:** surround/360 camera, ventilated front seats, front wireless phone charger, panoramic roof, adaptive cruise, automatic braking/FCA, ESC and front infotainment screen size.
- **672 evidence rows:** 152 Creta grade/feature rows and 520 Seltos configuration/feature rows. These are different analysis units; do not add them to calculate adoption.
- **347 source-checked claims**, **59 other unresolved non-unknown claims**, and **266 explicit unknown placeholders**. Unknown rows represent evidence gaps, not confirmed absence.
- **0 observations approved for historical metrics.** Publication/edition context has been found, but exact effective dates, canonical equivalence and eligibility still require review. No historical score or fabricated date was generated.

“Source-checked” means the transcription was checked against the retained official document/table, including relevant grade progression and footnotes. It is not independent certification that the vehicle/source is error-free, or permission to publish historical adoption figures. All rows explicitly keep `accepted_for_metrics: false`.

## Sources and historical context

| Source ID | Retained material | Date meaning |
| --- | --- | --- |
| `hyundai_creta_2023_brochure` | Official 10-page Creta brochure; nine source grades | Internal **Aug 2023** edition label, corroborating PDF metadata. Not an exact fitment effective day. |
| `hyundai_creta_current_brochure` | Official 18-page brochure; ten source grades | Internal **Aug 2026** edition label; PDF processing metadata is later. Do not equate either with an equipment introduction date. |
| `hyundai_creta_current_features` | Current official grade-by-feature webpage and inert extracted tables | Undated page, retained at collection time; useful for corroboration. |
| `kia_seltos_facelift_brochure` | Official 20-page additive grade/feature brochure; nine grades, 27 permitted powertrain configurations | 2023 promotion context and January 2024 PDF metadata. Exact publication/effective dates unresolved. |
| `kia_seltos_current_brochure` | Official 11-page All-New Seltos brochure; eleven grades, 38 permitted configurations | 2026 filename and October 2026 processing metadata do not establish exact fitment validity. |
| `kia_seltos_legacy_brochure` | Different official nine-page older desktop brochure with a 2023 filename | Retained as a separate revision; not silently merged with the facelift document. Not yet normalized. |
| `kia_seltos_current_showroom` | Current official showroom page and inert extracted text | Undated reference/corroboration source. |

The 672 rows come from the four curated brochure revisions. The remaining three sources are retained reference material, not additional independent evidence votes. Duplicate mentions do not increase the number of equipped models.

## Review these accuracy-sensitive cases

1. **Creta historical omission:** the August 2023 brochure has no explicit pilot 360/SVM, ACC or FCA/AEB row. Those states remain unknown, rather than “No”.
2. **Seltos camera exclusions:** older GTX+(S) and X-Line(S) are explicitly excluded from the camera fitment described for other named grades. They are preserved separately.
3. **Transmission conditions:** current Seltos HTX(A) ACC and HTK(O) ventilation claims are applied only to permitted automatic configurations. The FCA/camera claims are not incorrectly restricted by the SCC-specific qualifier.
4. **Trim inheritance:** positive Seltos bullets are expanded only along the reviewed explicit additive paths. Current X-Line base-equipment inheritance remains unresolved; no guessed equipment was assigned.
5. **Front screen versus other screens:** front infotainment diagonals are separate from instrument cluster, climate panel and rear entertainment screen sizes. No “0 inch” values were invented.
6. **Feature definitions:** source SVM/FCA labels remain visible. Their equivalence to a strict 360-camera/AEB definition needs review before cross-source metrics.
7. **Date caution:** an additional 2024-labelled Creta candidate found in research contains later internal material. It was not accepted as a clean 2024 snapshot or added to the normalized data.
8. **Price caution:** this batch does not provide accepted historical/current configuration prices. No unsupported entry-price result is produced.

## Folder contents

```text
source_catalog.json               Explicit official URLs; no discovery crawler
collect.py                        Bounded downloader, hashes, revisions, extraction
html_tools.py                     HTML table parser preserving row/column spans
build_dataset.py                  Offline normalization and review-page generation
research/                         Reviewed source claims, mappings and source limits
sources/raw/<id>/<hash>.pdf|html   Original bytes, preserved by content hash
sources/extracted/                PDF page text / inert HTML table extraction
sources/manifest.json             Latest acquisition metadata
sources/revisions.json            Distinct retained content revisions
sources/acquisitions.json         Retrieval event records
data/observations.json            Full typed evidence rows and blockers
data/observations.csv             Excel-friendly review export, UTF-8 BOM
data/feature_definitions.json     Pilot definitions; no ML alias matching
data/grade_rosters.json            Raw grade scopes, not a full market roster
data/seltos_configuration_rosters.json  Permitted grade/powertrain combinations
data/sources.json, issues.json, summary.json
review/index.html                 Searchable offline data review
review/page_previews/             Visually checked source pages
tests/test_collection.py          Meaningful offline integrity and scope checks
tests/check_review.cjs            Browser validation of filters, links, export and layout
review/validation.json            Latest browser-validation result
```

CSV exports neutralize leading spreadsheet-formula characters in textual fields. JSON retains the raw values without that display protection. The review distinguishes constructed transcription notes from verbatim quotations.

## Reproduce

Python 3.11+ and `pypdf` are required. The Codex bundled Python was used for this batch; no application modules were imported. Optional visual source review uses Poppler and `pdfplumber`.

```powershell
cd feature_trend_data
python collect.py --fetch
python build_dataset.py
python -m unittest discover -s tests -v
```

Validation for this batch: **15 Python checks passed**, and the generated HTML passed browser checks for counts, local evidence links, filters, expandable details, CSV export and desktop/mobile layouts. The review makes no external network requests. With Playwright and a Chromium browser available, its optional browser check can be repeated with `node tests/check_review.cjs [playwright-module] [browser-executable]`.

Offline regeneration:

```powershell
python collect.py --extract-only
python build_dataset.py
```

`--fetch` reuses unchanged, URL-matched, hash-verified local bytes. `--refresh` explicitly checks the listed URLs again and retains new content as a separate hash; it does not overwrite old raw bytes. If an OEM document changes, the build refuses to attach old reviewed transcriptions to the new hash. Re-review and explicitly update the curation, or select the retained reviewed revision.

Only explicitly listed public official HTTPS URLs are downloaded. There is no recursive crawling, CarDekho scraping, authentication, paywall bypass, paid API, email collection, scheduling or production database write. Source downloads were for the user's local evidence review; downstream reuse/redistribution terms have not been independently cleared.

## What to decide after checking

Review the original source page, recorded scope, document date context and unresolved fields. Then decide which feature definitions, historical endpoints and models should be accepted or expanded. This batch deliberately does not enable dashboard metrics, change existing data or turn uncertain source history into confirmed market trends.
