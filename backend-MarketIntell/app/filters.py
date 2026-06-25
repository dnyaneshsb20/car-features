"""
filters.py — Server-side filtering layer.

Mirrors the JS filter logic in Analysis.py exactly:
  • baseFilter()         → F.regions / F.cities gate
  • competitor_filter()  → renderCompetitor() gate (Tata model view)
  • custom_oem_filter()  → renderCustomOEM() gate (non-Tata OEM view)

All parameter names map 1-to-1 to the website's existing filter keys.
"""

from __future__ import annotations

import pandas as pd

from .data import TATA_COMPETITORS


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC FILTER INTERFACE
# ─────────────────────────────────────────────────────────────────────────────

class FilterParams:
    """
    Validated filter parameters accepted by every API endpoint.

    All lists are optional and default to empty (= no filter applied),
    which matches the JS behaviour where an empty Set means "show all".
    """

    def __init__(
        self,
        regions: list[str] | None = None,
        cities:  list[str] | None = None,
        oems:    list[str] | None = None,
        models:  list[str] | None = None,
        periods: list[str] | None = None,
    ):
        self.regions: set[str] = set(regions or [])
        self.cities:  set[str] = set(cities  or [])
        self.oems:    set[str] = set(oems    or [])
        self.models:  set[str] = set(models  or [])
        self.periods: set[str] = set(periods or [])

    # ── Mirrors the JS applyFilters() view-mode decision ──────────────────────
    @property
    def is_competitor_view(self) -> bool:
        """
        Returns True when the dashboard should render the Competitor View.

        Replicates JS logic:
          showCompetitorView =
              tataModelSelected ||
              (selectedOEMs.length === 0 && selectedModels.length === 0)
        """
        tata_model_selected = any(
            m in TATA_COMPETITORS for m in self.models
        )
        return tata_model_selected or (not self.oems and not self.models)

    # ── Active Tata model tab (mirrors renderCompetitor() tab selection) ──────
    @property
    def active_tata_model(self) -> str:
        """
        The Tata model whose competitor set to use.

        Mirrors JS:
          selectedTataModels[0] if any, else TATA_MODELS[0]
        """
        tata_models_list = list(TATA_COMPETITORS.keys())
        selected = [m for m in self.models if m in TATA_COMPETITORS]
        return selected[0] if selected else tata_models_list[0]


# ─────────────────────────────────────────────────────────────────────────────
# ROW-LEVEL FILTERS
# ─────────────────────────────────────────────────────────────────────────────

def base_filter(df: pd.DataFrame, fp: FilterParams) -> pd.DataFrame:
    """
    Apply region and city filters.
    Mirrors JS baseFilter(d).
    """
    if fp.regions:
        df = df[df["Region"].isin(fp.regions)]
    if fp.cities:
        df = df[df["City"].isin(fp.cities)]
    if fp.periods:
        try:
            ym_ints = [int(p.replace("-", "")) for p in fp.periods]
            df = df[df["year_month"].isin(ym_ints)]
        except ValueError:
            pass
    return df


def apply_competitor_view_filter(
    tata_rows: pd.DataFrame,
    comp_rows: pd.DataFrame,
    fp: FilterParams,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Apply the full competitor-view filter chain.
    Mirrors JS renderCompetitor() filtering:

      1. base_filter (region / city)
      2. non-Tata OEM restriction
      3. selected competitor-model restriction
    """
    # Step 1 — region / city
    tata_rows = base_filter(tata_rows, fp)
    comp_rows = base_filter(comp_rows, fp)

    # Step 2 — if specific non-Tata OEMs selected, restrict competitors
    non_tata_oems = {o for o in fp.oems if "tata" not in o.lower()}
    if non_tata_oems:
        comp_rows = comp_rows[comp_rows["OEM"].isin(non_tata_oems)]

    # Step 3 — if a Tata model is selected in model filter, restrict
    #          competitors to that model's competitor list
    selected_tata_model = next(
        (m for m in fp.models if m in TATA_COMPETITORS), None
    )
    if selected_tata_model:
        allowed_competitors = TATA_COMPETITORS[selected_tata_model]
        comp_rows = comp_rows[
            comp_rows.apply(
                lambda d: any(
                    c.lower() in f"{d['OEM']} {d['Model']}".lower()
                    for c in allowed_competitors
                ),
                axis=1,
            )
        ]

    return tata_rows, comp_rows


def apply_custom_oem_filter(
    df: pd.DataFrame,
    fp: FilterParams,
) -> pd.DataFrame:
    """
    Apply the custom OEM view filter chain.
    Mirrors JS renderCustomOEM() filtering.
    """
    # Step 1 — region / city
    df = base_filter(df, fp)

    # Step 2 — OEM filter
    if fp.oems:
        df = df[df["OEM"].isin(fp.oems)]

    # Step 3 — non-Tata model filter (Tata models are excluded from this view)
    tata_model_keys = set(TATA_COMPETITORS.keys())
    non_tata_models = {m for m in fp.models if m not in tata_model_keys}
    if non_tata_models:
        df = df[df["Model"].isin(non_tata_models)]

    return df
