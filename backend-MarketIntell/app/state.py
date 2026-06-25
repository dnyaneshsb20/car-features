"""
state.py — Singleton application state.

The CSV is loaded and cleaned once at startup.
All request handlers read from this shared state — no per-request I/O.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from .data import (
    load_and_clean,
    build_competitor_map,
    get_recent_3_labels,
    get_months_ordered,
    get_filter_options,
    TATA_COMPETITORS,
    OEM_PALETTE,
    REGION_PALETTE,
)


@dataclass
class AppState:
    df:            pd.DataFrame
    comp_map:      dict
    recent_3:      list[str]
    months_ordered: list[str]
    filter_options: dict
    tata_models:   list[str] = field(default_factory=list)
    oem_palette:   dict      = field(default_factory=dict)
    region_palette: dict     = field(default_factory=dict)


_state: AppState | None = None


def get_state() -> AppState:
    if _state is None:
        raise RuntimeError("App state not initialised. Call init_state() first.")
    return _state


def init_state(csv_path: str | None = None) -> AppState:
    global _state

    path = csv_path or os.environ.get("CSV_PATH", "offer_intelligence.csv")
    if not Path(path).exists():
        raise FileNotFoundError(f"CSV not found: {path}")

    df       = load_and_clean(path)
    comp_map = build_competitor_map(df)

    _state = AppState(
        df             = df,
        comp_map       = comp_map,
        recent_3       = get_recent_3_labels(df),
        months_ordered = get_months_ordered(df),
        filter_options = get_filter_options(df),
        tata_models    = list(TATA_COMPETITORS.keys()),
        oem_palette    = OEM_PALETTE,
        region_palette = REGION_PALETTE,
    )
    return _state
