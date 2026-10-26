"""Bounded discovery audit: public XML only; no car-page crawl or database writes."""
import concurrent.futures
import datetime as dt
import hashlib
import json
import re
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MAX_BYTES = 12 * 1024 * 1024
BASE = "https://www.cardekho.com/"
FILES = [
    "sitemap.xml",
    "car-model-variant-sitemap.xml",
    "car-model-price-sitemap.xml",
    "car-model-deep-linking-sitemap.xml",
    "new-cars-indexed-url.xml",
    "brochure-sitemap.xml",
]
TARGETS = {
    "creta_2020_2024": re.compile(r"creta[-_]2020[-_]2024", re.I),
    "seltos_2019_2023": re.compile(r"seltos[-_]2019[-_]2023", re.I),
    "city_2020_2023": re.compile(r"city[-_]2020[-_]2023", re.I),
}


def inspect(filename):
    url = BASE + filename
    result = {"url": url, "checked_at_utc": dt.datetime.now(dt.timezone.utc).isoformat()}
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read(MAX_BYTES + 1)
            if len(raw) > MAX_BYTES:
                raise ValueError("Sitemap exceeds bounded audit size; not analyzed.")
            result.update(http_status=response.status, final_url=response.url, content_type=response.headers.get("Content-Type"))
        root = ET.fromstring(raw)
        entries = []
        for child in root:
            item = {node.tag.rsplit("}", 1)[-1]: node.text for node in child}
            if item.get("loc"):
                entries.append(item)
        locs = [item["loc"] for item in entries]
        overview = [u for u in locs if urllib.parse.urlsplit(u).netloc in ("www.cardekho.com", "cardekho.com") and urllib.parse.urlsplit(u).path.lower().startswith("/overview/")]
        folder = ROOT / "cardekho_sitemap_audit"
        folder.mkdir(exist_ok=True)
        (folder / filename).write_bytes(raw)
        ranges = [u for u in locs if re.search(r"(?:19|20)\d{2}[-_](?:19|20)\d{2}", u)]
        result.update(
            result="OK", bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest(),
            root_kind=root.tag.rsplit("}", 1)[-1], entries=len(entries),
            english_overview_urls=len(overview),
            english_overview_model_groups=len({urllib.parse.urlsplit(u).path.split("/")[2] for u in overview}),
            target_matches={key: {"count": sum(bool(pattern.search(u)) for u in locs), "examples": [u for u in locs if pattern.search(u)][:12]} for key, pattern in TARGETS.items()},
            year_range_url_count=len(ranges), year_range_examples=ranges[:20],
            archive_named_links=[u for u in locs if re.search(r"archive|discontinued|old-car", u, re.I)][:30],
            relevant_model_examples=[u for u in locs if re.search(r"creta|seltos|honda.city", u, re.I)][:8],
            local_xml=str((folder / filename).relative_to(ROOT)),
        )
        if result["root_kind"] == "sitemapindex":
            result["child_sitemaps"] = locs
    except Exception as error:
        result.update(result="ERROR", error=f"{type(error).__name__}: {error}")
    return result


def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(inspect, FILES))
    cache_path = ROOT.parents[1] / "Data Scraper" / "sitemap_cache.json"
    cache = json.loads(cache_path.read_text(encoding="utf-8"))
    groups = cache.get("model_groups", {})
    selected = {key: values for key, values in groups.items() if re.search(r"creta|seltos|honda.city", key, re.I)}
    report = {
        "purpose": "Read-only sitemap discovery check. Does not establish historical fitment dates, page correctness, or data-reuse permission.",
        "sitemaps": results,
        "existing_scraper_cache": {
            "timestamp_raw": cache.get("timestamp"),
            "model_groups": len(groups), "variant_urls": sum(len(v) for v in groups.values()),
            "year_range_groups": [key for key in groups if re.search(r"(?:19|20)\d{2}[-_](?:19|20)\d{2}", key)],
            "selected_groups": {key: {"count": len(values), "examples": values[:3]} for key, values in selected.items()},
        },
    }
    (ROOT / "cardekho_discovery_audit.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    for item in results:
        print(json.dumps({key: item.get(key) for key in ("url", "result", "entries", "year_range_url_count", "target_matches", "archive_named_links", "error")}))
    print(json.dumps(report["existing_scraper_cache"]))


if __name__ == "__main__":
    main()
