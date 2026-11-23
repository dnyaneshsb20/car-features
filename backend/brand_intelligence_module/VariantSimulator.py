# backend/brand_intelligence_module/VariantSimulator.py
"""
VARIANT SIMULATOR / DIGITAL LAB FAÇADE / BACKWARD-COMPATIBILITY WRAPPER
Re-exports all functionality from the modular variant_simulator subpackage.
"""

try:
    from .variant_simulator.variant_simulator_service import (
        SimulatePayload,
        SaveSimulationPayload,
        get_tata_models,
        get_competitor_models,
        get_competitor_variants,
        get_tata_features,
        get_competitor_features,
        get_all_features,
        get_all_segments,
        get_all_competitor_models,
        get_tata_master_features,
        get_new_model_features,
        simulate,
        save_simulation
    )
except (ImportError, ValueError):
    from variant_simulator.variant_simulator_service import (
        SimulatePayload,
        SaveSimulationPayload,
        get_tata_models,
        get_competitor_models,
        get_competitor_variants,
        get_tata_features,
        get_competitor_features,
        get_all_features,
        get_all_segments,
        get_all_competitor_models,
        get_tata_master_features,
        get_new_model_features,
        simulate,
        save_simulation
    )

__all__ = [
    "SimulatePayload",
    "SaveSimulationPayload",
    "get_tata_models",
    "get_competitor_models",
    "get_competitor_variants",
    "get_tata_features",
    "get_competitor_features",
    "get_all_features",
    "get_all_segments",
    "get_all_competitor_models",
    "get_tata_master_features",
    "get_new_model_features",
    "simulate",
    "save_simulation"
]
