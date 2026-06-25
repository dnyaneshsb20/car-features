"""
business_logic.py — Calculations for the 5 required dashboard components.

Each function mirrors the JS rendering logic in Analysis.py exactly.
No business rules have been altered.

Components covered:
  1. Tata Max Offer (3M)         → tata_max_offer_kpi()
  2. Comp. Max Offer (3M)        → comp_max_offer_kpi()
  3. Competitors Tracked         → competitors_tracked_kpi()
  4. Max Offer — 3-Month Trend   → max_offer_trend()
  5. Offer Volume Comparison     → offer_volume_comparison()
"""

from __future__ import annotations

import pandas as pd

from .data import OEM_PALETTE, DEFAULT_COLOR, TATA_COMPETITORS


# ─────────────────────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────────────────────

def _oem_color(oem: str) -> str:
    return OEM_PALETTE.get(oem, DEFAULT_COLOR)


def _get_label(row, tata_tag: str) -> str:
    """Mirrors JS: getLabel(d) → tata_tag or 'OEM Model'."""
    if "tata" in str(row["OEM"]).lower():
        return tata_tag
    return f"{row['OEM']} {row['Model']}"


def _ordered_models(
    tata_rows: pd.DataFrame,
    comp_rows: pd.DataFrame,
    tata_tag:  str,
) -> list[str]:
    """
    Build the ordered model list: Tata first, then competitors.
    Mirrors JS: [tataTag, ...modelsInData.filter(m => m !== tataTag)]
    """
    all_rows = pd.concat([tata_rows, comp_rows], ignore_index=True)
    models_in_data = list(
        dict.fromkeys(
            _get_label(row, tata_tag)
            for _, row in all_rows.iterrows()
        )
    )
    return [tata_tag] + [m for m in models_in_data if m != tata_tag]


def _model_color(om: str, tata_tag: str, all_rows: pd.DataFrame) -> str:
    """Mirrors JS: getModelColor(om)."""
    if om == tata_tag:
        return "#e05c1a"
    match = all_rows[all_rows.apply(
        lambda r: _get_label(r, tata_tag) == om, axis=1
    )]
    if not match.empty:
        return _oem_color(match.iloc[0]["OEM"])
    return DEFAULT_COLOR


def _model_records(
    om: str,
    tata_tag:  str,
    tata_rows: pd.DataFrame,
    all_rows:  pd.DataFrame,
) -> pd.DataFrame:
    """Mirrors JS: getModelRecs(om)."""
    if om == tata_tag:
        return tata_rows
    return all_rows[all_rows.apply(
        lambda r: _get_label(r, tata_tag) == om, axis=1
    )]


# ─────────────────────────────────────────────────────────────────────────────
# KPI CALCULATIONS
# ─────────────────────────────────────────────────────────────────────────────

def tata_max_offer_kpi(
    tata_rows: pd.DataFrame,
    recent_3:  list[str],
) -> dict:
    """
    KPI 1 — Tata Max Offer (3M).

    Mirrors JS:
      tata3M  = tataRows.filter(d => RECENT_3.includes(d.month_label) && d.MV > 0)
      tataMax = tata3M.length ? Math.max(...tata3M.map(d => d.MV)) : 0
      set('ck-tata-max',   tataMax ? `₹${tataMax.toFixed(2)}L` : '—')
      set('ck-tata-max-s', tata3M.length ? `${tata3M.length} entries in 3M` : 'No 3M data')
    """
    tata_3m = tata_rows[
        tata_rows["month_label"].isin(recent_3) & (tata_rows["MV"] > 0)
    ]
    tata_max = float(tata_3m["MV"].max()) if not tata_3m.empty else 0.0

    return {
        "value":        round(tata_max, 2) if tata_max else None,
        "display":      f"₹{tata_max:.2f}L" if tata_max else "—",
        "sub_label":    f"{len(tata_3m)} Entries" if not tata_3m.empty else "No data",
        "entry_count":  len(tata_3m),
    }


def comp_max_offer_kpi(
    comp_rows: pd.DataFrame,
    recent_3:  list[str],
) -> dict:
    """
    KPI 2 — Comp. Max Offer (3M).

    Mirrors JS:
      comp3M  = compRows.filter(d => RECENT_3.includes(d.month_label) && d.MV > 0)
      compMax = comp3M.length ? Math.max(...comp3M.map(d => d.MV)) : 0
      set('ck-comp-max',   compMax ? `₹${compMax.toFixed(2)}L` : '—')
      set('ck-comp-max-s', 'Best competitor offer (3M)')
    """
    comp_3m  = comp_rows[
        comp_rows["month_label"].isin(recent_3) & (comp_rows["MV"] > 0)
    ]
    comp_max  = float(comp_3m["MV"].max()) if not comp_3m.empty else 0.0
    max_entry = comp_3m.loc[comp_3m["MV"].idxmax()] if not comp_3m.empty else None

    return {
        "value":        round(comp_max, 2) if comp_max else None,
        "display":      f"₹{comp_max:.2f}L" if comp_max else "—",
        "sub_label":    "Best Competitor Offer",
        "best_model":   f"{max_entry['OEM']} {max_entry['Model']}" if max_entry is not None else None,
        "entry_count":  len(comp_3m),
    }


def competitors_tracked_kpi(
    comp_rows: pd.DataFrame,
) -> dict:
    """
    KPI 3 — Competitors Tracked.

    Mirrors JS:
      compCnt = new Set(compRows.map(d => d.OEM + '|||' + d.Model)).size
      set('ck-comp-count',   compCnt || '—')
      set('ck-comp-count-s', compCnt ? `across ${N} OEM(s)` : 'No competitor data')
    """
    unique_models = comp_rows[["OEM", "Model"]].drop_duplicates()
    comp_cnt      = len(unique_models)
    oem_cnt       = comp_rows["OEM"].nunique()

    return {
        "value":      comp_cnt if comp_cnt else None,
        "display":    str(comp_cnt) if comp_cnt else "—",
        "sub_label":  f"Across {oem_cnt} OEM(s)" if comp_cnt else "No competitor data",
        "oem_count":  oem_cnt,
        "model_list": unique_models.apply(
            lambda r: {"oem": r["OEM"], "model": r["Model"]}, axis=1
        ).tolist(),
    }


# ─────────────────────────────────────────────────────────────────────────────
# CHART DATA CALCULATIONS
# ─────────────────────────────────────────────────────────────────────────────

def max_offer_trend(
    tata_rows: pd.DataFrame,
    comp_rows: pd.DataFrame,
    recent_3:  list[str],
    tata_tag:  str,
) -> dict:
    """
    Chart — Max Offer 3-Month Trend (line chart).

    Mirrors JS renderCompetitor() → cc-trend chart:
      data: RECENT_3.map(m => {
        const rr = recs.filter(d => d.month_label === m && d.MV > 0);
        return rr.length ? Math.max(...rr.map(d => d.MV)) : null;
      })

    Returns Chart.js-compatible datasets ready for frontend rendering.
    """
    all_rows       = pd.concat([tata_rows, comp_rows], ignore_index=True)
    ordered_models = _ordered_models(tata_rows, comp_rows, tata_tag)

    datasets = []
    for om in ordered_models:
        is_tata   = om == tata_tag
        recs      = _model_records(om, tata_tag, tata_rows, all_rows)
        color     = _model_color(om, tata_tag, all_rows)

        data_points = []
        for month_lbl in recent_3:
            month_recs = recs[(recs["month_label"] == month_lbl) & (recs["MV"] > 0)]
            data_points.append(
                round(float(month_recs["MV"].max()), 2) if not month_recs.empty else None
            )

        datasets.append({
            "label":       om,
            "data":        data_points,
            "borderColor": color,
            "backgroundColor": color + "22",
            "borderWidth": 3 if is_tata else 2,
            "pointRadius": 6 if is_tata else 4,
            "borderDash":  [] if is_tata else [4, 3],
            "spanGaps":    True,
            "fill":        False,
            "tension":     0.4,
            "isTata":      is_tata,
        })

    return {
        "labels":   recent_3,
        "datasets": datasets,
        "y_label":  "₹L",
    }


def offer_volume_comparison(
    tata_rows: pd.DataFrame,
    comp_rows: pd.DataFrame,
    recent_3:  list[str],
    tata_tag:  str,
) -> dict:
    """
    Chart — Offer Volume Comparison (grouped bar chart).

    Mirrors JS renderCompetitor() → cc-volume chart:
      datasets: RECENT_3.map((m, i) => ({
        label: m,
        data:  orderedModels.map(om => getModelRecs(om).filter(d => d.month_label === m).length),
        backgroundColor: ['#e05c1a', '#1a56db', '#059669'][i] + 'bb',
      }))
    """
    all_rows       = pd.concat([tata_rows, comp_rows], ignore_index=True)
    ordered_models = _ordered_models(tata_rows, comp_rows, tata_tag)

    bar_colors = [
        "#2171c7bb", "#e85d04bb", "#1a8c5ebb", "#6e44d4bb",
        "#c0700abb", "#2e7d6ebb", "#6b4a10bb", "#0891b2bb",
        "#5a67d8bb", "#9c4221bb", "#2b6cb0bb", "#702459bb"
    ]

    # Truncate labels >14 chars, mirrors JS shortLbls
    short_labels = [
        (m[:13] + "…") if len(m) > 14 else m
        for m in ordered_models
    ]

    datasets = []
    for i, month_lbl in enumerate(recent_3):
        data_counts = []
        for om in ordered_models:
            recs  = _model_records(om, tata_tag, tata_rows, all_rows)
            count = len(recs[recs["month_label"] == month_lbl])
            data_counts.append(count)

        month_name = month_lbl.split()[0] if isinstance(month_lbl, str) else ""
        month_idx = {
            "Jan": 0, "Feb": 1, "Mar": 2, "Apr": 3, "May": 4, "Jun": 5,
            "Jul": 6, "Aug": 7, "Sep": 8, "Oct": 9, "Nov": 10, "Dec": 11
        }.get(month_name, i % len(bar_colors))

        datasets.append({
            "label":           month_lbl,
            "data":            data_counts,
            "backgroundColor": bar_colors[month_idx],
            "borderRadius":    4,
            "borderSkipped":   False,
        })

    return {
        "labels":        short_labels,
        "full_labels":   ordered_models,
        "datasets":      datasets,
        "y_label":       "count",
    }


# ─────────────────────────────────────────────────────────────────────────────
# COMBINED DASHBOARD PAYLOAD
# ─────────────────────────────────────────────────────────────────────────────

def build_competitor_view_payload(
    tata_rows:     pd.DataFrame,
    comp_rows:     pd.DataFrame,
    recent_3:      list[str],
    active_model:  str,
) -> dict:
    """
    Aggregate all 5 required components for the Competitor View into one payload.
    """
    tata_tag = f"Tata {active_model}"

    return {
        "view_mode":    "competitor",
        "active_model": active_model,
        "months":     recent_3,
        "kpis": {
            "tata_max_offer":       tata_max_offer_kpi(tata_rows, recent_3),
            "comp_max_offer":       comp_max_offer_kpi(comp_rows, recent_3),
            "competitors_tracked":  competitors_tracked_kpi(comp_rows),
        },
        "charts": {
            "max_offer_trend":       max_offer_trend(tata_rows, comp_rows, recent_3, tata_tag),
            "offer_volume_comparison": offer_volume_comparison(tata_rows, comp_rows, recent_3, tata_tag),
        },
    }


def build_custom_oem_view_payload(
    records:   pd.DataFrame,
    recent_3:  list[str],
    fp_oems:   set[str],
) -> dict:
    """
    Aggregate all 5 required components for the Custom OEM View into one payload.

    Mirrors JS renderCustomOEM() logic.
    """
    single_oem_mode = len(fp_oems) == 1

    # Build unique (OEM, Model) pairs
    pairs_raw = (
        records[["OEM", "Model"]]
        .drop_duplicates()
        .to_dict(orient="records")
    )
    pairs = [
        {
            "oem":   p["OEM"],
            "model": p["Model"],
            "label": p["Model"] if single_oem_mode else f"{p['OEM']} {p['Model']}",
        }
        for p in pairs_raw
    ]

    # KPIs (mirrors renderCustomOEM JS exactly)
    rec_3m    = records[records["month_label"].isin(recent_3) & (records["MV"] > 0)]
    max_offer = float(rec_3m["MV"].max()) if not rec_3m.empty else 0.0
    max_entry = rec_3m.loc[rec_3m["MV"].idxmax()] if not rec_3m.empty else None
    u_oems    = records["OEM"].nunique()

    kpi_max = {
        "value":     round(max_offer, 2) if max_offer else None,
        "display":   f"₹{max_offer:.2f}L" if max_offer else "—",
        "sub_label": f"{max_entry['OEM']} {max_entry['Model']}" if max_entry is not None else "No data",
    }
    kpi_oems = {
        "value":     u_oems or None,
        "display":   str(u_oems) if u_oems else "—",
        "sub_label": f"OEM{'s' if u_oems != 1 else ''} selected",
    }
    kpi_models = {
        "value":     len(pairs) or None,
        "display":   str(len(pairs)) if pairs else "—",
        "sub_label": f"model{'s' if len(pairs) != 1 else ''} tracked",
    }

    # Chart helpers
    model_colors = [
        "#1a56db", "#059669", "#d97706", "#dc2626", "#7c3aed",
        "#0891b2", "#db2777", "#65a30d", "#ea580c", "#4f46e5",
    ]

    def get_color(p: dict, idx: int) -> str:
        if single_oem_mode:
            return model_colors[idx % len(model_colors)]
        return OEM_PALETTE.get(p["oem"], DEFAULT_COLOR)

    def get_recs(p: dict) -> pd.DataFrame:
        return records[(records["OEM"] == p["oem"]) & (records["Model"] == p["model"])]

    short_labels = [
        (p["label"][:13] + "…") if len(p["label"]) > 14 else p["label"]
        for p in pairs
    ]

    # Max Offer 3-Month Trend
    trend_datasets = []
    for idx, p in enumerate(pairs):
        color = get_color(p, idx)
        recs  = get_recs(p)
        data_points = []
        for ml in recent_3:
            mr = recs[(recs["month_label"] == ml) & (recs["MV"] > 0)]
            data_points.append(round(float(mr["MV"].max()), 2) if not mr.empty else None)

        trend_datasets.append({
            "label":           p["label"],
            "data":            data_points,
            "borderColor":     color,
            "backgroundColor": color + "22",
            "borderWidth":     2.5,
            "pointRadius":     5,
            "borderDash":      [4, 3] if single_oem_mode else [],
            "spanGaps":        True,
            "fill":            False,
            "tension":         0.4,
        })

    # Offer Volume Comparison
    bar_colors = [
        "#2171c7bb", "#e85d04bb", "#1a8c5ebb", "#6e44d4bb",
        "#c0700abb", "#2e7d6ebb", "#6b4a10bb", "#0891b2bb",
        "#5a67d8bb", "#9c4221bb", "#2b6cb0bb", "#702459bb"
    ]
    vol_datasets = []
    for i, ml in enumerate(recent_3):
        month_name = ml.split()[0] if isinstance(ml, str) else ""
        month_idx = {
            "Jan": 0, "Feb": 1, "Mar": 2, "Apr": 3, "May": 4, "Jun": 5,
            "Jul": 6, "Aug": 7, "Sep": 8, "Oct": 9, "Nov": 10, "Dec": 11
        }.get(month_name, i % len(bar_colors))

        vol_datasets.append({
            "label":           ml,
            "data":            [len(get_recs(p)[get_recs(p)["month_label"] == ml]) for p in pairs],
            "backgroundColor": bar_colors[month_idx],
            "borderRadius":    4,
            "borderSkipped":   False,
        })

    return {
        "view_mode": "custom_oem",
        "months":  recent_3,
        "kpis": {
            "max_offer":    kpi_max,
            "oems_tracked": kpi_oems,
            "models_tracked": kpi_models,
        },
        "charts": {
            "max_offer_trend": {
                "labels":   recent_3,
                "datasets": trend_datasets,
                "y_label":  "₹L",
            },
            "offer_volume_comparison": {
                "labels":      short_labels,
                "full_labels": [p["label"] for p in pairs],
                "datasets":    vol_datasets,
                "y_label":     "count",
            },
        },
    }
