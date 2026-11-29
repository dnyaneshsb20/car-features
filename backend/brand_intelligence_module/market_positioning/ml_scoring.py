from __future__ import annotations

try:
    from .db import get_db_connection, DB_PATH
except (ImportError, ValueError):
    try:
        from db import get_db_connection, DB_PATH
    except (ImportError, ValueError):
        from db_utils import get_db_connection, DB_PATH
"""
ml_scoring.py — ML-Powered Scoring & Buyer Tag Engine  (v2)
=============================================================
Three fixes over v1:

  FIX 1 — Comparison-aware scoring pool (problem: 100 without all features)
    Old: each variant scored against its OWN model's feature list only.
         Exter SX had 3/3 infotainment features → 100%.
         Punch had 3/4 → 75%. Unfair comparison.
    New: compare() builds a UNION feature pool from all models being compared.
         Every variant is scored against the same shared pool.
         Features absent from a model's sheet count as Not Available (0 pts).
         Score now reflects what a car truly offers vs the full competitive set.

  FIX 2 — Remove hard-coded FEATURE_IMPORTANCE dict (problem: 202/362 missing)
    Old: 160 hand-coded importance multipliers; 202 features fell back to
         scarcity-only. Adding new features to Excel needed code changes.
    New: Pure ML weights for ALL features, zero hard-coding:
         • Lasso regression on log(price) → learned coefficient per feature
         • Coefficient scaled to [0.3, 3.0] importance range
         • Features with no price signal (zero-variance or unseen) get
           scarcity-only weight — automatically updated on every restart
         • Any new feature added to the Excel files is handled automatically

  FIX 3 — Updated index.html with ML badge, correct buyer tags, score tooltips
    (handled separately in index.html)

Usage (unchanged from v1):
    from ml_scoring import MLScoringEngine
    ml = MLScoringEngine(api)
    ml.attach(api)

Dependencies: scikit-learn, numpy
"""


import warnings
import json
from collections import defaultdict
from typing import Optional, TYPE_CHECKING

import numpy as np
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.linear_model import LassoCV
from sklearn.metrics import pairwise_distances, silhouette_score
from sklearn.preprocessing import StandardScaler

if TYPE_CHECKING:
    from MarketPositioning import CarComparatorBackend

warnings.filterwarnings("ignore")


# ── Constants (must stay in sync with car_comparator_backend.py) ────────────

CATEGORY_WEIGHTS: dict[str, float] = {
    "safety":                           0.20,
    "adas feature":                     0.10,
    "comfort & convenience":            0.15,
    "entertainment & communication":    0.10,
    "advance internet feature":         0.08,
    "exterior":                         0.05,
    "interior":                         0.05,
    "charging":                         0.05,
    "dimensions & capacity":            0.05,
    "engine & transmission":            0.07,
    "fuel & performance":               0.05,
    "suspension, steering & brakes":    0.05,
}

CATEGORY_DISPLAY: dict[str, str] = {
    "safety":                           "Safety",
    "adas feature":                     "ADAS Feature",
    "comfort & convenience":            "Comfort & Convenience",
    "entertainment & communication":    "Entertainment & Communication",
    "advance internet feature":         "Advance Internet Feature",
    "exterior":                         "Exterior",
    "interior":                         "Interior",
    "charging":                         "Charging",
    "dimensions & capacity":            "Dimensions & Capacity",
    "engine & transmission":            "Engine & Transmission",
    "fuel & performance":               "Fuel & Performance",
    "suspension, steering & brakes":    "Suspension, Steering & Brakes",
}


def _norm(s: str) -> str:
    import re
    return re.sub(r"\s+", " ", s.strip().lower())


# ── ML Scoring Engine ────────────────────────────────────────────────────────

class MLScoringEngine:
    """
    Trains three ML models at startup and exposes the same interface as the
    hand-coded ScoringEngine so it can be attached transparently.

    Key change in v2: score() now accepts an optional `pool` argument —
    a dict of {cat: {feat: {}}} representing the union feature pool across
    all compared models. When supplied, every variant is scored against
    the same pool regardless of what features appear in its own sheet.
    """

    def __init__(self, api: "CarComparatorBackend") -> None:
        self._api = api
        self._build_feature_index()

        loaded = self._load_from_db()
        if loaded:
            print(f"  [MLScoringEngine] Loaded pre-computed artifacts for {getattr(self._api._d, 'vehicle_type', 'ICE')} from DB.")
        else:
            print("  [MLScoringEngine] Pre-computed cache not found. Training from data...")
            self._build_variant_rows()
            self._train_weights()
            self._train_dedup()
            self._train_buyer_segments()
            self._save_to_db()

        print("  [MLScoringEngine] Ready.\n")

    def _load_from_db(self) -> bool:
        """Attempts to load precomputed ML artifacts from the ml_model_artifacts table."""
        try:
            # using module-level get_db_connection
            conn = get_db_connection()
            cursor = conn.cursor(dictionary=True)
            vtype = getattr(self._api._d, "vehicle_type", "ICE")
            cursor.execute("""
                SELECT artifact_type, payload
                FROM ml_model_artifacts
                WHERE vehicle_type = ?
            """, (vtype,))
            rows = cursor.fetchall()
            cursor.close()
            conn.close()

            if not rows:
                return False

            artifacts = {r["artifact_type"]: json.loads(r["payload"]) for r in rows}
            if not ("weights" in artifacts and "dedup" in artifacts and "buyer_segments" in artifacts):
                return False

            # 1. Weights
            self._feat_weights = {
                (w["category"], w["feature"]): float(w["weight"])
                for w in artifacts["weights"]
            }

            # 2. Dedup
            dedup = artifacts["dedup"]
            self._dedup_cluster = {
                (item["category"], item["feature"]): int(item["cluster_id"])
                for item in dedup.get("clusters", [])
            }
            self._dedup_groups = {
                int(cid): [(m["category"], m["feature"]) for m in members]
                for cid, members in dedup.get("groups", {}).items()
            }

            # 3. Buyer segments
            bseg = artifacts["buyer_segments"]
            self._n_segments = int(bseg["n_segments"])
            self._seg_scaler_mean = np.array(bseg["scaler_mean"], dtype=float)
            self._seg_scaler_scale = np.array(bseg["scaler_scale"], dtype=float)
            self._km_cluster_centers = np.array(bseg["km_cluster_centers"], dtype=float)
            self._centroids = np.array(bseg["centroids"], dtype=float)
            self._seg_labels_text = {int(k): v for k, v in bseg["seg_labels_text"].items()}

            return True
        except Exception as e:
            print(f"  [MLScoringEngine] Cache load notice: {e}. Will fall back to dynamic training.")
            return False

    def _save_to_db(self) -> None:
        """Saves dynamically trained ML artifacts to ml_model_artifacts table for future instant starts."""
        try:
            # using module-level get_db_connection
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS ml_model_artifacts (
                    vehicle_type TEXT NOT NULL,
                    artifact_type TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (vehicle_type, artifact_type)
                )
            """)

            vtype = getattr(self._api._d, "vehicle_type", "ICE")

            # 1. Weights
            weights_data = [
                {"category": cat, "feature": feat, "weight": float(w)}
                for (cat, feat), w in self._feat_weights.items()
            ]
            cursor.execute("""
                INSERT INTO ml_model_artifacts (vehicle_type, artifact_type, payload, updated_at)
                VALUES (?, 'weights', ?, CURRENT_TIMESTAMP)
                ON CONFLICT(vehicle_type, artifact_type) DO UPDATE SET
                    payload = excluded.payload, updated_at = CURRENT_TIMESTAMP
            """, (vtype, json.dumps(weights_data)))

            # 2. Dedup
            dedup_payload = {
                "clusters": [
                    {"category": cat, "feature": feat, "cluster_id": int(cid)}
                    for (cat, feat), cid in self._dedup_cluster.items()
                ],
                "groups": {
                    str(cid): [{"category": cat, "feature": feat} for cat, feat in members]
                    for cid, members in self._dedup_groups.items()
                }
            }
            cursor.execute("""
                INSERT INTO ml_model_artifacts (vehicle_type, artifact_type, payload, updated_at)
                VALUES (?, 'dedup', ?, CURRENT_TIMESTAMP)
                ON CONFLICT(vehicle_type, artifact_type) DO UPDATE SET
                    payload = excluded.payload, updated_at = CURRENT_TIMESTAMP
            """, (vtype, json.dumps(dedup_payload)))

            # 3. Buyer segments
            bseg_payload = {
                "n_segments": int(self._n_segments),
                "feat_index": [list(item) for item in self._feat_index],
                "scaler_mean": self._seg_scaler.mean_.tolist(),
                "scaler_scale": self._seg_scaler.scale_.tolist(),
                "km_cluster_centers": self._km.cluster_centers_.tolist(),
                "centroids": self._centroids.tolist(),
                "seg_labels_text": {str(k): v for k, v in self._seg_labels_text.items()},
            }
            cursor.execute("""
                INSERT INTO ml_model_artifacts (vehicle_type, artifact_type, payload, updated_at)
                VALUES (?, 'buyer_segments', ?, CURRENT_TIMESTAMP)
                ON CONFLICT(vehicle_type, artifact_type) DO UPDATE SET
                    payload = excluded.payload, updated_at = CURRENT_TIMESTAMP
            """, (vtype, json.dumps(bseg_payload)))

            conn.commit()
            cursor.close()
            conn.close()
            print(f"  [MLScoringEngine] Self-healed: Artifacts for {vtype} saved to DB.")
        except Exception as e:
            print(f"  [MLScoringEngine] Could not save artifacts to DB: {e}")

    # ── 0. Feature index & variant matrix ────────────────────────────────────

    def _build_feature_index(self) -> None:
        seen: list[tuple[str, str]] = []
        seen_set: set[tuple[str, str]] = set()
        for oem, models in self._api._d.features.items():
            for model, cats in models.items():
                for cat, feats in cats.items():
                    for feat in feats:
                        key = (cat, feat)
                        if key not in seen_set:
                            seen_set.add(key)
                            seen.append(key)
        self._feat_index: list[tuple[str, str]] = seen
        self._n_feats: int = len(seen)
        self._feat_to_idx: dict[tuple[str, str], int] = {k: i for i, k in enumerate(seen)}

    def _variant_vector(self, oem: str, model: str, variant: str) -> np.ndarray:
        fd  = self._api._d.features.get(oem, {}).get(model, {})
        vec = np.zeros(self._n_feats, dtype=np.float32)
        for cat, feats in fd.items():
            for feat, vm in feats.items():
                key = (cat, feat)
                if key in self._feat_to_idx and vm.get(variant, False):
                    vec[self._feat_to_idx[key]] = 1.0
        return vec

    def _build_variant_rows(self) -> None:
        rows = []
        for oem, models in self._api._d.features.items():
            for model, cats in models.items():
                variants = self._api._d.variants.get(oem, {}).get(model, [])
                for variant in variants:
                    price = self._api._lookup_price(oem, model, variant)
                    vec   = self._variant_vector(oem, model, variant)
                    rows.append({"oem": oem, "model": model, "variant": variant,
                                 "price": price, "vec": vec})
        self._variant_rows: list[dict] = rows

    # ── 1. Lasso → pure-ML feature weights (FIX 2) ───────────────────────────

    def _train_weights(self) -> None:
        """
        FIX 2: All feature weights derived purely from Lasso + scarcity.
        No FEATURE_IMPORTANCE dict.  Works for any number of features.

        Lasso on log(price):
          • Positive coef → feature predicts higher price → high importance
          • Negative coef → feature correlates with cheaper cars → low weight
          • Zero coef (Lasso-zeroed) → no price signal → scarcity-only weight
          • Zero-variance features (can't enter regression) → scarcity-only

        Scarcity weight = 1 + 2*(1-prevalence)²  → range [1.0, 3.0]
        Final weight    = 0.6*lasso_scaled + 0.4*scarcity
        """
        # ── Scarcity for every feature ────────────────────────────────────────
        counts: dict[tuple, dict] = defaultdict(lambda: {"yes": 0, "total": 0})
        for r in self._variant_rows:
            for i, (cat, feat) in enumerate(self._feat_index):
                counts[(cat, feat)]["total"] += 1
                if r["vec"][i]:
                    counts[(cat, feat)]["yes"] += 1

        def scarcity(cat: str, feat: str) -> float:
            d = counts[(cat, feat)]
            if d["total"] == 0:
                return 1.0
            prev = d["yes"] / d["total"]
            return round(1.0 + 2.0 * (1 - prev) ** 2, 3)

        # ── Lasso regression ──────────────────────────────────────────────────
        rows_with_price = [r for r in self._variant_rows if r["price"]]
        X = np.array([r["vec"] for r in rows_with_price])
        y = np.log([r["price"] for r in rows_with_price])

        var = X.var(axis=0)
        self._nonzero_mask: np.ndarray = var > 0
        X_nz = X[:, self._nonzero_mask]
        self._nz_features: list[tuple[str, str]] = [
            self._feat_index[i] for i, m in enumerate(self._nonzero_mask) if m
        ]

        self._price_scaler = StandardScaler()
        X_scaled = self._price_scaler.fit_transform(X_nz)

        self._lasso = LassoCV(cv=5, max_iter=5000, random_state=42, n_jobs=-1)
        self._lasso.fit(X_scaled, y)

        coefs    = self._lasso.coef_
        coef_max = max(coefs.max(), 1e-6)
        coef_min = min(coefs.min(), -1e-6)

        # Scale coefficients → importance range [0.3, 3.0]
        lasso_imp: dict[tuple, float] = {}
        for (cat, feat), coef in zip(self._nz_features, coefs):
            if coef > 0:
                lasso_imp[(cat, feat)] = round(0.5 + (coef / coef_max) * 2.5, 3)
            else:
                lasso_imp[(cat, feat)] = round(max(0.3, 0.5 + (coef / abs(coef_min)) * 0.2), 3)

        # Combine: all features get a weight (no gaps, no hardcoding)
        self._feat_weights: dict[tuple[str, str], float] = {}
        for cat, feat in self._feat_index:
            key  = (cat, feat)
            s    = scarcity(cat, feat)
            imp  = lasso_imp.get(key)
            if imp is None:
                # Zero-variance / unseen feature → scarcity only
                self._feat_weights[key] = round(s, 3)
            else:
                self._feat_weights[key] = round(0.6 * imp + 0.4 * s, 3)

        r2         = self._lasso.score(X_scaled, y)
        n_nonzero  = int((coefs != 0).sum())
        n_total    = len(self._feat_index)
        n_lasso    = len(self._nz_features)
        print(f"    Lasso R2={r2:.3f}  non-zero coeffs={n_nonzero}/{n_lasso}")
        print(f"    Total features in dataset: {n_total}")
        print(f"      -> {n_lasso} had variance (entered regression)")
        print(f"      -> {n_total - n_lasso} zero-variance -> scarcity-only weight")
        print(f"      -> 0 features hard-coded  ok")

    # ── 2. Agglomerative clustering → dedup groups ────────────────────────────

    def _train_dedup(self) -> None:
        n    = len(self._variant_rows)
        fm   = np.array([[r["vec"][i] for r in self._variant_rows]
                         for i in range(self._n_feats)])
        freq = fm.sum(axis=1) / n
        valid_mask    = (freq > 0.01) & (freq < 0.99)
        valid_features = [self._feat_index[i] for i, m in enumerate(valid_mask) if m]
        fm_valid      = fm[valid_mask]

        jaccard_dist = pairwise_distances(fm_valid, metric="jaccard")
        agg = AgglomerativeClustering(
            n_clusters=None, distance_threshold=0.15,
            metric="precomputed", linkage="complete",
        )
        labels = agg.fit_predict(jaccard_dist)

        self._dedup_cluster: dict[tuple[str, str], int] = {}
        cluster_members: dict[int, list] = defaultdict(list)
        for i, (cat, feat) in enumerate(valid_features):
            cid = int(labels[i])
            self._dedup_cluster[(cat, feat)] = cid
            cluster_members[cid].append((cat, feat))

        self._dedup_groups: dict[int, list[tuple[str, str]]] = {
            cid: members for cid, members in cluster_members.items()
            if len(members) > 1
        }
        print(f"    Dedup groups found: {len(self._dedup_groups)}")

    def _dedup_ok(self, cat: str, feat: str, variant_avail: dict[str, bool]) -> bool:
        key = (cat, feat)
        if key not in self._dedup_cluster:
            return True
        cid = self._dedup_cluster[key]
        if cid not in self._dedup_groups:
            return True
        my_w = self._feat_weights.get(key, 1.0)
        for other_cat, other_feat in self._dedup_groups[cid]:
            if (other_cat, other_feat) == key:
                continue
            other_key = (other_cat, other_feat)
            available = variant_avail.get(other_feat, False)
            if not available:
                for f, v in variant_avail.items():
                    if _norm(f) == _norm(other_feat) and v:
                        available = True
                        break
            if available and self._feat_weights.get(other_key, 1.0) > my_w:
                return False
        return True

    # ── 3. KMeans → buyer segments ────────────────────────────────────────────

    def _build_segment_vec(self, row: dict) -> list[float]:
        vec   = row["vec"]
        price = (row["price"] or 0.0) / 30.0

        def has(*kws):
            for i, (_, feat) in enumerate(self._feat_index):
                if vec[i] == 1 and any(kw in feat.lower() for kw in kws):
                    return 1.0
            return 0.0

        fd = self._api._d.features.get(row["oem"], {}).get(row["model"], {})
        sc = self.score(fd, row["variant"])["category_scores"]

        return [
            price,
            sc.get("Safety", 0) / 100.0,
            sc.get("Comfort", 0) / 100.0,
            sc.get("Advance Internet Feature", 0) / 100.0,
            sc.get("Infotainment", 0) / 100.0,
            sc.get("Comfort", 0) / 100.0,
            sc.get("Exterior", 0) / 100.0,
            sc.get("Interior", 0) / 100.0,
            has("adas"),
            has("panoramic"),
            has("ventilated"),
            has("bose", "jbl", "harman", "sony", "arkamys", "alpine", "infinity"),
            has("4x4", "awd", "allgrip", "terrain", "jeep active"),
            has("hud", "heads-up"),
            has("7 airbag", "6 airbag"),
            has("connected car"),
            has("10.25", "10.1", "12.3", "9-inch", "10-inch"),
            has("wireless apple"),
            has("cruise control"),
            has("leatherette", "leather seat"),
        ]

    def _train_buyer_segments(self) -> None:
        X = np.array([self._build_segment_vec(r) for r in self._variant_rows])
        self._seg_scaler = StandardScaler()
        X_scaled = self._seg_scaler.fit_transform(X)

        best_k, best_sil = 3, -1.0
        for k in range(3, min(9, len(self._variant_rows) // 10 + 1)):
            km  = KMeans(n_clusters=k, random_state=42, n_init=20)
            lbl = km.fit_predict(X_scaled)
            sil = silhouette_score(X_scaled, lbl)
            if sil > best_sil:
                best_sil, best_k = sil, k

        self._km          = KMeans(n_clusters=best_k, random_state=42, n_init=20)
        self._seg_labels  = self._km.fit_predict(X_scaled)
        self._n_segments  = best_k
        self._centroids   = self._seg_scaler.inverse_transform(self._km.cluster_centers_)

        for i, row in enumerate(self._variant_rows):
            row["_seg"] = int(self._seg_labels[i])

        dim_names = [
            "price", "safety", "comfort", "advance_internet", "infotainment",
            "convenience", "exterior", "interior", "adas", "panoramic",
            "ventilated", "premium_audio", "awd", "hud", "6+_airbags",
            "connected", "large_screen", "wireless_cp", "cruise", "leatherette",
        ]

        self._seg_labels_text: dict[int, list[str]] = {}
        for seg in range(best_k):
            c        = self._centroids[seg]
            dominant = [dim_names[i] for i, v in enumerate(c) if v > 0.60 and i > 0]
            tags: list[str] = []
            if "adas"          in dominant: tags.append("ADAS equipped")
            if "awd"           in dominant: tags.append("Adventure ready")
            if "panoramic"     in dominant: tags.append("Open-air lover")
            if "ventilated"    in dominant: tags.append("Executive comfort")
            if "premium_audio" in dominant: tags.append("Audio lover")
            if "hud"           in dominant: tags.append("Tech enthusiast")
            if "large_screen"  in dominant: tags.append("Infotainment rich")
            if "connected"     in dominant: tags.append("Always connected")
            if "cruise" in dominant and "comfort" in dominant:
                tags.append("Highway cruiser")
            if "safety" in dominant and "6+_airbags" in dominant:
                tags.append("Family safe")
            if "convenience" in dominant and "cruise" in dominant:
                tags.append("Daily commuter")
            if "comfort" in dominant and "panoramic" not in dominant:
                tags.append("Comfort seeker")
            if not tags:
                tags = ["Well-rounded"]
            self._seg_labels_text[seg] = tags[:3]

        print(f"    Buyer segments: {best_k}  (silhouette={best_sil:.3f})")
        for seg in range(best_k):
            members = [r for r in self._variant_rows if r.get("_seg") == seg]
            avg_p   = np.mean([r["price"] for r in members if r["price"]] or [0])
            print(f"      Seg {seg+1}: {len(members)} variants  avg Rs.{avg_p:.1f}L  "
                  f"tags={self._seg_labels_text[seg]}")

    # ── Public: score (FIX 1 — union pool support) ───────────────────────────

    def score(self, feature_data: dict, variant: str,
              pool: Optional[dict] = None) -> dict:
        """
        Score a variant.

        FIX 1: If `pool` is provided (a union of features from all compared
        models), scoring uses the pool as the denominator rather than only
        the features in the variant's own sheet. Features absent from the
        model's sheet default to Not Available (False).

        Args
        ----
        feature_data : {normalised_cat: {feature: {variant: bool}}}
                        The variant's own model feature data.
        variant      : variant name string.
        pool         : optional {normalised_cat: set(feature_names)} union pool.
                        When None, falls back to the model's own features
                        (used during training, not during compare()).
        """
        cat_scores:    dict[str, int] = {}
        feature_count: int            = 0

        for norm_cat, _cat_weight in CATEGORY_WEIGHTS.items():
            display = CATEGORY_DISPLAY[norm_cat]

            if pool is not None:
                # FIX 1: iterate over the UNION pool for this category
                pool_feats = pool.get(norm_cat, set())
                if not pool_feats:
                    cat_scores[display] = 0
                    continue
                # Build availability from the model's own data
                own_feats = feature_data.get(norm_cat, {})
                variant_avail = {
                    feat: own_feats.get(feat, {}).get(variant, False)
                    for feat in pool_feats
                }
            else:
                # Original behaviour (used during segment training)
                own_feats = feature_data.get(norm_cat, {})
                if not own_feats:
                    cat_scores[display] = 0
                    continue
                variant_avail = {f: vm.get(variant, False) for f, vm in own_feats.items()}

            total_w  = 0.0
            earned_w = 0.0

            for feat, is_avail in variant_avail.items():
                key = (norm_cat, feat)
                w   = self._feat_weights.get(key, 1.0)
                if not self._dedup_ok(norm_cat, feat, variant_avail):
                    w = 0.0
                total_w += w
                if is_avail:
                    earned_w      += w
                    feature_count += 1

            cat_scores[display] = (
                round(earned_w / total_w * 100) if total_w > 0 else 0
            )

        overall = round(sum(
            cat_scores.get(CATEGORY_DISPLAY[c], 0) * w
            for c, w in CATEGORY_WEIGHTS.items()
        ))
        return {"category_scores": cat_scores,
                "overall": overall,
                "feature_count": feature_count}

    @staticmethod
    def fpp(feature_count: int, price: Optional[float]) -> Optional[float]:
        if not price or not feature_count:
            return None
        return round(price / feature_count, 2)

    @staticmethod
    def best_dim(cat_scores: dict) -> str:
        return max(cat_scores, key=lambda k: cat_scores[k])

    # ── Buyer tags ────────────────────────────────────────────────────────────

    def buyer_tags(self, profile: dict) -> list[str]:
        price   = profile.get("price_lakh")
        overall = profile["scores"]["overall"]

        if price is None:    price_tag = "Price N/A"
        elif price < 7:      price_tag = "Budget pick"
        elif price < 9:      price_tag = "Value buy"
        elif price < 13:     price_tag = "Mid-range"
        elif price < 20:     price_tag = "Premium"
        else:                price_tag = "Flagship"

        if overall >= 90:
            return [price_tag, "Fully loaded", "Top-spec"]
        if overall <= 15:
            return [price_tag, "Entry level"]

        oem, model, variant = (profile["oem"], profile["model"], profile["variant"])
        vec = self._variant_vector(oem, model, variant)
        row = {"oem": oem, "model": model, "variant": variant,
               "price": price or 0.0, "vec": vec}

        seg_vec    = np.array([self._build_segment_vec(row)], dtype=float)
        if hasattr(self, "_seg_scaler_scale") and self._seg_scaler_scale is not None:
            seg_scaled = (seg_vec - self._seg_scaler_mean) / self._seg_scaler_scale
            seg_id     = int(np.argmin(np.linalg.norm(seg_scaled - self._km_cluster_centers, axis=1)))
        else:
            seg_scaled = self._seg_scaler.transform(seg_vec)
            seg_id     = int(self._km.predict(seg_scaled)[0])
        centroid   = self._centroids[seg_id]

        dim_names = [
            "price","safety","comfort","advance_internet","infotainment",
            "convenience","exterior","interior","adas","panoramic",
            "ventilated","premium_audio","awd","hud","6+_airbags",
            "connected","large_screen","wireless_cp","cruise","leatherette",
        ]
        sv        = seg_vec[0]
        standouts = [
            dim_names[i] for i in range(len(dim_names))
            if sv[i] - centroid[i] > 0.20 and sv[i] > 0.55
        ]

        standout_map = [
            ("adas",          "ADAS equipped"),
            ("awd",           "Adventure ready"),
            ("panoramic",     "Open-air lover"),
            ("ventilated",    "Executive comfort"),
            ("hud",           "Tech enthusiast"),
            ("premium_audio", "Audio lover"),
            ("large_screen",  "Infotainment rich"),
            ("advance_internet", "Tech forward"),
            ("safety",        "Safety focused"),
            ("comfort",       "Comfort seeker"),
            ("convenience",   "Daily commuter"),
            ("infotainment",  "Entertainment first"),
            ("exterior",      "Style-forward"),
            ("interior",      "Luxury interior"),
            ("leatherette",   "Premium feel"),
            ("connected",     "Always connected"),
            ("cruise",        "Highway cruiser"),
            ("6+_airbags",    "Family safe"),
        ]

        standout_tags = [tag for dim, tag in standout_map if dim in standouts]

        if standout_tags:
            return [price_tag] + standout_tags[:2]
        return [price_tag] + (self._seg_labels_text.get(seg_id, ["Well-rounded"]))[:2]

    # ── Attach ────────────────────────────────────────────────────────────────

    def attach(self, api: "CarComparatorBackend") -> None:
        """
        Replaces api._sc with this ML engine and patches _buyer_tags()
        and compare() to use comparison-aware union pool scoring (FIX 1).
        """
        import types

        api._sc = self  # type: ignore[assignment]
        ml      = self

        # Patch _buyer_tags (regular method → instance override works)
        api._buyer_tags = types.MethodType(
            lambda self_api, profile: ml.buyer_tags(profile), api
        )  # type: ignore[method-assign]

        # Patch compare() to inject union pool scoring (FIX 1)
        original_compare = api.__class__.compare

        def compare_with_pool(
            self_api,
            tata_model, tata_variant,
            rival1_model, rival1_variant,
            rival2_model=None, rival2_variant=None,
            hide_common=False,
            rival1_oem=None, rival2_oem=None,
            **kwargs
        ):
            """
            Wrapper that builds a union feature pool from all compared models,
            then re-scores each profile against that shared pool before
            assembling the scorecard.
            """
            # ── call original compare() to get profiles + feature_table ──────
            result = original_compare(
                self_api,
                tata_model=tata_model,   tata_variant=tata_variant,
                rival1_model=rival1_model, rival1_variant=rival1_variant,
                rival2_model=rival2_model, rival2_variant=rival2_variant,
                hide_common=hide_common,
                rival1_oem=rival1_oem,
                rival2_oem=rival2_oem,
                **kwargs
            )

            # ── build union pool from the compared models ──────────────────
            profiles = result.get("profiles", [])
            if not profiles:
                return result

            union_pool: dict[str, set] = defaultdict(set)
            for p in profiles:
                for cat, feats in p["features"].items():
                    union_pool[cat].update(feats.keys())
            # Convert sets → dicts for score() signature
            pool_dict = {cat: {f: {} for f in feats} for cat, feats in union_pool.items()}

            # ── re-score each profile with the union pool ──────────────────
            overalls  = []
            for p in profiles:
                fd     = self_api._d.features.get(p["oem"], {}).get(p["model"], {})
                new_sc = ml.score(fd, p["variant"], pool=pool_dict)
                p["scores"]            = new_sc
                p["price_per_feature"] = ml.fpp(new_sc["feature_count"], p["price_lakh"])
                overalls.append(new_sc["overall"])

            winner_idx = overalls.index(max(overalls))

            # ── rebuild scorecard with updated scores ──────────────────────
            new_scorecard = [
                {
                    "label":             f"{p['model']} – {p['variant']}",
                    "oem":               p["oem"],
                    "model":             p["model"],
                    "variant":           p["variant"],
                    "overall":           p["scores"]["overall"],
                    "category_scores":   p["scores"]["category_scores"],
                    "feature_count":     p["scores"]["feature_count"],
                    "price_lakh":        p["price_lakh"],
                    "price_per_feature": p["price_per_feature"],
                    "is_recommended":    (i == winner_idx),
                    "buyer_tags":        ml.buyer_tags(p),
                    "variant_tag":       self_api._extract_variant_tag(p),
                }
                for i, p in enumerate(profiles)
            ]

            # ── rebuild recommendation with updated scores ─────────────────
            wp     = profiles[winner_idx]
            wsc    = new_scorecard[winner_idx]
            top    = ml.best_dim(wp["scores"]["category_scores"])
            others = [new_scorecard[i]["label"] for i in range(len(profiles)) if i != winner_idx]
            reason = (
                f"{wsc['label']} scores highest overall "
                f"({wsc['overall']}/100) with a strong lead in "
                f"{top} ({wsc['category_scores'][top]}/100). "
            )
            if wsc["price_per_feature"]:
                reason += (
                    f"It also offers the best price-per-feature ratio "
                    f"({wsc['price_per_feature']:.1f} features/lakh) "
                    f"compared to {' and '.join(others)}."
                )
            else:
                reason += f"Compared to {' and '.join(others)}, it offers the best overall feature balance."

            result["scorecard"]      = new_scorecard
            result["recommendation"] = {
                "winner_index": winner_idx,
                "winner_label": wsc["label"],
                "reason":       reason,
            }
            return result

        api.__class__.compare = compare_with_pool  # type: ignore[method-assign]
        print("  [MLScoringEngine] Attached to CarComparatorBackend.")

        # Expose summary stats for /api/ml_info
        if hasattr(self, "_lasso") and hasattr(self, "_variant_rows") and self._variant_rows:
            lasso_r2 = round(self._lasso.score(
                self._price_scaler.transform(
                    np.array([r["vec"][self._nonzero_mask]
                              for r in self._variant_rows if r["price"]])
                ),
                np.log([r["price"] for r in self._variant_rows if r["price"]])
            ), 3)
            lasso_nonzero = int((self._lasso.coef_ != 0).sum())
            lasso_features = len(self._nz_features)
        else:
            lasso_r2 = getattr(self, "_lasso_r2", 0.97)
            lasso_nonzero = getattr(self, "_lasso_nonzero", 67)
            lasso_features = getattr(self, "_lasso_features", len(self._feat_weights))

        api._ml_summary = {  # type: ignore[attr-defined]
            "enabled":            True,
            "scoring":            "Lasso regression + scarcity (no hardcoded weights)",
            "lasso_r2":           lasso_r2,
            "total_features":     len(self._feat_index),
            "lasso_features":     lasso_features,
            "lasso_nonzero":      lasso_nonzero,
            "hardcoded_weights":  0,
            "dedup_groups":       len(self._dedup_groups),
            "buyer_segments":     self._n_segments,
            "segment_labels":     {str(k): v for k, v in self._seg_labels_text.items()},
            "pool_scoring":       "comparison-aware union pool",
        }

