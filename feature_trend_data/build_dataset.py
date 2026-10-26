"""Build reviewable source claims, not accepted historical trend metrics.

Offline: reads retained sources and explicit curation in research/. Never connects
to the application database, calls a scraper or invents a historical effective date.
"""
from __future__ import annotations
import csv
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FEATURES = {
    "surround_camera_360": {"name": "Surround-view / 360 camera", "type": "boolean", "definition": "Source-reported surround-view camera; confirm strict 360-degree equivalence before metrics.", "mapping_review": True},
    "ventilated_front_seats": {"name": "Ventilated front seats", "type": "boolean", "definition": "Ventilation of front seats; rear-seat ventilation is distinct."},
    "wireless_phone_charger_front": {"name": "Front wireless phone charging", "type": "boolean", "definition": "Factory front smartphone wireless charger; device compatibility applies."},
    "panoramic_sunroof": {"name": "Panoramic sunroof", "type": "boolean", "definition": "Explicitly panoramic roof; an unspecified/electric sunroof is not sufficient."},
    "adaptive_cruise_control": {"name": "Adaptive / smart cruise control", "type": "boolean", "definition": "Distance-adapting cruise control, retaining transmission/stop-go limitations."},
    "automatic_emergency_braking": {"name": "Automatic braking / forward collision avoidance", "type": "boolean", "definition": "FCA/AEB raw source capability, car-detection scope retained; FCW alone is not equivalent.", "mapping_review": True},
    "electronic_stability_control": {"name": "Electronic stability control", "type": "boolean", "definition": "Explicit source-labelled ESC; not generic traction control."},
    "front_infotainment_screen_size": {"name": "Front infotainment screen diagonal", "type": "number", "unit": "inch", "definition": "Front central infotainment diagonal; cluster and rear screens are excluded."},
}


def load(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def identifier(record):
    identity = {k: record.get(k) for k in ("source_id", "source_sha256", "feature_id", "scope_type", "scope_label", "source_locator", "raw_mark", "value")}
    return "obs_" + hashlib.sha256(json.dumps(identity, sort_keys=True, ensure_ascii=True).encode()).hexdigest()[:20]


def verify_reviewed_hash(source, curation):
    if not curation.get("sha256") or source.get("sha256") != curation["sha256"]:
        raise ValueError(f"Source changed or reviewed hash missing for {source['source_id']}; re-review retained revision before rebuilding.")
    raw = ROOT / source["stored_path"]
    if hashlib.sha256(raw.read_bytes()).hexdigest() != curation["sha256"]:
        raise ValueError("Retained source bytes changed after review")


def mark_status(mark):
    if mark is None or mark == "":
        return "UNKNOWN", None
    token = str(mark).strip()
    if token == "S":
        return "STANDARD", True
    if token in ("S*", "S**", "S~"):
        return "CONDITIONAL_STANDARD", True
    if token == "O":
        return "OPTIONAL", True
    if token in ("-", "–", "—"):
        return "NOT_AVAILABLE", False
    return "UNKNOWN", None


def base_record(source, feature_id, scope_label, locator, raw_label, evidence, limitation=None):
    definition = FEATURES[feature_id]
    return {"model": source["model"], "market": "India", "vehicle_type": "ICE",
            "feature_id": feature_id, "feature_name": definition["name"],
            "source_feature_label": raw_label, "scope_type": "trim", "scope_label": scope_label,
            "source_id": source["source_id"], "source_sha256": source["sha256"],
            "source_locator": locator, "source_document_edition": source.get("edition_label"),
            "source_retrieved_at_utc": source.get("retrieved_at_utc"),
            "feature_effective_date": None, "unit": definition.get("unit"),
            "evidence_excerpt": evidence, "limitations": limitation or "",
            "accepted_for_metrics": False,
            "metric_blockers": ["Exact equipment effective date not established.", "Grade-level claim is not an equipment configuration roster or market census."],
            "review_status": "needs_review", "source_cell_review": "text_and_visual_cross_checked",
            "mapping_review_required": bool(definition.get("mapping_review"))}


def expand_creta_claim(source, claim):
    feature_id = claim["feature_key"]
    grades, marks = claim["grade_axis"], claim.get("raw_table_marks")
    page = claim["pdf_page_1_based"]
    locator = f"PDF page {page}; {claim.get('section', '')}; grade table"
    records = []
    for i, grade in enumerate(grades):
        mark, value, status = None, None, "UNKNOWN"
        if isinstance(marks, list):
            if len(marks) != len(grades):
                raise ValueError("Refuse misaligned grade columns")
            mark = marks[i]
            status, value = mark_status(mark)
        elif isinstance(marks, dict):
            if any(len(row) != len(grades) for row in marks.values()):
                raise ValueError("Refuse misaligned multi-row grade columns")
            submarks = {k: row[i] for k, row in marks.items()}
            mark = json.dumps(submarks, ensure_ascii=False, sort_keys=True)
            positives = [k for k, token in submarks.items() if mark_status(token)[0] in ("STANDARD", "CONDITIONAL_STANDARD")]
            if feature_id == "front_infotainment_screen_size":
                if len(positives) == 1:
                    value = float(positives[0].split("_")[0])
                    status = "STANDARD"
            else:
                if positives:
                    status, value = "STANDARD", True
                elif all(token == "-" for token in submarks.values()):
                    status, value = "NOT_AVAILABLE", False
        evidence = f"{claim.get('raw_source_label') or claim.get('searched_for_label')}; grade {grade}; raw mark {mark if mark is not None else 'row not found (unknown)'}"
        record = base_record(source, feature_id, grade, locator, claim.get("raw_source_label"), evidence, claim.get("detail"))
        record.update(status=status, value=value, raw_mark=mark)
        if status == "UNKNOWN":
            record["limitations"] += " No explicit classified source value; omission does not establish absence."
        elif status == "CONDITIONAL_STANDARD":
            record["metric_blockers"].append("Resolve gearbox/footnote condition and exact configuration.")
        elif not record["mapping_review_required"]:
            record["review_status"] = "source_checked"
        if record["mapping_review_required"]:
            record["metric_blockers"].append("Review canonical equivalence against the raw source function.")
        record["observation_id"] = identifier(record)
        records.append(record)
    return records


def issue(model, detail, severity="review"):
    return {"issue_id": "issue_" + hashlib.sha256((model + detail).encode()).hexdigest()[:12],
            "model": model, "severity": severity, "detail": detail}


def csv_export(path, records):
    columns = ["observation_id", "model", "feature_id", "feature_name", "scope_type", "scope_label", "status", "value", "unit", "source_document_edition", "feature_effective_date", "source_id", "source_locator", "source_sha256", "source_feature_label", "raw_mark", "evidence_excerpt", "review_status", "accepted_for_metrics", "limitations", "metric_blockers"]
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        for row in records:
            row = dict(row)
            for key in columns:
                if isinstance(row.get(key), (list, dict)):
                    row[key] = json.dumps(row[key], ensure_ascii=False)
                # Prevent source strings becoming spreadsheet formulas when CSV is opened.
                if isinstance(row.get(key), str) and row[key].startswith(("=", "+", "-", "@")):
                    row[key] = "'" + row[key]
            writer.writerow(row)


def main():
    sources = load(ROOT / "sources/manifest.json", [])
    by_id = {s["source_id"]: s for s in sources}
    observations, issues = [], []
    creta = load(ROOT / "research/creta_sources.json", {})
    for research_source in creta.get("sources", []):
        source = by_id.get(research_source["source_id"])
        if not source:
            continue
        if research_source.get("claims"):
            verify_reviewed_hash(source, research_source)
        for field in ("edition_label", "date_evidence"):
            if field in research_source:
                source[field] = research_source[field]
        if source.get("edition_label"):
            source["date_basis"] = f"Internal brochure edition {source['edition_label']}; not an exact equipment effective date. " + research_source.get("date_evidence", {}).get("supported_meaning", "")
        for claim in research_source.get("claims", []):
            observations.extend(expand_creta_claim(source, claim))
    # Kia curation is intentionally explicit; no inheritance or negative state
    # is inferred from a missing marketing bullet.
    kia = load(ROOT / "research/seltos_sources.json", {})
    if kia:
        observations.extend(expand_seltos(kia, by_id))
    else:
        issues.append(issue("Seltos", "Official documents retained; grade-level curation not yet available."))
    observations.sort(key=lambda x: (x["model"], x["source_id"], x["feature_id"], x["scope_label"]))
    if len({r["observation_id"] for r in observations}) != len(observations):
        raise ValueError("Duplicate observation identity; resolve instead of double-counting")
    issues.extend([
        issue("All", "These are source-checked document claims, not approved historical fitment facts. No observation has an accepted exact effective date or complete market roster; historical metrics remain disabled."),
        issue("Creta", "August 2023 brochure omits 360/SVM, adaptive cruise and FCA/AEB rows. These historical statuses remain UNKNOWN, not confirmed absence."),
        issue("Creta", "Current brochure edition label is Aug 2026, but PDF metadata indicates later processing. Metadata and retrieval are not the equipment effective date."),
        issue("Creta", "Current SCC starred cells are IVT/AT/DCT only. The prose disclaimer contains older SX(O)/SX Tech names not present in the current grade header. Preserve this mismatch for review."),
        issue("Seltos", "A 2023 filename is used by different older/facelift documents. The facelift PDF contains a 2023 promotion and 2024 PDF metadata. Exact historical fitment date is unresolved."),
        issue("All", "No comparable current/historical price observations or complete equipment-configuration rosters have been accepted; no entry-price or adoption claim is generated."),
        issue("All", "Original documents are retained for local evidence review. No paid subscription, portal credentials, CarDekho scrape or production scraper was used.")
    ])
    roster = sorted({(r["model"], r["source_id"], r["scope_label"]) for r in observations if r["scope_type"] == "trim"})
    dump(ROOT / "data/feature_definitions.json", FEATURES)
    dump(ROOT / "data/sources.json", sources)
    dump(ROOT / "data/observations.json", observations)
    dump(ROOT / "data/issues.json", issues)
    dump(ROOT / "data/grade_rosters.json", [{"model": m, "source_id": s, "grade": g, "is_complete_configuration_roster": False} for m, s, g in roster])
    dump(ROOT / "data/seltos_configuration_rosters.json", kia.get("grade_rosters", []))
    csv_export(ROOT / "data/observations.csv", observations)
    summary = {"models": sorted({r["model"] for r in observations}), "source_documents": len(sources),
               "observations": len(observations), "source_checked": sum(r["review_status"] == "source_checked" for r in observations),
               "unknown": sum(r["status"] == "UNKNOWN" for r in observations),
               "accepted_for_metrics": sum(r["accepted_for_metrics"] for r in observations)}
    dump(ROOT / "data/summary.json", summary)
    payload = {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
               "summary": summary, "sources": sources, "observations": observations, "issues": issues}
    serialized = json.dumps(payload, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    template = (ROOT / "review_template.html").read_text(encoding="utf-8")
    if template.count("__DATA_JSON__") != 1:
        raise ValueError("Expected exactly one inert data placeholder")
    (ROOT / "review/index.html").write_text(template.replace("__DATA_JSON__", serialized), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=True))


def expand_seltos(research, by_id):
    """Expand only permitted source configurations; preserve missing statuses."""
    aliases = {"camera_360": "surround_camera_360", "front_seat_ventilation": "ventilated_front_seats",
               "wireless_phone_charging": "wireless_phone_charger_front", "touchscreen_size": "front_infotainment_screen_size",
               "autonomous_emergency_braking": "automatic_emergency_braking"}
    source_labels = {"camera_360": "360 degree camera", "front_seat_ventilation": "Front ventilated seats",
                     "wireless_phone_charging": "Smartphone wireless charger", "panoramic_sunroof": "Dual pane panoramic sunroof",
                     "adaptive_cruise_control": "Smart cruise control with stop & go",
                     "autonomous_emergency_braking": "Forward collision avoidance assist",
                     "electronic_stability_control": "Electronic stability control (ESC)",
                     "touchscreen_size": "Front infotainment touchscreen"}
    for research_source in research.get("sources", []):
        source = by_id.get(research_source.get("downloaded_source_id", research_source.get("source_id")))
        if source:
            if research_source.get("downloaded_source_id"):
                verify_reviewed_hash(source, research_source)
            source["date_evidence"] = research_source.get("temporal_evidence", {})
            if research_source.get("pdf_metadata"):
                source["pdf_metadata"] = research_source["pdf_metadata"]
    roster_map = {r["source_id"]: r for r in research.get("grade_rosters", [])}
    selected = {}
    for source_id, roster in roster_map.items():
        source = by_id[source_id]
        for grade, powertrains in roster["permitted_by_grade"].items():
            for powertrain in powertrains:
                for feature_id in FEATURES:
                    label = f"{grade} | {roster['powertrain_codes'][powertrain]}"
                    locator = f"PDF source roster page {roster['page']}; grade {grade}; {powertrain}; pilot feature not explicitly established"
                    record = base_record(source, feature_id, label, locator, None,
                                         "No accepted explicit feature claim for this permitted source configuration.",
                                         "Missing/additive-table omission remains UNKNOWN; source configuration roster is not proof of a complete market roster.")
                    record.update(scope_type="configuration", grade=grade, powertrain_code=powertrain,
                                  status="UNKNOWN", value=None, raw_mark=None, source_cell_review="not_established",
                                  evidence_kind="explicit_unknown_placeholder", source_claim_ids=[])
                    selected[(source_id, grade, powertrain, feature_id)] = record
    seen_claims = {}
    for claim in research.get("source_claims", []):
        claim_id = claim["claim_id"]
        if claim_id in seen_claims:
            if seen_claims[claim_id] != claim:
                raise ValueError("Conflicting duplicate claim ID")
            continue
        seen_claims[claim_id] = claim
        source_id, roster = claim["source_id"], roster_map[claim["source_id"]]
        source = by_id[source_id]
        original_feature = claim["feature_id"]
        feature_id = aliases.get(original_feature, original_feature)
        if feature_id not in FEATURES:
            raise ValueError(f"Unreviewed feature alias {original_feature}")
        for grade in claim["grades"]:
            if grade not in roster["permitted_by_grade"]:
                raise ValueError(f"Unknown grade {grade}")
            allowed = set(roster["permitted_by_grade"][grade])
            if isinstance(claim["powertrains"], list):
                allowed.intersection_update(claim["powertrains"])
            for powertrain in sorted(allowed):
                key = (source_id, grade, powertrain, feature_id)
                previous = selected[key]
                raw = claim["reported_status"]
                if raw not in ("STANDARD_REPORTED", "NOT_AVAILABLE_REPORTED", "AVAILABLE_REPORTED", "UNKNOWN"):
                    raise ValueError(f"Unreviewed status token: {raw}")
                value = None if raw == "UNKNOWN" else claim.get("value", raw != "NOT_AVAILABLE_REPORTED")
                status = {"STANDARD_REPORTED": "STANDARD", "NOT_AVAILABLE_REPORTED": "NOT_AVAILABLE",
                          "AVAILABLE_REPORTED": "AVAILABLE_REPORTED"}.get(raw, "UNKNOWN")
                if previous.get("source_claim_ids"):
                    raise ValueError(f"Overlapping source claims require explicit evidence merge/review: {key}")
                detail = " ".join(str(claim.get(k, "")) for k in ("conditions", "negative_policy")).strip()
                if claim.get("inheritance_path"):
                    detail += " Reviewed additive path: " + "; ".join(claim["inheritance_path"])
                locator = f"PDF page {claim['source_page']}; {claim['section']}; grade {grade}; {powertrain}"
                if claim.get("additional_pages"):
                    locator += "; additional pages " + ", ".join(map(str, claim["additional_pages"]))
                evidence = f"Reviewed named-grade equipment table: {source_labels[original_feature]}; {grade}; {raw}. {claim.get('conditions', '')}"
                record = base_record(source, feature_id, previous["scope_label"], locator, source_labels[original_feature], evidence, detail)
                record.update(scope_type="configuration", grade=grade, powertrain_code=powertrain,
                              status=status, value=value, raw_mark=raw, unit=claim.get("unit", record["unit"]),
                              source_cell_review=claim.get("evidence_status"), evidence_kind="reviewed_transcription_not_verbatim",
                              source_claim_ids=previous.get("source_claim_ids", []) + [claim["claim_id"]],
                              visual_evidence_paths=claim.get("visual_evidence_paths", []),
                              conditions=claim.get("conditions"), inheritance_path=claim.get("inheritance_path", []))
                if status != "UNKNOWN" and not record["mapping_review_required"]:
                    record["review_status"] = "source_checked"
                if record["mapping_review_required"]:
                    record["metric_blockers"].append("Canonical feature equivalence requires review; original FCA/SVM/360 labels retained.")
                selected[key] = record
    result = list(selected.values())
    for record in result:
        record["observation_id"] = identifier(record)
    return result


if __name__ == "__main__":
    main()
