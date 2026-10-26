"""
HISTORICAL CARS DATABASE SETUP (SQLite 4NF)
============================================
Creates or initializes the SQLite database for historical/discontinued car models.
Maintains identical 4NF structure as live car specs, with an added `model_year_range`
and `is_discontinued` column in `car_models` to clearly track historical generations.

If the database already exists, it is completely wiped and cleaned before setting up
the fresh schema.
"""

import os
import sqlite3
from pathlib import Path

DB_FILE = Path(__file__).resolve().parent / "historical_cars.db"


def clean_historical_db(db_path: Path = DB_FILE):
    """
    Completely wipes and resets the historical database if it already exists.
    Removes database files (.db, -wal, -shm) or drops all tables with VACUUM.
    """
    if not db_path.exists():
        return

    print(f"[DB Setup] Database '{db_path.name}' already exists. Completely cleaning/wiping it...")

    file_removed = False
    try:
        if db_path.exists():
            db_path.unlink()
        wal_file = db_path.with_name(f"{db_path.name}-wal")
        shm_file = db_path.with_name(f"{db_path.name}-shm")
        if wal_file.exists():
            wal_file.unlink()
        if shm_file.exists():
            shm_file.unlink()
        file_removed = True
        print(f"[DB Setup] Removed old database file: {db_path.name}")
    except Exception as e_file:
        print(f"[DB Setup Notice] Could not unlink file directly ({e_file}), dropping all tables...")

    if not file_removed and db_path.exists():
        try:
            conn = sqlite3.connect(str(db_path), timeout=30.0)
            conn.execute("PRAGMA foreign_keys = OFF;")
            cursor = conn.cursor()
            tables = [
                "variant_features",
                "variants",
                "car_models",
                "features",
                "feature_categories",
                "segments",
                "vehicle_types",
                "companies"
            ]
            for t in tables:
                cursor.execute(f"DROP TABLE IF EXISTS {t};")
            conn.commit()
            cursor.execute("VACUUM;")
            conn.commit()
            conn.close()
            print(f"[DB Setup] All existing tables dropped and database vacuumed.")
        except Exception as e_drop:
            print(f"[DB Setup Warning] Error while dropping tables: {e_drop}")


def init_historical_db(db_path: Path = DB_FILE, clean_if_exists: bool = True):
    """
    Initializes the historical cars database schema.
    If `clean_if_exists=True` (default) and database already exists, it completely
    wipes and resets it to a brand-new state before creating tables.
    """
    if clean_if_exists and db_path.exists():
        clean_historical_db(db_path)

    conn = sqlite3.connect(str(db_path), timeout=60.0)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 60000;")
    cursor = conn.cursor()

    # 1. COMPANIES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS companies (
        company_id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_name TEXT UNIQUE NOT NULL
    );
    """)

    # 2. SEGMENTS
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS segments (
        segment_id INTEGER PRIMARY KEY AUTOINCREMENT,
        segment_name TEXT UNIQUE NOT NULL
    );
    """)

    # 3. VEHICLE_TYPES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS vehicle_types (
        vehicle_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
        type_name TEXT UNIQUE NOT NULL
    );
    """)

    # 4. CAR_MODELS (with model_year_range and is_discontinued)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS car_models (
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

    # 5. VARIANTS
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS variants (
        variant_id INTEGER PRIMARY KEY AUTOINCREMENT,
        model_id INTEGER NOT NULL,
        variant_name TEXT NOT NULL,
        price_lakhs REAL,
        variant_tag TEXT,
        variant_url TEXT,
        UNIQUE (model_id, variant_name),
        FOREIGN KEY (model_id) REFERENCES car_models(model_id) ON DELETE CASCADE
    );
    """)

    # 6. FEATURE_CATEGORIES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS feature_categories (
        category_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_name TEXT UNIQUE NOT NULL
    );
    """)

    # 7. FEATURES
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS features (
        feature_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        feature_name TEXT NOT NULL,
        UNIQUE (category_id, feature_name),
        FOREIGN KEY (category_id) REFERENCES feature_categories(category_id)
    );
    """)

    # 8. VARIANT_FEATURES (Junction Table)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS variant_features (
        variant_id INTEGER NOT NULL,
        feature_id INTEGER NOT NULL,
        feature_value TEXT,
        PRIMARY KEY (variant_id, feature_id),
        FOREIGN KEY (variant_id) REFERENCES variants(variant_id) ON DELETE CASCADE,
        FOREIGN KEY (feature_id) REFERENCES features(feature_id) ON DELETE CASCADE
    );
    """)

    # Pre-seed default lookups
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
    print(f"[DB] Initialized fresh Historical 4NF database at: {db_path.name}")


if __name__ == "__main__":
    init_historical_db(clean_if_exists=True)
