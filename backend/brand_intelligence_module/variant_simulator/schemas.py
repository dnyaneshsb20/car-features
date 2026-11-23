# backend/brand_intelligence_module/variant_simulator/schemas.py
"""
VARIANT SIMULATOR SCHEMAS & PYDANTIC MODELS
Data models for simulation requests, custom features payloads, and persistence.
"""

from typing import Optional, Dict, Any
from pydantic import BaseModel


class SimulatePayload(BaseModel):
    tata_model_id: int
    competitor_variant_id: int
    custom_features: dict
    variant_name: str
    variant_price: float
    is_new_model: Optional[bool] = False
    template_model_id: Optional[int] = None


class SaveSimulationPayload(BaseModel):
    tata_model_id: int
    competitor_variant_id: int
    variant_name: str
    variant_price: float
    tata_score: int
    competitor_score: int
    is_new_model: Optional[bool] = False


