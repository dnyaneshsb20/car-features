"""
HISTORICAL CARS DATABASE SETUP (Single Unified SQLite 4NF Database)
==================================================================
Creates or initializes the historical tables directly inside the single master
database (`car_scrapping_export.db`).

Maintains identical 4NF structure as live car specs, with an added `model_year_range`
and `is_discontinued` column in `historical_car_models` to clearly track historical generations.

All historical tables are strictly prefixed with `historical_` so that they never conflict
with or affect live showroom tables:
  - historical_feature_categories
  - historical_features
  - historical_car_models
  - historical_variants
  - historical_variant_features
"""

import os
import sqlite3
from pathlib import Path

# Resolve path to the single master car_scrapping_export.db in backend
_HIST_SCRIPT_DIR = Path(__file__).resolve().parent
_MASTER_DB = _HIST_SCRIPT_DIR.parents[1] / "backend" / "brand_intelligence_module" / "car_scrapping_export.db"
if not _MASTER_DB.exists():
    _MASTER_DB = Path(r"D:\Feature Work\car-features\backend\brand_intelligence_module\car_scrapping_export.db")

DB_FILE = _MASTER_DB


def clean_historical_db(db_path: Path = DB_FILE):
    """
    Safely resets ONLY the historical tables within the single master database.
    NEVER deletes or unlinks the database file, preserving live showroom tables intact.
    """
    if not db_path.exists():
        return

    print(f"[DB Setup] Resetting historical tables in single database: '{db_path.name}'...")
    try:
        conn = sqlite3.connect(str(db_path), timeout=30.0)
        conn.execute("PRAGMA foreign_keys = OFF;")
        cursor = conn.cursor()
        historical_tables = [
            "historical_variant_features",
            "historical_variants",
            "historical_car_models",
            "historical_features",
            "historical_feature_categories"
        ]
        for t in historical_tables:
            cursor.execute(f"DROP TABLE IF EXISTS {t};")
        conn.commit()
        conn.close()
        print(f"[DB Setup] Historical tables dropped successfully. Live tables preserved.")
    except Exception as e_drop:
        print(f"[DB Setup Warning] Error while dropping historical tables: {e_drop}")


def init_historical_db(db_path: Path = DB_FILE, clean_if_exists: bool = False):
    """
    Initializes the historical cars schema in the single unified master database.
    If `clean_if_exists=True`, safely drops only historical_* tables beforehand.
    """
    if clean_if_exists and db_path.exists():
        clean_historical_db(db_path)

    conn = sqlite3.connect(str(db_path), timeout=60.0)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 60000;")
    cursor = conn.cursor()

    # 1. COMPANIES (Master Shared Table)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS companies (
        company_id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_name TEXT UNIQUE NOT NULL
    );
    """)

    # 2. SEGMENTS (Master Shared Table)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS segments (
        segment_id INTEGER PRIMARY KEY AUTOINCREMENT,
        segment_name TEXT UNIQUE NOT NULL
    );
    """)

    # 3. VEHICLE_TYPES (Master Shared Table)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS vehicle_types (
        vehicle_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
        type_name TEXT UNIQUE NOT NULL
    );
    """)

    # 4. HISTORICAL_FEATURE_CATEGORIES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_feature_categories (
        category_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_name TEXT UNIQUE NOT NULL
    );
    """)

    # 5. HISTORICAL_FEATURES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_features (
        feature_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        feature_name TEXT NOT NULL,
        UNIQUE (category_id, feature_name),
        FOREIGN KEY (category_id) REFERENCES historical_feature_categories(category_id)
    );
    """)

    # 6. HISTORICAL_CAR_MODELS
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_car_models (
        model_id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        segment_id INTEGER,
        vehicle_type_id INTEGER,
        model_name TEXT NOT NULL,
        model_year_range TEXT NOT NULL,
        full_display_name TEXT NOT NULL,
        is_discontinued INTEGER DEFAULT 1,
        UNIQUE (company_id, model_name, model_year_range),
        FOREIGN KEY (company_id) REFERENCES companies(company_id),
        FOREIGN KEY (segment_id) REFERENCES segments(segment_id),
        FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(vehicle_type_id)
    );
    """)

    # 7. HISTORICAL_VARIANTS
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_variants (
        variant_id INTEGER PRIMARY KEY AUTOINCREMENT,
        model_id INTEGER NOT NULL,
        variant_name TEXT NOT NULL,
        price_lakhs REAL,
        variant_tag TEXT,
        variant_url TEXT,
        UNIQUE (model_id, variant_name),
        FOREIGN KEY (model_id) REFERENCES historical_car_models(model_id) ON DELETE CASCADE
    );
    """)

    # 8. HISTORICAL_VARIANT_FEATURES (Junction Table)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS historical_variant_features (
        variant_id INTEGER NOT NULL,
        feature_id INTEGER NOT NULL,
        feature_value TEXT,
        PRIMARY KEY (variant_id, feature_id),
        FOREIGN KEY (variant_id) REFERENCES historical_variants(variant_id) ON DELETE CASCADE,
        FOREIGN KEY (feature_id) REFERENCES historical_features(feature_id) ON DELETE CASCADE
    );
    """)

    # Pre-seed default lookups for vehicle types and segments
    cursor.executemany(
        "INSERT OR IGNORE INTO vehicle_types (type_name) VALUES (?)",
        [("ICE",), ("EV",)]
    )

    official_segments = [
        ("Sub compact SUV",),
        ("Compact SUV",),
        ("Mid SUV",),
        ("High SUV",),
        ("Mid Hatch",),
        ("Entry Sedan",)
    ]
    cursor.executemany(
        "INSERT OR IGNORE INTO segments (segment_name) VALUES (?)",
        official_segments
    )

    conn.commit()
    conn.close()
    print(f"[DB] Initialized fresh Historical tables in Single Unified Master Database at: {db_path.name}")


if __name__ == "__main__":
    init_historical_db(clean_if_exists=False)
