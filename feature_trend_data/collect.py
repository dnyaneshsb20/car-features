"""Small, explicit official-document collector. No crawling or application imports.

Run: python collect.py --fetch
     python collect.py --extract-only
Only approved source_catalog.json URLs are requested. Existing content-addressed
files are reused unless --refresh is explicitly requested. Application data is untouched.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parent
ALLOWED_HOSTS = {"www.hyundai.com", "hyundai.com", "www.kia.com", "kia.com", "press.kia.com"}
MAX_BYTES = 32 * 1024 * 1024


def utc_now():
    return datetime.now(timezone.utc).astimezone(timezone.utc).isoformat(timespec="seconds")


def read_json(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def approved_url(url):
    p = urlsplit(url)
    if p.scheme != "https" or p.hostname not in ALLOWED_HOSTS or p.username or p.password:
        raise ValueError("Only listed public official HTTPS source hosts are allowed")
    return url


class SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        approved_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def collect_source(spec, prior, refresh=False):
    source_id = spec["source_id"]
    if not re.fullmatch(r"[a-z0-9_]+", source_id):
        raise ValueError("Invalid source ID")
    approved_url(spec["url"])
    if not refresh and prior and prior.get("status") == "DOWNLOADED" and prior.get("url") == spec["url"]:
        path = ROOT / prior["stored_path"]
        if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == prior["sha256"]:
            return {**prior, **spec, "status": "DOWNLOADED", "cache_reused": True}
    item = {**spec, "attempted_at_utc": utc_now(), "status": "FAILED"}
    try:
        req = Request(spec["url"], headers={"User-Agent": "FeatureTrendEvidence/1.0 (selective official brochure research)", "Accept": "application/pdf,text/html;q=0.9,*/*;q=0.1"})
        with build_opener(SafeRedirect()).open(req, timeout=50) as response:
            payload = response.read(MAX_BYTES + 1)
            if len(payload) > MAX_BYTES:
                raise ValueError("Source exceeds bounded download size")
            final_url = approved_url(response.geturl())
            content_type = response.headers.get("Content-Type", "")
            is_pdf = payload.startswith(b"%PDF-")
            if urlsplit(spec["url"]).path.lower().endswith(".pdf") and not is_pdf:
                raise ValueError("PDF URL returned non-PDF content; retain no false brochure")
            if not is_pdf and not ("html" in content_type.lower() and b"<html" in payload[:10000].lower()):
                raise ValueError("Expected a PDF or HTML source, not a challenge/error payload")
            digest = hashlib.sha256(payload).hexdigest()
            suffix = ".pdf" if is_pdf else ".html"
            target = ROOT / "sources" / "raw" / source_id / (digest[:20] + suffix)
            target.parent.mkdir(parents=True, exist_ok=True)
            if not target.exists():
                target.write_bytes(payload)
            item.update(status="DOWNLOADED", retrieved_at_utc=utc_now(), final_url=final_url,
                        content_type=content_type, bytes=len(payload), sha256=digest,
                        stored_path=target.relative_to(ROOT).as_posix(),
                        local_path="../" + target.relative_to(ROOT).as_posix(),
                        http_last_modified=response.headers.get("Last-Modified"),
                        http_etag=response.headers.get("ETag"),
                        reuse_permission="Public official document collected for local evidence review; downstream reuse/redistribution terms not independently cleared.")
    except Exception as exc:
        item["error"] = f"{type(exc).__name__}: {exc}"
    return item


def extract_source(item):
    if item["status"] != "DOWNLOADED":
        return item
    path = ROOT / item["stored_path"]
    if hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
        raise ValueError("Retained source bytes no longer match acquisition hash")
    target = ROOT / "sources" / "extracted" / (item["source_id"] + "_" + item["sha256"][:12] + ".json")
    if path.suffix == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(path)
        pages = [{"page": i + 1, "text": p.extract_text()} for i, p in enumerate(reader.pages)]
        data = {"source_id": item["source_id"], "sha256": item["sha256"], "pages": pages,
                "metadata": {str(k): str(v) for k, v in (reader.metadata or {}).items()}}
        item["page_count"] = len(pages)
    else:
        from html_tools import parse_html
        data = {"source_id": item["source_id"], "sha256": item["sha256"], **parse_html(path.read_bytes())}
        item["table_count"] = len(data["tables"])
    write_json(target, data)
    item["extracted_path"] = target.relative_to(ROOT).as_posix()
    item.pop("extraction_error", None)
    if path.suffix == ".html":
        # Review the inert extracted JSON rather than executing saved website JS.
        item["local_path"] = "../" + target.relative_to(ROOT).as_posix()
    return item


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fetch", action="store_true", help="Download the explicitly listed sources")
    ap.add_argument("--refresh", action="store_true", help="Re-fetch and retain new content-addressed bytes")
    ap.add_argument("--extract-only", action="store_true", help="Re-extract already retained bytes, offline")
    args = ap.parse_args()
    if not args.fetch and not args.extract_only:
        ap.error("Choose --fetch or --extract-only")
    catalog = read_json(ROOT / "source_catalog.json", [])
    existing = read_json(ROOT / "sources" / "manifest.json", [])
    prior = {x["source_id"]: x for x in existing}
    if args.fetch:
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            futures = [pool.submit(collect_source, s, prior.get(s["source_id"]), args.refresh) for s in catalog]
            items = [f.result() for f in futures]
    else:
        items = existing
    for item in items:
        for field in ("attempted_at_utc", "retrieved_at_utc"):
            if item.get(field):
                item[field] = datetime.fromisoformat(item[field]).astimezone(timezone.utc).isoformat(timespec="seconds")
        try:
            extract_source(item)
        except Exception as exc:
            item["extraction_error"] = f"{type(exc).__name__}: {exc}"
    write_json(ROOT / "sources" / "manifest.json", items)
    # Retain distinct raw revisions in an append-only-by-content log.
    log = read_json(ROOT / "sources" / "revisions.json", [])
    by_key = {(x["source_id"], x.get("sha256"), x.get("status")): x for x in log}
    for item in items:
        key = (item["source_id"], item.get("sha256"), item["status"])
        earlier = by_key.get(key)
        if earlier:
            item["first_retrieved_at_utc"] = earlier.get("first_retrieved_at_utc", earlier.get("retrieved_at_utc"))
        elif item.get("retrieved_at_utc"):
            item["first_retrieved_at_utc"] = item["retrieved_at_utc"]
        by_key[key] = item
    write_json(ROOT / "sources" / "revisions.json", list(by_key.values()))
    acquisitions = read_json(ROOT / "sources/acquisitions.json", [])
    seen = {(e["source_id"], e.get("sha256"), e.get("retrieved_at_utc")) for e in acquisitions}
    for item in items:
        key = (item["source_id"], item.get("sha256"), item.get("retrieved_at_utc"))
        if item.get("retrieved_at_utc") and key not in seen:
            acquisitions.append({k: item.get(k) for k in ("source_id", "sha256", "url", "final_url", "retrieved_at_utc", "status")})
            seen.add(key)
    write_json(ROOT / "sources/acquisitions.json", acquisitions)
    print(json.dumps({"sources": len(items), "downloaded": sum(x["status"] == "DOWNLOADED" for x in items),
                      "failed": [x["source_id"] for x in items if x["status"] != "DOWNLOADED"],
                      "extraction_errors": [x["source_id"] for x in items if x.get("extraction_error")]}, ensure_ascii=True))


if __name__ == "__main__":
    main()
