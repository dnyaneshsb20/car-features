from __future__ import annotations

class MapState:
    records: list[dict] = []
    allowed_models: set[str] = set()
    filter_options: dict = {}

map_state = MapState()
