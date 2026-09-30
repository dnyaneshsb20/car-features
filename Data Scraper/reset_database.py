"""
DATABASE RESET SCRIPT
=====================
Resets car_scrapping_export.db completely for a fresh scrape.
1. Creates a safety backup before resetting.
2. Wipes all data tables.
3. Resets auto-increment sequences.
4. Seeds default vehicle types (ICE, EV).
5. Runs VACUUM to compact the file.
"""

import os
import shutil
import sqlite3
from pathlib import Path

db_path = Path("backend/brand_intelligence_module/car_scrapping_export.db")
backup_path = Path("backend/brand_intelligence_module/car_scrapping_export_backup_before_reset.db")

def reset_db():
    print(f"Target DB: {db_path.resolve()}")

    # 1. Safety backup
    if db_path.exists():
        shutil.copy2(db_path, backup_path)
        print(f"Safety backup created: {backup_path.name} ({backup_path.stat().st_size:,} bytes)")

    # 2. Connect
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = OFF;")
    cursor = conn.cursor()

    tables = [
        "variant_features",
        "features",
        "feature_categories",
        "variants",
        "car_models",
        "segments",
        "companies",
        "vehicle_types"
    ]

    print("\nWiping tables...")
    for t in tables:
        cursor.execute(f"DELETE FROM {t};")
        print(f"  -> Wiped {t}")

    # Reset sequences
    cursor.execute("DELETE FROM sqlite_sequence;")
    print("  -> Reset auto-increment counters in sqlite_sequence")

    # 3. Seed lookup data
    cursor.execute("INSERT INTO vehicle_types (vehicle_type_id, type_name) VALUES (1, 'ICE'), (2, 'EV');")
    print("  -> Seeded vehicle_types: (1, 'ICE'), (2, 'EV')")

    official_segments = [
        (1, "Sub compact SUV"),
        (2, "Compact SUV"),
        (3, "Mid SUV"),
        (4, "High SUV"),
        (5, "Mid Hatch"),
        (6, "Entry Sedan")
    ]
    cursor.executemany("INSERT INTO segments (segment_id, segment_name) VALUES (?, ?);", official_segments)
    print("  -> Seeded official segments: " + ", ".join(s[1] for s in official_segments))

    conn.commit()

    # 4. VACUUM
    print("\nRunning VACUUM...")
    cursor.execute("VACUUM;")
    conn.commit()

    # 5. Verify row counts
    print("\n=== CURRENT ROW COUNTS ===")
    for t in tables:
        cursor.execute(f"SELECT COUNT(*) FROM {t};")
        cnt = cursor.fetchone()[0]
        print(f"  {t:<22}: {cnt} rows")

    cursor.close()
    conn.close()

    print(f"\nFinal DB Size: {db_path.stat().st_size:,} bytes")
    print("DATABASE IS NOW CLEAN AND READY FOR FRESH SCRAPING!")

if __name__ == "__main__":
    reset_db()
