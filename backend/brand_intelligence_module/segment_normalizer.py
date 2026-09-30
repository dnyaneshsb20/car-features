"""
SEGMENT NORMALIZER & DEDUPLICATION UTILITY
===========================================
Standardizes automotive segment names and prevents duplicate segment queries.
"""

import re
from typing import Optional, Tuple, Dict

EXACT_CANONICAL_MAP: Dict[str, str] = {
    # Mid SUV
    "mid suv": "Mid SUV",
    "mid-size suv": "Mid SUV",
    "mid size suv": "Mid SUV",
    "mid-sized suv": "Mid SUV",
    "midsized suv": "Mid SUV",
    "mid sized suv": "Mid SUV",
    "midsize suv": "Mid SUV",
    "suv coupe": "Mid SUV",
    "coupe suv": "Mid SUV",
    
    # Sub compact SUV
    "sub compact suv": "Sub compact SUV",
    "subcompact suv": "Sub compact SUV",
    "sub-compact suv": "Sub compact SUV",
    "sub-4m suv": "Sub compact SUV",
    "sub 4m suv": "Sub compact SUV",
    "sub4m suv": "Sub compact SUV",
    "sub-compact crossover": "Sub compact SUV",
    "subcompact crossover": "Sub compact SUV",
    "micro suv": "Sub compact SUV",
    "micro-suv": "Sub compact SUV",
    "mini suv": "Sub compact SUV",
    "mini-suv": "Sub compact SUV",
    "small suv": "Sub compact SUV",
    "small-suv": "Sub compact SUV",
    
    # Compact SUV
    "compact suv": "Compact SUV",
    "compact-suv": "Compact SUV",
    "compact crossover": "Compact SUV",
    
    # High SUV
    "high suv": "High SUV",
    "fullsize suv": "High SUV",
    "full-size suv": "High SUV",
    "full size suv": "High SUV",
    "full-sized suv": "High SUV",
    "fullsized suv": "High SUV",
    "suv": "High SUV",
    "sports utility vehicle": "High SUV",
    "sport utility vehicle": "High SUV",
    
    # Mid Hatch
    "mid hatch": "Mid Hatch",
    "mid-hatch": "Mid Hatch",
    "hatchback": "Mid Hatch",
    "hatch": "Mid Hatch",
    "premium hatchback": "Mid Hatch",
    "premium-hatchback": "Mid Hatch",
    "small hatchback": "Mid Hatch",
    "small-hatchback": "Mid Hatch",
    "compact hatchback": "Mid Hatch",
    "compact-hatchback": "Mid Hatch",
    "sub-compact hatchback": "Mid Hatch",
    "subcompact hatchback": "Mid Hatch",
    "entry-level hatchback": "Mid Hatch",
    "entry level hatchback": "Mid Hatch",
    "entrylevel hatchback": "Mid Hatch",
    "mid-size hatchback": "Mid Hatch",
    "midsize hatchback": "Mid Hatch",
    
    # Entry Sedan
    "entry sedan": "Entry Sedan",
    "entry-sedan": "Entry Sedan",
    "sedan": "Entry Sedan",
    "small sedan": "Entry Sedan",
    "small-sedan": "Entry Sedan",
    "compact sedan": "Entry Sedan",
    "compact-sedan": "Entry Sedan",
    "sub-compact sedan": "Entry Sedan",
    "subcompact sedan": "Entry Sedan",
    "sub compact sedan": "Entry Sedan",
    "mid-size sedan": "Entry Sedan",
    "midsize sedan": "Entry Sedan",
    "mid size sedan": "Entry Sedan",
    "entry-level sedan": "Entry Sedan",
    "full-size sedan": "Entry Sedan",
    "executive sedan": "Entry Sedan",
    "premium sedan": "Entry Sedan",
    "luxury sedan": "Entry Sedan",
    
    # MUV / MPV / Crossover fallbacks
    "muv": "High SUV",
    "mpv": "High SUV",
    "multi-utility vehicle": "High SUV",
    "multi utility vehicle": "High SUV",
    "multi-purpose vehicle": "High SUV",
    "multi purpose vehicle": "High SUV",
    "crossover": "Sub compact SUV",
    "mid-size crossover": "Mid SUV",
    "midsize crossover": "Mid SUV",
}


def get_clean_segment_key(segment_name: str) -> str:
    if not segment_name:
        return ""
    return re.sub(r'[\s\-_]+', '', str(segment_name)).lower()


_CLEAN_KEY_TO_CANONICAL: Dict[str, str] = {
    get_clean_segment_key(k): v for k, v in EXACT_CANONICAL_MAP.items()
}


def normalize_segment(raw_segment: Optional[str]) -> str:
    if not raw_segment or not isinstance(raw_segment, str):
        return "Other"
    
    cleaned = raw_segment.strip()
    if not cleaned or cleaned.lower() in ("unknown", "other", "none", "n/a", "null", "undefined"):
        return "Other"
    
    s = re.sub(r'[\s_]+', ' ', cleaned).lower()
    
    if s in EXACT_CANONICAL_MAP:
        return EXACT_CANONICAL_MAP[s]
    
    clean_k = get_clean_segment_key(s)
    if clean_k in _CLEAN_KEY_TO_CANONICAL:
        return _CLEAN_KEY_TO_CANONICAL[clean_k]
    
    # Dynamic regex normalization for unknown future segments
    s = re.sub(r'\bmid[- ]?size(?:d)?\b', 'Mid-Size', s, flags=re.IGNORECASE)
    s = re.sub(r'\bsub[- ]?compact\b', 'Sub-Compact', s, flags=re.IGNORECASE)
    s = re.sub(r'\bsub[- ]?4m\b', 'Sub-Compact', s, flags=re.IGNORECASE)
    s = re.sub(r'\bfull[- ]?size(?:d)?\b', 'Full-Size', s, flags=re.IGNORECASE)
    s = re.sub(r'\bentry[- ]?level\b', 'Entry-Level', s, flags=re.IGNORECASE)
    
    tokens = s.split()
    formatted_tokens = []
    for tok in tokens:
        tok_upper = tok.upper()
        if tok_upper in ("SUV", "MUV", "MPV", "EV", "ICE", "4X4", "AWD", "4WD"):
            formatted_tokens.append(tok_upper)
        elif "-" in tok:
            formatted_tokens.append("-".join(part.capitalize() for part in tok.split("-")))
        else:
            formatted_tokens.append(tok.capitalize())
            
    result = " ".join(formatted_tokens)
    return result if result else "Other"
