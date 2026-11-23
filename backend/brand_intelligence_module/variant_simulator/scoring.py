# backend/brand_intelligence_module/variant_simulator/scoring.py
"""
VARIANT SIMULATOR SCORING & WEIGHTING LOGIC
Feature weight calculation, deduplication rank checks, category scoring,
and relative price competitiveness scoring.
"""

from __future__ import annotations
from typing import Optional

try:
    from ..market_positioning import (
        CarComparatorBackend,
        ScoringEngine,
        CATEGORY_WEIGHTS,
        CATEGORY_DISPLAY,
        CATEGORY_ORDER,
        FEATURE_IMPORTANCE,
        DEDUP_GROUPS,
        _DEDUP_RANK,
    )
except (ImportError, ValueError):
    try:
        from market_positioning import (
            CarComparatorBackend,
            ScoringEngine,
            CATEGORY_WEIGHTS,
            CATEGORY_DISPLAY,
            CATEGORY_ORDER,
            FEATURE_IMPORTANCE,
            DEDUP_GROUPS,
            _DEDUP_RANK,
        )
    except (ImportError, ValueError):
        from MarketPositioning import (
            CarComparatorBackend,
            ScoringEngine,
            CATEGORY_WEIGHTS,
            CATEGORY_DISPLAY,
            CATEGORY_ORDER,
            FEATURE_IMPORTANCE,
            DEDUP_GROUPS,
            _DEDUP_RANK,
        )

# Weightage constants
FEATURE_WEIGHT = 0.40   # 40% of final score comes from features
PRICE_WEIGHT   = 0.60   # 60% of final score comes from price


def _ensure_scarcity():
    """Lazily ensure ScoringEngine._scarcity is built if not already initialized."""
    if not ScoringEngine._scarcity:
        try:
            CarComparatorBackend("ICE")
        except Exception:
            pass


def _feat_weight(cat: str, feat: str) -> float:
    """Calculates blended importance and scarcity weight for a feature."""
    fk = feat.lower().strip()
    imp = FEATURE_IMPORTANCE.get(fk)
    scar = ScoringEngine._scarcity.get((cat, feat), 1.0)
    if imp is None:
        return scar
    return round(0.6 * imp + 0.4 * scar, 3)


def _dedup_ok(feat: str, variant_avail: dict) -> bool:
    """Ensures hierarchical features (e.g. 2 airbags vs 6 airbags) don't double count."""
    fk = feat.lower().strip()
    if fk not in _DEDUP_RANK:
        return True
    my_rank, group = _DEDUP_RANK[fk]
    lower_avail = {k.lower().strip(): v for k, v in variant_avail.items()}
    for better in group[:my_rank]:
        if lower_avail.get(better.lower().strip(), False):
            return False
    return True


def compute_score(features_by_category: dict) -> tuple[int, dict[str, int]]:
    """Calculates category scores and overall weighted feature score for a variant."""
    cat_scores: dict[str, int] = {}
    for norm_cat, cat_weight in CATEGORY_WEIGHTS.items():
        display = CATEGORY_DISPLAY.get(norm_cat, norm_cat)
        feats = features_by_category.get(norm_cat, {})
        if not feats:
            cat_scores[display] = 0
            continue
        total_w = 0.0
        earned_w = 0.0
        for feat, is_avail in feats.items():
            w = _feat_weight(norm_cat, feat)
            if not _dedup_ok(feat, feats):
                w = 0.0
            total_w += w
            if is_avail:
                earned_w += w
        cat_scores[display] = (round(earned_w / total_w * 100) if total_w > 0 else 0)
    overall = round(sum(
        cat_scores.get(CATEGORY_DISPLAY[c], 0) * w
        for c, w in CATEGORY_WEIGHTS.items()
    ))
    return overall, cat_scores


def compute_price_score(variant_price: float, min_price: float, max_price: float) -> int:
    """
    Score how competitively priced a variant is within its model's price range.
    Cheaper = higher score. Range: 0–100.
    If the model has only one variant (min == max), return 100 (best price in range).
    """
    if min_price is None or max_price is None or variant_price is None:
        return 0
    price_range = float(max_price) - float(min_price)
    if price_range <= 0:
        return 100
    ratio = (float(variant_price) - float(min_price)) / price_range
    ratio = max(0.0, min(1.0, ratio))
    return round((1 - ratio) * 100)


def _normalise_feature_value(val) -> object:
    """Normalizes scraped truthy/falsy/spec string values."""
    if val is None:
        return False
    val_str = str(val).strip()
    val_lower = val_str.lower()
    temp = val_lower.replace("?", "yes").replace("?", "yes").replace("?", "no").replace("x", "no")
    if temp in ["no", "not available", "n", "0"]:
        return False
    elif temp in ["yes", "available", "y", "1", "standard", "s"]:
        return True
    else:
        return val_str

