# backend/brand_intelligence_module/variant_simulator/simulator_engine.py
"""
VARIANT SIMULATION ENGINE & PERSISTENCE
Executes simulation benchmarks between the customized Tata variant and the competitor variant,
and saves finalized simulations to digital_lab_simulations.
"""

from fastapi import HTTPException
from typing import Dict, Any

try:
    from .db import get_db_connection
    from .schemas import SimulatePayload, SaveSimulationPayload
    from .scoring import (
        _ensure_scarcity,
        _normalise_feature_value,
        compute_score,
        compute_price_score,
        FEATURE_WEIGHT,
        PRICE_WEIGHT
    )
except (ImportError, ValueError):
    from db import get_db_connection
    from schemas import SimulatePayload, SaveSimulationPayload
    from scoring import (
        _ensure_scarcity,
        _normalise_feature_value,
        compute_score,
        compute_price_score,
        FEATURE_WEIGHT,
        PRICE_WEIGHT
    )


def simulate(payload: SimulatePayload) -> Dict[str, Any]:
    """
    Score the custom Tata variant vs the chosen competitor variant.

    Final score = Feature Score × 40% + Price Score × 60%

    Feature scoring matches MarketPositioning._build_profile() exactly:
      fd = model's full feature universe (all variants of that model)
      score = variant's earned points / model's total possible points

    Price scoring compares the variant's price within its model's price range:
      cheaper relative to the range → higher price score.

    Computes comprehensive Advantages, Disadvantages, Price Delta,
    and Category-level benchmarks for both Existing and New Model Concept simulations.
    """
    try:
        _ensure_scarcity()
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        is_new = bool(payload.is_new_model or payload.tata_model_id <= 0)
        template_id = payload.template_model_id if is_new and payload.template_model_id and payload.template_model_id > 0 else None

        # ---- COMPETITOR SIDE -------------------------------------------------
        # Load competitor's model_id
        cursor.execute("SELECT model_id FROM variants WHERE variant_id = ?", (payload.competitor_variant_id,))
        comp_model_row = cursor.fetchone()
        if not comp_model_row:
            cursor.close()
            conn.close()
            raise HTTPException(status_code=404, detail="Competitor variant not found")
        comp_model_id = comp_model_row['model_id']

        # Load price range for the competitor model
        cursor.execute("""
            SELECT MIN(price_lakhs) AS min_price, MAX(price_lakhs) AS max_price
            FROM variants WHERE model_id = ?
        """, (comp_model_id,))
        comp_price_row = cursor.fetchone()
        comp_min_price = float(comp_price_row['min_price']) if comp_price_row and comp_price_row['min_price'] is not None else 0
        comp_max_price = float(comp_price_row['max_price']) if comp_price_row and comp_price_row['max_price'] is not None else 0

        # Load actual price of selected competitor variant
        cursor.execute("SELECT price_lakhs FROM variants WHERE variant_id = ?", (payload.competitor_variant_id,))
        comp_variant_price_row = cursor.fetchone()
        comp_variant_price = float(comp_variant_price_row['price_lakhs']) if comp_variant_price_row and comp_variant_price_row['price_lakhs'] is not None else 0

        # Load ALL distinct features from competitor's model (its own benchmark)
        cursor.execute("""
            SELECT DISTINCT f.feature_name, fc.category_name AS category
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            JOIN variants v ON vf.variant_id = v.variant_id
            WHERE v.model_id = ?
        """, (comp_model_id,))
        comp_all_features = cursor.fetchall()

        # Load features equipped on this specific competitor variant
        cursor.execute("""
            SELECT f.feature_name, fc.category_name AS category, vf.feature_value
            FROM variant_features vf
            JOIN features f ON vf.feature_id = f.feature_id
            JOIN feature_categories fc ON f.category_id = fc.category_id
            WHERE vf.variant_id = ?
        """, (payload.competitor_variant_id,))
        comp_variant_rows = cursor.fetchall()

        # ---- TATA SIDE -------------------------------------------------------
        if not is_new and payload.tata_model_id > 0:
            # Existing Model: load model-specific price band and feature universe
            cursor.execute("""
                SELECT MIN(price_lakhs) AS min_price, MAX(price_lakhs) AS max_price
                FROM variants WHERE model_id = ?
            """, (payload.tata_model_id,))
            tata_price_row = cursor.fetchone()
            tata_min_price = float(tata_price_row['min_price']) if tata_price_row and tata_price_row['min_price'] is not None else 0
            tata_max_price = float(tata_price_row['max_price']) if tata_price_row and tata_price_row['max_price'] is not None else 0

            cursor.execute("""
                SELECT DISTINCT f.feature_name, fc.category_name AS category
                FROM variant_features vf
                JOIN features f ON vf.feature_id = f.feature_id
                JOIN feature_categories fc ON f.category_id = fc.category_id
                JOIN variants v ON vf.variant_id = v.variant_id
                WHERE v.model_id = ?
            """, (payload.tata_model_id,))
            tata_all_features = cursor.fetchall()
        elif template_id:
            # New Model based on existing Tata template
            cursor.execute("""
                SELECT MIN(price_lakhs) AS min_price, MAX(price_lakhs) AS max_price
                FROM variants WHERE model_id = ?
            """, (template_id,))
            tata_price_row = cursor.fetchone()
            tata_min_price = float(tata_price_row['min_price']) if tata_price_row and tata_price_row['min_price'] is not None else comp_min_price
            tata_max_price = float(tata_price_row['max_price']) if tata_price_row and tata_price_row['max_price'] is not None else comp_max_price

            cursor.execute("""
                SELECT DISTINCT f.feature_name, fc.category_name AS category
                FROM variant_features vf
                JOIN features f ON vf.feature_id = f.feature_id
                JOIN feature_categories fc ON f.category_id = fc.category_id
                JOIN variants v ON vf.variant_id = v.variant_id
                WHERE v.model_id = ?
            """, (template_id,))
            tata_all_features = cursor.fetchall()
        else:
            # Greenfield New Model without template: benchmarked against market segment / competitor
            tata_min_price = comp_min_price
            tata_max_price = comp_max_price
            tata_all_features = comp_all_features

        cursor.close()
        conn.close()

        feat_to_cat = {row['feature_name']: row['category'].strip().lower() for row in tata_all_features}

        # Resolve user's custom feature state into {norm_cat: {feat: val}}
        tata_actual: dict[str, dict[str, object]] = {}
        for key, val in payload.custom_features.items():
            parts = key.split('|')
            if len(parts) == 2:
                norm_cat = parts[0].strip().lower()
                feat_name = parts[1]
                tata_actual.setdefault(norm_cat, {})[feat_name] = val
            else:
                feat_name = key
                norm_cat = feat_to_cat.get(feat_name, "")
                if norm_cat:
                    tata_actual.setdefault(norm_cat, {})[feat_name] = val

        # Build Tata scoring dict against its benchmark
        tata_by_cat: dict[str, dict[str, object]] = {}
        for row in tata_all_features:
            norm_cat = row['category'].strip().lower()
            feat_name = row['feature_name']
            tata_by_cat.setdefault(norm_cat, {})[feat_name] = tata_actual.get(norm_cat, {}).get(feat_name, False)

        # Build Competitor actual features dict
        comp_actual: dict[str, dict[str, object]] = {}
        for feat in comp_variant_rows:
            norm_cat = feat['category'].strip().lower()
            comp_actual.setdefault(norm_cat, {})[feat['feature_name']] = _normalise_feature_value(feat['feature_value'])

        # Build competitor scoring dict against its own model benchmark
        comp_by_cat: dict[str, dict[str, object]] = {}
        for row in comp_all_features:
            norm_cat = row['category'].strip().lower()
            feat_name = row['feature_name']
            comp_by_cat.setdefault(norm_cat, {})[feat_name] = comp_actual.get(norm_cat, {}).get(feat_name, False)

        # Score both sides independently — feature scores
        tata_feature_score, tata_cat_scores = compute_score(tata_by_cat)
        tata_feature_count = sum(1 for cat_feats in tata_by_cat.values() for val in cat_feats.values() if val)

        comp_feature_score, comp_cat_scores = compute_score(comp_by_cat)
        comp_feature_count = sum(1 for cat_feats in comp_by_cat.values() for val in cat_feats.values() if val)

        # Price scores
        tata_price_score = compute_price_score(payload.variant_price, tata_min_price, tata_max_price)
        comp_price_score_val = compute_price_score(comp_variant_price, comp_min_price, comp_max_price)

        # Blended final scores: Feature × 40% + Price × 60%
        tata_score = round(tata_feature_score * FEATURE_WEIGHT + tata_price_score * PRICE_WEIGHT)
        comp_score = round(comp_feature_score * FEATURE_WEIGHT + comp_price_score_val * PRICE_WEIGHT)

        # ---------------- ADVANTAGES & DISADVANTAGES ENGINE -------------------
        # 1. Tata Advantages (Tata has equipped, competitor lacks or does not have)
        tata_advantages = []
        # 2. Competitor Advantages (Competitor has equipped, Tata lacks or does not have)
        competitor_advantages = []
        shared_count = 0

        # Scan all Tata custom features
        for norm_cat, feats in tata_actual.items():
            for fname, fval in feats.items():
                tata_equipped = bool(fval and fval not in (False, "", "0", "no", "not available"))
                comp_val = comp_actual.get(norm_cat, {}).get(fname)
                comp_equipped = bool(comp_val and comp_val not in (False, "", "0", "no", "not available"))

                if tata_equipped and not comp_equipped:
                    tata_advantages.append({
                        "feature_name": fname,
                        "category": norm_cat,
                        "tata_value": str(fval) if not isinstance(fval, bool) else "Equipped",
                        "competitor_value": "Not Available"
                    })
                elif tata_equipped and comp_equipped:
                    shared_count += 1

        # Scan competitor features for competitor advantages
        for norm_cat, feats in comp_actual.items():
            for fname, cval in feats.items():
                comp_equipped = bool(cval and cval not in (False, "", "0", "no", "not available"))
                tata_val = tata_actual.get(norm_cat, {}).get(fname)
                tata_equipped = bool(tata_val and tata_val not in (False, "", "0", "no", "not available"))

                if comp_equipped and not tata_equipped:
                    competitor_advantages.append({
                        "feature_name": fname,
                        "category": norm_cat,
                        "tata_value": "Not Available",
                        "competitor_value": str(cval) if not isinstance(cval, bool) else "Equipped"
                    })

        # Price comparison analysis
        price_diff = round(comp_variant_price - payload.variant_price, 2)
        price_diff_pct = round((price_diff / comp_variant_price) * 100, 1) if comp_variant_price > 0 else 0.0

        if price_diff > 0.05:
            price_verdict = "TATA_PRICE_ADVANTAGE"
        elif price_diff < -0.05:
            price_verdict = "COMPETITOR_PRICE_ADVANTAGE"
        else:
            price_verdict = "PRICE_PARITY"

        if tata_score > comp_score:
            overall_verdict = "TATA_STRATEGIC_EDGE"
        elif comp_score > tata_score:
            overall_verdict = "COMPETITOR_EDGE"
        else:
            overall_verdict = "COMPETITIVE_PARITY"

        # Category verdicts
        category_verdicts = {}
        all_cats = set(tata_cat_scores.keys()).union(set(comp_cat_scores.keys()))
        for cat in sorted(list(all_cats)):
            t_s = tata_cat_scores.get(cat, 0)
            c_s = comp_cat_scores.get(cat, 0)
            if t_s > c_s:
                cat_v = "TATA_WINS"
            elif c_s > t_s:
                cat_v = "COMPETITOR_WINS"
            else:
                cat_v = "PARITY"
            category_verdicts[cat] = {
                "tata_score": t_s,
                "competitor_score": c_s,
                "verdict": cat_v,
                "delta": round(t_s - c_s, 1)
            }

        return {
            "tata_score": tata_score,
            "tata_feature_score": tata_feature_score,
            "tata_price_score": tata_price_score,
            "tata_category_scores": tata_cat_scores,
            "tata_feature_count": tata_feature_count,
            "competitor_score": comp_score,
            "competitor_feature_score": comp_feature_score,
            "competitor_price_score": comp_price_score_val,
            "competitor_category_scores": comp_cat_scores,
            "competitor_feature_count": comp_feature_count,
            "competitor_variant_price": comp_variant_price,
            "price_diff": price_diff,
            "price_diff_pct": price_diff_pct,
            "price_verdict": price_verdict,
            "overall_verdict": overall_verdict,
            "tata_advantages": sorted(tata_advantages, key=lambda x: (x["category"], x["feature_name"])),
            "competitor_advantages": sorted(competitor_advantages, key=lambda x: (x["category"], x["feature_name"])),
            "shared_features_count": shared_count,
            "category_verdicts": category_verdicts,
            "feature_weight": FEATURE_WEIGHT,
            "price_weight": PRICE_WEIGHT,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def save_simulation(payload: SaveSimulationPayload) -> Dict[str, Any]:
    """Save a finalized simulation to the digital_lab_simulations database table."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS digital_lab_simulations (
                sim_id INTEGER PRIMARY KEY AUTOINCREMENT,
                tata_model_id INT,
                competitor_variant_id INT,
                variant_name VARCHAR(255),
                variant_price DECIMAL(10,2),
                tata_score INT,
                competitor_score INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cursor.execute("""
            INSERT INTO digital_lab_simulations
            (tata_model_id, competitor_variant_id, variant_name, variant_price, tata_score, competitor_score)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            payload.tata_model_id,
            payload.competitor_variant_id,
            payload.variant_name,
            payload.variant_price,
            payload.tata_score,
            payload.competitor_score,
        ))
        sim_id = cursor.lastrowid
        conn.commit()
        cursor.close()
        conn.close()
        return {"success": True, "sim_id": sim_id}
    except Exception as e:
        print(f"Error in /save: {e}")
        raise HTTPException(status_code=500, detail=str(e))

