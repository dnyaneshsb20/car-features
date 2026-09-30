"""
DATABASE SEGMENT DEDUPLICATION & MIGRATION SCRIPT
=================================================
Scans the SQLite database, detects all duplicate or variation segment rows
(such as 'Mid-Size SUV' vs 'Midsize SUV'), re-points all affected car models
to the canonical segment ID, and removes redundant rows.
"""

import sys
import sqlite3
from pathlib import Path
from segment_normalizer import normalize_segment, get_clean_segment_key

_possible_db_paths = [
    Path(__file__).resolve().parent.parent / "backend" / "brand_intelligence_module" / "car_scrapping_export.db",
    Path(__file__).resolve().parent.parent / "backend" / "car_scrapping_export.db"
]
DB_PATH = next((p for p in _possible_db_paths if p.exists()), _possible_db_paths[0])


def deduplicate_segments(db_path: Path = DB_PATH):
    print(f"Connecting to database: {db_path}")
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA foreign_keys = ON;")
    cursor = conn.cursor()

    try:
        cursor.execute("SELECT segment_id, segment_name FROM segments ORDER BY segment_id")
        rows = cursor.fetchall()
        print(f"Found {len(rows)} segments in DB before cleanup.")

        # Group by invariant clean key
        grouped = {}
        for s_id, s_name in rows:
            clean_k = get_clean_segment_key(s_name)
            if clean_k not in grouped:
                grouped[clean_k] = []
            grouped[clean_k].append((s_id, s_name))

        merges_performed = 0
        renames_performed = 0

        for clean_k, seg_list in grouped.items():
            canonical_name = normalize_segment(seg_list[0][1])

            # Determine master ID: prefer one that already matches canonical_name, else lowest ID
            master_tuple = next((t for t in seg_list if t[1] == canonical_name), seg_list[0])
            master_id, current_master_name = master_tuple

            # If master name isn't canonical, rename it
            if current_master_name != canonical_name:
                print(f"  [RENAME] Segment ID {master_id}: '{current_master_name}' -> '{canonical_name}'")
                cursor.execute("UPDATE segments SET segment_name = ? WHERE segment_id = ?", (canonical_name, master_id))
                renames_performed += 1

            # If multiple rows share this clean key, merge them
            duplicates = [t for t in seg_list if t[0] != master_id]
            for dup_id, dup_name in duplicates:
                print(f"  [MERGE] Merging duplicate Segment ID {dup_id} ('{dup_name}') into Master ID {master_id} ('{canonical_name}')...")
                
                # Check models under duplicate segment
                cursor.execute("SELECT model_id, model_name FROM car_models WHERE segment_id = ?", (dup_id,))
                affected_models = cursor.fetchall()
                for m_id, m_name in affected_models:
                    print(f"    -> Re-pointing car model '{m_name}' (ID {m_id}) to segment ID {master_id}")

                # Update car_models to reference master_id
                cursor.execute("UPDATE car_models SET segment_id = ? WHERE segment_id = ?", (master_id, dup_id))
                
                # Delete duplicate segment row
                cursor.execute("DELETE FROM segments WHERE segment_id = ?", (dup_id,))
                merges_performed += 1

        conn.commit()
        print("\nCleanup completed successfully!")
        print(f"Total merges: {merges_performed}")
        print(f"Total renames: {renames_performed}")

        # Verification display
        print("\n=== CURRENT SEGMENTS AFTER CLEANUP ===")
        cursor.execute("""
            SELECT s.segment_id, s.segment_name, COUNT(m.model_id) as car_count
            FROM segments s
            LEFT JOIN car_models m ON s.segment_id = m.segment_id
            GROUP BY s.segment_id, s.segment_name
            ORDER BY s.segment_name
        """)
        for r in cursor.fetchall():
            print(f"  ID {r[0]:<5} | {r[1]:<25} | Cars: {r[2]}")

    except Exception as e:
        conn.rollback()
        print(f"Error during deduplication: {e}")
        raise e
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    deduplicate_segments()
