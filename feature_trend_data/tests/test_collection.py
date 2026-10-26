import copy
import csv
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import build_dataset as build
import collect
from html_tools import parse_html


class SourceCollectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = build.load(ROOT / "data/observations.json")
        cls.sources = {s["source_id"]: s for s in build.load(ROOT / "sources/manifest.json")}
        cls.kia = build.load(ROOT / "research/seltos_sources.json")

    def test_all_retained_sources_match_hashes(self):
        for source in self.sources.values():
            self.assertEqual(source["status"], "DOWNLOADED")
            self.assertEqual(hashlib.sha256((ROOT / source["stored_path"]).read_bytes()).hexdigest(), source["sha256"])

    def test_every_row_has_matching_source_and_unique_identity(self):
        self.assertEqual(len(self.rows), len({r["observation_id"] for r in self.rows}))
        for row in self.rows:
            self.assertEqual(row["source_sha256"], self.sources[row["source_id"]]["sha256"])
            self.assertTrue(row["source_locator"])
            self.assertIn(row["feature_id"], build.FEATURES)
            self.assertEqual(row["observation_id"], build.identifier(row))

    def test_no_unaccepted_dates_or_metrics_fabricated(self):
        self.assertTrue(all(r["feature_effective_date"] is None and not r["accepted_for_metrics"] for r in self.rows))
        self.assertTrue(all(r["value"] is None for r in self.rows if r["status"] == "UNKNOWN"))

    def test_historical_creta_omission_is_unknown(self):
        rows = [r for r in self.rows if r["source_id"] == "hyundai_creta_2023_brochure" and r["feature_id"] in ("surround_camera_360", "adaptive_cruise_control", "automatic_emergency_braking")]
        self.assertEqual(len(rows), 27)
        self.assertTrue(all(r["status"] == "UNKNOWN" for r in rows))

    def test_creta_starred_acc_not_unconditional(self):
        rows = [r for r in self.rows if r["source_id"] == "hyundai_creta_current_brochure" and r["raw_mark"] == "S*"]
        self.assertEqual(len(rows), 3)
        self.assertTrue(all(r["status"] == "CONDITIONAL_STANDARD" and r["review_status"] == "needs_review" for r in rows))

    def test_seltos_explicit_s_camera_exclusion(self):
        rows = [r for r in self.rows if r["source_id"] == "kia_seltos_facelift_brochure" and r["feature_id"] == "surround_camera_360" and r["grade"] in ("GTX+(S)", "X-Line(S)")]
        self.assertEqual(len(rows), 4)
        self.assertTrue(all(r["status"] == "NOT_AVAILABLE" and r["value"] is False for r in rows))

    def test_manual_acc_unknown_but_fca_reported(self):
        rows = [r for r in self.rows if r["source_id"] == "kia_seltos_current_brochure" and r.get("grade") == "HTX(A)" and r["powertrain_code"] == "G15_6MT"]
        selected = {r["feature_id"]: r for r in rows}
        self.assertEqual(selected["adaptive_cruise_control"]["status"], "UNKNOWN")
        self.assertEqual(selected["automatic_emergency_braking"]["status"], "AVAILABLE_REPORTED")

    def test_ventilation_automatic_qualifier(self):
        rows = [r for r in self.rows if r["source_id"] == "kia_seltos_current_brochure" and r.get("grade") == "HTK(O)" and r["feature_id"] == "ventilated_front_seats"]
        for row in rows:
            expected = "UNKNOWN" if row["powertrain_code"] in ("G15_6MT", "D15_6MT") else "AVAILABLE_REPORTED"
            self.assertEqual(row["status"], expected)

    def test_configuration_rosters_and_screen_measurements(self):
        expected = {r["source_id"]: r["configuration_count"] * len(build.FEATURES) for r in self.kia["grade_rosters"]}
        for source_id, count in expected.items():
            self.assertEqual(sum(r["source_id"] == source_id for r in self.rows), count)
        sizes = [r["value"] for r in self.rows if r["feature_id"] == "front_infotainment_screen_size" and r["value"] is not None]
        self.assertTrue(set(sizes) <= {8.0, 10.25, 12.3})
        self.assertNotIn(11.6, sizes)
        self.assertNotIn(0, sizes)

    def test_invalid_status_is_not_positive(self):
        for token in (None, "", "Some text", "STANDARDISH", "NA"):
            self.assertEqual(build.mark_status(token), ("UNKNOWN", None))
        self.assertEqual(build.mark_status("S*"), ("CONDITIONAL_STANDARD", True))

    def test_hash_change_blocks_stale_curation(self):
        source = self.sources["hyundai_creta_2023_brochure"]
        with self.assertRaises(ValueError):
            build.verify_reviewed_hash(source, {"sha256": "0" * 64})

    def test_changed_url_does_not_reuse_cache(self):
        prior = dict(self.sources["hyundai_creta_2023_brochure"])
        spec = {k: prior[k] for k in ("source_id", "model", "title", "kind")}
        spec["url"] = "https://www.hyundai.com/a-different-source.pdf"
        with patch.object(collect, "build_opener", side_effect=ValueError("network intentionally disabled in test")):
            result = collect.collect_source(spec, prior)
        self.assertEqual(result["status"], "FAILED")
        self.assertNotIn("cache_reused", result)

    def test_duplicate_claims_and_row_order_do_not_change_data(self):
        a = build.expand_seltos(self.kia, copy.deepcopy(self.sources))
        shuffled = copy.deepcopy(self.kia)
        shuffled["source_claims"].reverse()
        shuffled["source_claims"].append(copy.deepcopy(shuffled["source_claims"][0]))
        b = build.expand_seltos(shuffled, copy.deepcopy(self.sources))
        self.assertEqual(sorted(a, key=lambda r: r["observation_id"]), sorted(b, key=lambda r: r["observation_id"]))

    def test_html_rowspan_colspan_alignment(self):
        html = b'<table><tr><th colspan="2">Feature</th><th>E</th><th>King</th></tr><tr><td rowspan="2">ADAS</td><td>FCW</td><td>-</td><td>S</td></tr><tr><td>SCC</td><td>-</td><td>S*</td></tr></table>'
        rows = parse_html(html)["tables"][0]["expanded"]
        self.assertEqual(rows[0], ["Feature", "Feature", "E", "King"])
        self.assertEqual(rows[2], ["ADAS", "SCC", "-", "S*"])

    def test_csv_formula_neutralization_without_json_mutation(self):
        record = dict(self.rows[0], evidence_excerpt="=HYPERLINK(test)")
        with tempfile.TemporaryDirectory() as temporary:
            target = Path(temporary) / "review.csv"
            build.csv_export(target, [record])
            with target.open(encoding="utf-8-sig", newline="") as f:
                exported = list(csv.DictReader(f))[0]
        self.assertTrue(exported["evidence_excerpt"].startswith("'="))
        self.assertEqual(record["evidence_excerpt"], "=HYPERLINK(test)")


if __name__ == "__main__":
    unittest.main()
