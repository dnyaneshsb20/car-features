import sys
import os

try:
    from ..market_positioning import CarComparatorBackend, FEATURE_IMPORTANCE
except (ImportError, ValueError):
    try:
        from market_positioning import CarComparatorBackend, FEATURE_IMPORTANCE
    except (ImportError, ValueError):
        from MarketPositioning import CarComparatorBackend, FEATURE_IMPORTANCE

ICE_MAPPING = {
    "Punch": ["Exter", "Fronx", "Kiger", "Magnite", "Urban Cruiser Taisor"],
    "Nexon": ["Brezza", "Venue", "Sonet", "3XO"],
    "Curvv": ["Creta", "Seltos", "Grand Vitara", "Urban Cruiser Hyryder", "Elevate", "Kushaq", "Taigun", "Astor", "Victoris"],
    "Sierra": ["Duster", "Seltos", "Creta", "Kushaq", "Taigun", "Grand Vitara", "Urban Cruiser Hyryder", "Victoris"],
    "Altroz": ["Baleno", "i20", "i20 N Line", "Glanza"],
    "Harrier": ["XUV700", "Scorpio-N", "Compass", "Tucson"],
    "Safari": ["Alcazar", "Hector Plus", "XUV 7XO", "Scorpio-N"],
    "Tiago": ["Wagon R", "Grand i10 Nios", "Celerio", "Swift"],
    "Tigor": ["Dzire", "Aura", "Amaze"],
    "Aeris": ["Dzire", "Aura", "Amaze"]
}

EV_MAPPING = {
    "Punch.ev": ["ë-C3", "e-C3", "C3"],
    "Nexon.ev": ["XUV400", "ZS EV", "XUV 3XO"],
    "Curvv.ev": ["BE 6", "Kona Electric", "Windsor EV", "e Vitara", "Creta Electric"],
    "Sierra.ev": ["BE 6", "Creta Electric", "e Vitara", "Urban Cruiser Ebella", "ZS EV", "VF6"],
    "Tiago.ev": ["Comet EV"],
    "Harrier.ev": ["XEV 9e", "VF7", "Atto 3"],
    "Tigor.ev": []
}

_ALERTS_CACHE: dict[str, list] = {}

def get_all_alerts(vehicle_type="ICE"):
    if vehicle_type in _ALERTS_CACHE:
        return _ALERTS_CACHE[vehicle_type]

    comparator = CarComparatorBackend(vehicle_type)
    mapping = ICE_MAPPING if vehicle_type == "ICE" else EV_MAPPING
    
    alerts = []
    
    # Pre-fetch all models for all OEMs to avoid constant lookup
    all_oems = comparator.list_oems()
    oem_models = {oem: comparator.list_models(oem) for oem in all_oems}
    
    def find_oem_and_model(target_model_str):
        target_lower = target_model_str.lower().strip()
        for oem, models in oem_models.items():
            for m in models:
                m_lower = m.lower().strip()
                # Basic string match
                if target_lower in m_lower or m_lower in target_lower:
                    return oem, m
        return None, None
        
    for tata_model_key, rivals in mapping.items():
        tata_models = comparator.list_models("TATA")
        tata_db_model = None
        for tm in tata_models:
            if tata_model_key.lower() in tm.lower():
                tata_db_model = tm
                break
        
        if not tata_db_model:
            continue
            
        tata_matrix = comparator.get_feature_matrix("TATA", tata_db_model)
        tata_variants = tata_matrix.get("variants", [])
        tata_cats = tata_matrix.get("categories", {})
        tata_prices = comparator.get_variant_prices("TATA", tata_db_model)
        tata_price_range = comparator.get_price_range("TATA", tata_db_model)
        
        tata_feature_min = {}
        for cat, feats in tata_cats.items():
            for feat, var_avail in feats.items():
                min_p = float('inf')
                min_var = None
                for variant in tata_variants:
                    if var_avail.get(variant) and tata_prices.get(variant) is not None:
                        if tata_prices[variant] < min_p:
                            min_p = tata_prices[variant]
                            min_var = variant
                if min_p != float('inf'):
                    tata_feature_min[feat] = {"price": min_p, "variant": min_var}
                    
        for rival_str in rivals:
            r_oem, r_model = find_oem_and_model(rival_str)
            if not r_oem or not r_model:
                continue
                
            rival_matrix = comparator.get_feature_matrix(r_oem, r_model)
            rival_variants = rival_matrix.get("variants", [])
            rival_cats = rival_matrix.get("categories", {})
            rival_prices = comparator.get_variant_prices(r_oem, r_model)
            
            # To avoid duplicate alerts for the same feature name across slightly different category strings
            seen_features_for_this_rival = set()
            
            for cat, feats in rival_cats.items():
                for feat, var_avail in feats.items():
                    feat_lower = feat.lower().strip()
                    
                    if feat_lower in seen_features_for_this_rival:
                        continue
                        
                    weight = FEATURE_IMPORTANCE.get(feat_lower, 0)
                    
                    # Threshold: Only look at somewhat premium/important features (weight >= 1.2)
                    if weight < 1.2: 
                        continue
                        
                    r_min_p = float('inf')
                    r_min_var = None
                    for variant in rival_variants:
                        if var_avail.get(variant) and rival_prices.get(variant) is not None:
                            if rival_prices[variant] < r_min_p:
                                r_min_p = rival_prices[variant]
                                r_min_var = variant
                                
                    if r_min_p != float('inf'):
                        t_data = tata_feature_min.get(feat)
                        t_min_p = t_data["price"] if t_data else None
                        t_min_var = t_data["variant"] if t_data else None
                        
                        # Gap detected!
                        if t_min_p is None or t_min_p > r_min_p:
                            gap_amount = (t_min_p - r_min_p) if t_min_p is not None else None
                            
                            # Filter small gaps: only alert if gap is > 0.3 Lakh (30k), unless feature is missing entirely
                            if gap_amount is not None and gap_amount < 0.3:
                                continue
                                
                            seen_features_for_this_rival.add(feat_lower)
                            
                            alerts.append({
                                "tata_model": tata_db_model,
                                "tata_variant": t_min_var,
                                "tata_price_range": tata_price_range,
                                "rival_oem": r_oem,
                                "rival_model": r_model,
                                "rival_variant": r_min_var,
                                "feature": feat,
                                "category": cat,
                                "rival_price": r_min_p,
                                "tata_price": t_min_p,
                                "gap": gap_amount,
                                "weight": weight
                            })


    # Sort alerts
    # Missing completely comes first (gap=None)
    # Then highest gap amount
    # Then highest feature weight
    alerts.sort(key=lambda x: (
        0 if x["tata_price"] is None else 1,
        -x["gap"] if x["gap"] is not None else 0,
        -x["weight"]
    ))
    
    _ALERTS_CACHE[vehicle_type] = alerts
    return alerts
