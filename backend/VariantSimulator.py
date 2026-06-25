import mysql.connector
from typing import List, Dict, Any, Optional
from MarketPositioning import CarComparatorBackend, FEATURE_IMPORTANCE, ScoringEngine

# Same mappings as CompetitiveGap
ICE_MAPPING = {
    "Punch": ["Exter", "Fronx", "Kiger", "Magnite", "Urban Cruiser Taisor"],
    "Nexon": ["Brezza", "Venue", "Sonet", "3XO"],
    "Sierra": ["Duster", "Seltos", "Creta", "Kushaq", "Taigun", "Grand Vitara", "Urban Cruiser Hyryder", "Victoris"],
    "Altroz": ["Baleno", "i20", "i20 N Line", "Glanza"],
    "Harrier": ["XUV700", "Scorpio-N", "Compass", "Tucson"],
    "Safari": ["Alcazar", "Hector Plus", "XUV 7XO", "Scorpio-N"],
    "Tiago": ["Wagon R", "Grand i10 Nios", "Celerio", "Swift"],
    "Tigor": ["Dzire", "Aura", "Amaze"]
}

EV_MAPPING = {
    "Punch.ev": ["ë-C3", "e-C3", "C3"],
    "Nexon.ev": ["XUV400", "ZS EV", "XUV 3XO"],
    "Curvv.ev": ["BE 6", "Kona Electric", "Windsor EV", "e Vitara", "Creta Electric"],
    "Tiago.ev": ["Comet EV"],
    "Harrier.ev": ["XEV 9e", "VF7", "Atto 3"],
    "Tigor.ev": []
}


def get_simulator_init(vehicle_type: str, tata_model: str, tata_variant: str):
    """
    Single API: When user selects TATA model + variant, return:
    1. All features of the chosen TATA variant (with values) - pre-checked
    2. Mapped competitor models (from mapping) with their base variants + prices
    3. Full feature sandbox grouped by category with actual values
    """
    comparator = CarComparatorBackend(vehicle_type)
    mapping = ICE_MAPPING if vehicle_type == "ICE" else EV_MAPPING

    # Find the TATA model key in the mapping
    tata_mapping_key = None
    for key in mapping:
        if key.lower() in tata_model.lower() or tata_model.lower() in key.lower():
            tata_mapping_key = key
            break

    # Get mapped rival model names
    rival_model_names = mapping.get(tata_mapping_key, []) if tata_mapping_key else []

    # ---------- TATA BASE FEATURES ----------
    tata_matrix = comparator.get_feature_matrix("TATA", tata_model)
    tata_cats = tata_matrix.get("categories", {})
    tata_prices = comparator.get_variant_prices("TATA", tata_model)
    
    if not tata_variant:
        # Find base variant (cheapest)
        valid_prices = {v: p for v, p in tata_prices.items() if p is not None}
        if valid_prices:
            tata_variant = min(valid_prices, key=valid_prices.get)
        else:
            tata_variants = comparator.list_variants("TATA", tata_model)
            tata_variant = tata_variants[0] if tata_variants else ""

    tata_base_price = tata_prices.get(tata_variant)

    # Build TATA feature list with actual values
    tata_features = []
    for cat, feats in tata_cats.items():
        if cat.lower() == "tag": continue
        for feat_name, var_avail in feats.items():
            val = var_avail.get(tata_variant, False)
            tata_features.append({
                "feature": feat_name,
                "category": cat,
                "value": val if val is not False else None,
                "has_feature": val is not False and val is not None
            })

    # ---------- COMPETITORS ----------
    all_oems = comparator.list_oems()
    oem_models = {oem: comparator.list_models(oem) for oem in all_oems}

    def find_oem_and_model(target_model_str):
        target_lower = target_model_str.lower().strip()
        for oem, models in oem_models.items():
            for m in models:
                m_lower = m.lower().strip()
                if target_lower == m_lower or target_lower in m_lower or m_lower in target_lower:
                    return oem, m
        return None, None

    competitors = []
    seen_competitor_models = set()
    
    for rival_str in rival_model_names:
        r_oem, r_model = find_oem_and_model(rival_str)
        if not r_oem or not r_model:
            continue
            
        if r_model.lower() in seen_competitor_models:
            continue
        seen_competitor_models.add(r_model.lower())

        r_variants = comparator.list_variants(r_oem, r_model)
        r_prices = comparator.get_variant_prices(r_oem, r_model)

        # Find base variant (cheapest)
        valid_prices = {v: p for v, p in r_prices.items() if p is not None}
        if valid_prices:
            base_v = min(valid_prices, key=valid_prices.get)
            base_price = valid_prices[base_v]
        else:
            base_v = r_variants[0] if r_variants else None
            base_price = None

        # Get rival features for base variant
        r_matrix = comparator.get_feature_matrix(r_oem, r_model)
        r_cats = r_matrix.get("categories", {})
        rival_feats = []
        for cat, feats in r_cats.items():
            if cat.lower() == "tag": continue
            for feat_name, var_avail in feats.items():
                val = var_avail.get(base_v, False)
                rival_feats.append({
                    "feature": feat_name,
                    "category": cat,
                    "value": val if val is not False else None,
                    "has_feature": val is not False and val is not None
                })

        competitors.append({
            "oem": r_oem,
            "model": r_model,
            "variants": r_variants,
            "base_variant": base_v,
            "base_price": base_price,
            "prices": r_prices,
            "features": rival_feats
        })

    # ---------- FULL FEATURE SANDBOX ----------
    # Collect all unique features across TATA + all competitors for this segment
    all_features_set = {}
    for cat, feats in tata_cats.items():
        if cat.lower() == "tag": continue
        for feat_name in feats:
            key = feat_name.lower().strip()
            if key not in all_features_set:
                all_features_set[key] = {"feature": feat_name, "category": cat}

    for comp in competitors:
        for f in comp["features"]:
            key = f["feature"].lower().strip()
            if key not in all_features_set:
                all_features_set[key] = {"feature": f["feature"], "category": f["category"]}

    # Get possible values for features that have non-boolean values
    feature_values = {}
    for cat, feats in tata_cats.items():
        for feat_name, var_avail in feats.items():
            vals = set()
            for v, val in var_avail.items():
                if val is not False and val is not True and val is not None:
                    vals.add(str(val))
            if vals:
                feature_values[feat_name] = sorted(vals)

    # Also check competitor feature values
    for comp in competitors:
        r_oem = comp["oem"]
        r_model = comp["model"]
        r_matrix = comparator.get_feature_matrix(r_oem, r_model)
        r_cats = r_matrix.get("categories", {})
        for cat, feats in r_cats.items():
            for feat_name, var_avail in feats.items():
                if feat_name not in feature_values:
                    feature_values[feat_name] = []
                existing = set(feature_values.get(feat_name, []))
                for v, val in var_avail.items():
                    if val is not False and val is not True and val is not None:
                        existing.add(str(val))
                if existing:
                    feature_values[feat_name] = sorted(existing)

    sandbox = []
    for key, data in sorted(all_features_set.items(), key=lambda x: x[1]["feature"]):
        feat_name = data["feature"]
        sandbox.append({
            "feature": feat_name,
            "category": data["category"],
            "weight": FEATURE_IMPORTANCE.get(feat_name.lower().strip(), 1.0),
            "possible_values": feature_values.get(feat_name, [])
        })

    return {
        "tata_model": tata_model,
        "tata_variant": tata_variant,
        "tata_base_price": tata_base_price,
        "tata_features": tata_features,
        "competitors": competitors,
        "sandbox": sandbox
    }


def run_simulation(
    vehicle_type: str,
    tata_model: str,
    tata_variant: str,
    rival_oem: str,
    rival_model: str,
    rival_variant: str,
    added_features: List[str],
    removed_features: List[str],
    feature_value_overrides: Dict[str, str],
    target_price: Optional[float]
) -> Dict[str, Any]:
    """
    Runs the full simulation with the ML scoring engine.
    added_features: features user checked that weren't in base
    removed_features: features user unchecked that were in base
    feature_value_overrides: e.g. {"Airbags": "6"} - user changed value
    """
    comparator = CarComparatorBackend(vehicle_type)

    # TATA base
    tata_matrix = comparator.get_feature_matrix("TATA", tata_model)
    tata_cats = tata_matrix.get("categories", {})
    tata_prices = comparator.get_variant_prices("TATA", tata_model)
    
    if not tata_variant:
        valid_prices = {v: p for v, p in tata_prices.items() if p is not None}
        if valid_prices:
            tata_variant = min(valid_prices, key=valid_prices.get)
        else:
            tata_variants = comparator.list_variants("TATA", tata_model)
            tata_variant = tata_variants[0] if tata_variants else ""
            
    tata_base_price = tata_prices.get(tata_variant)

    # Rival
    rival_matrix = comparator.get_feature_matrix(rival_oem, rival_model)
    rival_cats = rival_matrix.get("categories", {})
    rival_prices = comparator.get_variant_prices(rival_oem, rival_model)
    rival_price = rival_prices.get(rival_variant)

    # Calculate scores using FEATURE_IMPORTANCE weights
    def calc_weighted_score(categories, variant, added=None, removed=None):
        added = added or []
        removed = removed or []
        score = 0.0
        feature_count = 0
        features_present = []
        features_absent = []

        added_lower = {f.lower().strip() for f in added}
        removed_lower = {f.lower().strip() for f in removed}

        for cat, feats in categories.items():
            for feat_name, var_avail in feats.items():
                feat_lower = feat_name.lower().strip()
                val = var_avail.get(variant, False)
                has_it = val is not False and val is not None

                # Apply user modifications
                if feat_lower in removed_lower:
                    has_it = False
                if feat_lower in added_lower:
                    has_it = True

                weight = FEATURE_IMPORTANCE.get(feat_lower, 1.0)

                if has_it:
                    score += weight
                    feature_count += 1
                    features_present.append({"feature": feat_name, "category": cat, "weight": weight})
                else:
                    features_absent.append({"feature": feat_name, "category": cat, "weight": weight})

        return score, feature_count, features_present, features_absent

    sim_score, sim_count, sim_present, sim_absent = calc_weighted_score(
        tata_cats, tata_variant, added=added_features, removed=removed_features
    )
    rival_score, rival_count, rival_present, rival_absent = calc_weighted_score(
        rival_cats, rival_variant
    )

    # Category breakdown
    cat_scores_sim = {}
    for f in sim_present:
        cat = f["category"]
        cat_scores_sim[cat] = cat_scores_sim.get(cat, 0) + f["weight"]

    cat_scores_rival = {}
    for f in rival_present:
        cat = f["category"]
        cat_scores_rival[cat] = cat_scores_rival.get(cat, 0) + f["weight"]

    all_cats = sorted(set(list(cat_scores_sim.keys()) + list(cat_scores_rival.keys())))
    category_breakdown = []
    for cat in all_cats:
        s = cat_scores_sim.get(cat, 0)
        r = cat_scores_rival.get(cat, 0)
        category_breakdown.append({
            "category": cat,
            "sim_score": round(s, 1),
            "rival_score": round(r, 1),
            "winner": "prototype" if s > r else ("rival" if r > s else "tie")
        })

    # Verdict
    gap = sim_score - rival_score
    if gap > 10:
        verdict = f"🏆 DOMINANT LEADER — Wins by {gap:.1f} pts"
        status = 'win'
    elif gap > 3:
        verdict = f"✅ STRONG WIN — Leads by {gap:.1f} pts"
        status = 'win'
    elif gap > 0:
        verdict = f"📊 NARROW WIN — Leads by {gap:.1f} pts"
        status = 'win'
    elif gap > -3:
        verdict = f"⚠️ NARROW LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    elif gap > -10:
        verdict = f"🔴 SIGNIFICANT LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    elif gap < -10:
        verdict = f"🚨 CRITICAL LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    else:
        verdict = "⚖️ DEAD HEAT — Exact Tie"
        status = 'tie'

    # Price-to-value
    effective_price = target_price if target_price else tata_base_price
    sim_ppf = round(effective_price / sim_count, 2) if effective_price and sim_count > 0 else None
    rival_ppf = round(rival_price / rival_count, 2) if rival_price and rival_count > 0 else None

    return {
        "simulated_score": round(sim_score, 1),
        "rival_score": round(rival_score, 1),
        "sim_feature_count": sim_count,
        "rival_feature_count": rival_count,
        "base_price": float(tata_base_price) if tata_base_price else None,
        "rival_price": float(rival_price) if rival_price else None,
        "effective_price": float(effective_price) if effective_price else None,
        "sim_price_per_feature": sim_ppf,
        "rival_price_per_feature": rival_ppf,
        "verdict": verdict,
        "status": status,
        "category_breakdown": category_breakdown,
        "sim_features_present": len(sim_present),
        "sim_features_absent": len(sim_absent),
        "rival_features_present": len(rival_present),
        "rival_features_absent": len(rival_absent)
    }


def run_simulation_v2(
    vehicle_type: str,
    tata_model: str,
    tata_variant: str,
    rival_oem: str,
    rival_model: str,
    rival_variant: str,
    added_features: List[str],
    removed_features: List[str],
    feature_value_overrides: Dict[str, str],
    target_price: Optional[float],
    variant_name: str = "My Variant"
) -> Dict[str, Any]:
    """
    Enhanced simulation with:
    - 4-part scoring (Feature max 40, Price max 30, SegmentFit max 20, Uniqueness max 10 = 100)
    - Multi-competitor comparison against ALL mapped rivals
    - 12-month market projection
    - Smart recommendations engine
    """
    comparator = CarComparatorBackend(vehicle_type)
    mapping = ICE_MAPPING if vehicle_type == "ICE" else EV_MAPPING

    # ───── TATA BASE ─────
    tata_matrix = comparator.get_feature_matrix("TATA", tata_model)
    tata_cats = tata_matrix.get("categories", {})
    tata_prices = comparator.get_variant_prices("TATA", tata_model)

    if not tata_variant:
        valid_prices = {v: p for v, p in tata_prices.items() if p is not None}
        if valid_prices:
            tata_variant = min(valid_prices, key=valid_prices.get)
        else:
            tata_variants = comparator.list_variants("TATA", tata_model)
            tata_variant = tata_variants[0] if tata_variants else ""

    tata_base_price = tata_prices.get(tata_variant)
    effective_price = target_price if target_price else (float(tata_base_price) if tata_base_price else None)

    # ───── COLLECT FEATURES FOR PROTOTYPE ─────
    added_lower = {f.lower().strip() for f in added_features}
    removed_lower = {f.lower().strip() for f in removed_features}

    sim_features_present = []
    sim_features_absent = []
    all_feature_weights = []  # Track all features in the segment for max calculation

    for cat, feats in tata_cats.items():
        if cat.lower() == "tag":
            continue
        for feat_name, var_avail in feats.items():
            feat_lower = feat_name.lower().strip()
            val = var_avail.get(tata_variant, False)
            has_it = val is not False and val is not None

            if feat_lower in removed_lower:
                has_it = False
            if feat_lower in added_lower:
                has_it = True

            weight = FEATURE_IMPORTANCE.get(feat_lower, 1.0)
            all_feature_weights.append(weight)

            if has_it:
                sim_features_present.append({"feature": feat_name, "category": cat, "weight": weight})
            else:
                sim_features_absent.append({"feature": feat_name, "category": cat, "weight": weight})

    sim_raw_score = sum(f["weight"] for f in sim_features_present)
    sim_count = len(sim_features_present)

    # ───── FIND ALL MAPPED COMPETITORS ─────
    tata_mapping_key = None
    for key in mapping:
        if key.lower() in tata_model.lower() or tata_model.lower() in key.lower():
            tata_mapping_key = key
            break
    rival_model_names = mapping.get(tata_mapping_key, []) if tata_mapping_key else []

    all_oems = comparator.list_oems()
    oem_models = {oem: comparator.list_models(oem) for oem in all_oems}

    def find_oem_and_model(target_model_str):
        target_lower = target_model_str.lower().strip()
        for oem, models in oem_models.items():
            for m in models:
                m_lower = m.lower().strip()
                if target_lower == m_lower or target_lower in m_lower or m_lower in target_lower:
                    return oem, m
        return None, None

    competitor_data = []
    seen = set()

    for rival_str in rival_model_names:
        r_oem, r_model = find_oem_and_model(rival_str)
        if not r_oem or not r_model:
            continue
        if r_model.lower() in seen:
            continue
        seen.add(r_model.lower())

        r_variants = comparator.list_variants(r_oem, r_model)
        r_prices = comparator.get_variant_prices(r_oem, r_model)
        r_matrix = comparator.get_feature_matrix(r_oem, r_model)
        r_cats = r_matrix.get("categories", {})

        # Find cheapest variant, but if it's the selected primary rival, use its chosen variant
        valid_rp = {v: p for v, p in r_prices.items() if p is not None}
        if r_oem.lower() == rival_oem.lower() and r_model.lower() == rival_model.lower() and rival_variant in r_variants:
            base_v = rival_variant
            base_price = valid_rp.get(base_v, None)
        elif valid_rp:
            base_v = min(valid_rp, key=valid_rp.get)
            base_price = valid_rp[base_v]
        else:
            base_v = r_variants[0] if r_variants else None
            base_price = None

        # Calculate rival weighted score
        r_score = 0.0
        r_feat_count = 0
        r_feature_names = set()
        for cat, feats in r_cats.items():
            if cat.lower() == "tag":
                continue
            for feat_name, var_avail in feats.items():
                feat_lower = feat_name.lower().strip()
                val = var_avail.get(base_v, False)
                has_it = val is not False and val is not None
                w = FEATURE_IMPORTANCE.get(feat_lower, 1.0)
                # Also collect weights for max calculation
                if w not in [fw for fw in all_feature_weights]:
                    all_feature_weights.append(w)
                if has_it:
                    r_score += w
                    r_feat_count += 1
                    r_feature_names.add(feat_lower)

        competitor_data.append({
            "oem": r_oem,
            "model": r_model,
            "variant": base_v,
            "price": float(base_price) if base_price else None,
            "raw_score": round(r_score, 1),
            "feature_count": r_feat_count,
            "feature_names": r_feature_names,
        })

    # ───── STEP A: FEATURE SCORE (max 40) ─────
    # max_feature_points = sum of top N feature weights (approximate segment ceiling)
    sorted_weights = sorted(all_feature_weights, reverse=True)
    # Use the sum of top 60% weights as max, capped reasonably
    top_count = max(1, int(len(sorted_weights) * 0.6))
    max_feature_points = sum(sorted_weights[:top_count])
    if max_feature_points == 0:
        max_feature_points = 1

    feature_score = min(40, round((sim_raw_score / max_feature_points) * 40))

    # ───── STEP B: PRICE SCORE (max 30) ─────
    avg_competitor_price = None
    comp_prices = [c["price"] for c in competitor_data if c["price"] is not None]
    if comp_prices:
        avg_competitor_price = sum(comp_prices) / len(comp_prices)

    if effective_price and avg_competitor_price:
        price_delta = avg_competitor_price - effective_price  # positive = yours is cheaper = good
        if price_delta >= 0.5:
            price_score = 30
        elif price_delta >= 0.0:
            price_score = 25
        elif price_delta >= -0.3:
            price_score = 20
        elif price_delta >= -0.7:
            price_score = 15
        else:
            price_score = 8
    else:
        price_score = 15  # neutral default

    # ───── STEP C: SEGMENT FIT SCORE (max 20) ─────
    # Identify must-have features: features present in >70% of competitors
    # Identify nice-to-have: features present in 40-70% of competitors
    sim_feature_names = {f["feature"].lower().strip() for f in sim_features_present}
    all_segment_features = set()
    for cat, feats in tata_cats.items():
        if cat.lower() == "tag":
            continue
        for feat_name in feats:
            all_segment_features.add(feat_name.lower().strip())

    must_have_features = set()
    nice_to_have_features = set()
    total_comps = len(competitor_data) if competitor_data else 1

    for feat_lower in all_segment_features:
        comp_with_feat = sum(1 for c in competitor_data if feat_lower in c.get("feature_names", set()))
        prevalence = comp_with_feat / total_comps if total_comps > 0 else 0
        if prevalence >= 0.7:
            must_have_features.add(feat_lower)
        elif prevalence >= 0.4:
            nice_to_have_features.add(feat_lower)

    must_have_selected = len(sim_feature_names & must_have_features)
    nice_have_selected = len(sim_feature_names & nice_to_have_features)

    must_score = (must_have_selected / len(must_have_features)) * 14 if must_have_features else 7
    nice_score = (nice_have_selected / len(nice_to_have_features)) * 6 if nice_to_have_features else 3
    segment_fit_score = round(min(20, must_score + nice_score))

    # ───── STEP D: UNIQUENESS SCORE (max 10) ─────
    unique_feature_count = 0
    for feat in sim_features_present:
        feat_lower = feat["feature"].lower().strip()
        comp_with = sum(1 for c in competitor_data if feat_lower in c.get("feature_names", set()))
        prevalence = comp_with / total_comps if total_comps > 0 else 0
        if prevalence < 0.3:
            unique_feature_count += 1

    uniqueness_score = min(10, unique_feature_count * 2)

    # ───── TOTAL SCORE ─────
    total_score = feature_score + price_score + segment_fit_score + uniqueness_score

    score_breakdown = {
        "featureScore": feature_score,
        "priceScore": price_score,
        "segmentFitScore": segment_fit_score,
        "uniquenessScore": uniqueness_score
    }

    # ───── COMPETITOR RESULTS ─────
    competitor_results = []
    for c in competitor_data:
        # Normalize competitor raw score to same 100 scale
        c_feature_score = min(40, round((c["raw_score"] / max_feature_points) * 40))
        c_price_score = 20  # neutral assumption for competitors
        c_segment_fit = 15
        c_unique = 5
        c_total = c_feature_score + c_price_score + c_segment_fit + c_unique
        delta = total_score - c_total

        competitor_results.append({
            "name": f"{c['model']} ({c['variant']})" if c['variant'] else c['model'],
            "brand": c["oem"],
            "price": c["price"],
            "score": c_total,
            "delta": delta,
            "youWin": delta > 0
        })

    # ───── PRIMARY RIVAL (selected by user) ─────
    # Also run the old-style category breakdown for the selected rival
    rival_matrix = comparator.get_feature_matrix(rival_oem, rival_model)
    rival_cats = rival_matrix.get("categories", {})
    rival_prices_map = comparator.get_variant_prices(rival_oem, rival_model)
    rival_price = rival_prices_map.get(rival_variant)

    def calc_weighted_score(categories, variant, added=None, removed=None):
        added = added or []
        removed = removed or []
        score = 0.0
        feature_count = 0
        features_present = []
        features_absent = []
        a_lower = {f.lower().strip() for f in added}
        r_lower = {f.lower().strip() for f in removed}
        for cat, feats in categories.items():
            if cat.lower() == "tag":
                continue
            for feat_name, var_avail in feats.items():
                feat_lower = feat_name.lower().strip()
                val = var_avail.get(variant, False)
                has_it = val is not False and val is not None
                if feat_lower in r_lower:
                    has_it = False
                if feat_lower in a_lower:
                    has_it = True
                weight = FEATURE_IMPORTANCE.get(feat_lower, 1.0)
                if has_it:
                    score += weight
                    feature_count += 1
                    features_present.append({"feature": feat_name, "category": cat, "weight": weight})
                else:
                    features_absent.append({"feature": feat_name, "category": cat, "weight": weight})
        return score, feature_count, features_present, features_absent

    r_score_raw, r_count, r_present, r_absent = calc_weighted_score(rival_cats, rival_variant)

    cat_scores_sim = {}
    for f in sim_features_present:
        cat = f["category"]
        cat_scores_sim[cat] = cat_scores_sim.get(cat, 0) + f["weight"]
    cat_scores_rival = {}
    for f in r_present:
        cat = f["category"]
        cat_scores_rival[cat] = cat_scores_rival.get(cat, 0) + f["weight"]

    all_cb_cats = sorted(set(list(cat_scores_sim.keys()) + list(cat_scores_rival.keys())))
    category_breakdown = []
    for cat in all_cb_cats:
        s = cat_scores_sim.get(cat, 0)
        r = cat_scores_rival.get(cat, 0)
        category_breakdown.append({
            "category": cat,
            "sim_score": round(s, 1),
            "rival_score": round(r, 1),
            "winner": "prototype" if s > r else ("rival" if r > s else "tie")
        })

    # ───── VERDICT ─────
    gap = sim_raw_score - r_score_raw
    if gap > 10:
        verdict = f"DOMINANT LEADER — Wins by {gap:.1f} pts"
        status = 'win'
    elif gap > 3:
        verdict = f"STRONG WIN — Leads by {gap:.1f} pts"
        status = 'win'
    elif gap > 0:
        verdict = f"NARROW WIN — Leads by {gap:.1f} pts"
        status = 'win'
    elif gap > -3:
        verdict = f"NARROW LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    elif gap > -10:
        verdict = f"SIGNIFICANT LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    elif gap < -10:
        verdict = f"CRITICAL LOSS — Trails by {abs(gap):.1f} pts"
        status = 'loss'
    else:
        verdict = "DEAD HEAT — Exact Tie"
        status = 'tie'

    # ───── MARKET PROJECTION ─────
    top_competitor = max(competitor_results, key=lambda c: c["score"]) if competitor_results else None

    if top_competitor:
        score_delta = total_score - top_competitor["score"]
        base_share_gain = round(score_delta * 0.4, 1)
        
        # Dynamic market sizing based on number of segment competitors
        total_segment_sales = len(competitor_data) * 11500 if competitor_data else 45000
        projected_monthly = max(0, round((base_share_gain / 100) * total_segment_sales))

        ramp_factors = [0.43, 0.57, 0.74, 0.86, 0.93, 0.98, 1.0, 1.01, 1.02, 1.02, 1.0, 0.98]
        monthly_projection = [round(projected_monthly * f) for f in ramp_factors]

        # Top competitor gradually loses slight share (dynamic based on their score)
        top_comp_monthly = max(1500, round((top_competitor["score"] / 100) * (total_segment_sales / len(competitor_data))))
        competitor_projection = [round(top_comp_monthly * (1 - (i * 0.003))) for i in range(12)]

        if score_delta > 10:
            competitive_advantage = "Strong"
        elif score_delta > 0:
            competitive_advantage = "Moderate"
        elif score_delta == 0:
            competitive_advantage = "Neutral"
        else:
            competitive_advantage = "Weak"
    else:
        base_share_gain = 0
        projected_monthly = 0
        monthly_projection = [0] * 12
        competitor_projection = [0] * 12
        competitive_advantage = "Neutral"

    market_projection = {
        "shareGain": base_share_gain,
        "projectedMonthlySales": projected_monthly,
        "competitiveAdvantage": competitive_advantage,
        "monthlyProjection": monthly_projection,
        "topCompetitorName": top_competitor["name"] if top_competitor else "N/A",
        "topCompetitorMonthlyProjection": competitor_projection
    }

    # ───── RECOMMENDATIONS ─────
    recommendations = []

    # Rule 1: Your variant outperforms top competitor
    if top_competitor and total_score > top_competitor["score"]:
        delta_pts = total_score - top_competitor["score"]
        price_diff = abs(effective_price - top_competitor["price"]) if effective_price and top_competitor["price"] else 0
        direction = "lower" if (effective_price or 0) < (top_competitor["price"] or 0) else "higher"
        recommendations.append({
            "type": "success",
            "message": f"Your variant outperforms {top_competitor['name']} by {delta_pts} points while being priced Rs.{price_diff:.2f}L {direction} than theirs."
        })

    # Rule 2: Best unselected feature that could boost score
    best_unselected = None
    best_boost = 0
    for f in sim_features_absent:
        boost = round((f["weight"] / max_feature_points) * 40)
        if boost > best_boost:
            best_boost = boost
            best_unselected = f
    if best_unselected and best_boost >= 2:
        recommendations.append({
            "type": "warning",
            "message": f"Adding '{best_unselected['feature']}' would raise your score by approximately {best_boost} points."
        })

    # Rule 3: A competitor beats your score
    if top_competitor and top_competitor["score"] > total_score:
        recommendations.append({
            "type": "info",
            "message": f"{top_competitor['name']} leads with {top_competitor['score']} pts. Consider adding more features to close the gap."
        })

    # Rule 4: Price is competitive
    if price_score >= 25:
        recommendations.append({
            "type": "success",
            "message": "Your variant is priced very competitively for this segment, giving buyers a strong value proposition."
        })

    # Rule 5: Low feature score
    if feature_score < 20:
        missing_must = [f.lower().strip() for f in must_have_features if f not in sim_feature_names]
        if missing_must:
            recommendations.append({
                "type": "warning",
                "message": f"Your variant is light on critical segment features. Buyers strongly expect features like {missing_must[0]}."
            })

    # If no recommendations triggered, add a neutral one
    if not recommendations:
        recommendations.append({
            "type": "info",
            "message": "Your variant configuration looks balanced. Run different scenarios to optimize further."
        })

    # ───── PRICE-TO-VALUE ─────
    sim_ppf = round(effective_price / sim_count, 2) if effective_price and sim_count > 0 else None
    rival_ppf = round(float(rival_price) / r_count, 2) if rival_price and r_count > 0 else None

    return {
        # Legacy fields (backward compatible)
        "simulated_score": round(sim_raw_score, 1),
        "rival_score": round(r_score_raw, 1),
        "sim_feature_count": sim_count,
        "rival_feature_count": r_count,
        "base_price": float(tata_base_price) if tata_base_price else None,
        "rival_price": float(rival_price) if rival_price else None,
        "effective_price": float(effective_price) if effective_price else None,
        "sim_price_per_feature": sim_ppf,
        "rival_price_per_feature": rival_ppf,
        "verdict": verdict,
        "status": status,
        "category_breakdown": category_breakdown,
        "sim_features_present": len(sim_features_present),
        "sim_features_absent": len(sim_features_absent),
        "rival_features_present": len(r_present),
        "rival_features_absent": len(r_absent),
        # ───── NEW ENHANCED FIELDS ─────
        "variant_name": variant_name,
        "total_score": total_score,
        "score_breakdown": score_breakdown,
        "competitor_results": competitor_results,
        "market_projection": market_projection,
        "recommendations": recommendations
    }
