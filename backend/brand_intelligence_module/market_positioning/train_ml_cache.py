"""
ML Model Pre-Trainer & DB Cache Writer (train_ml_cache.py)
----------------------------------------------------------
Runs the ML training (Lasso & KMeans) once offline and saves the learned
parameters (weights, dedup clusters, buyer segment definitions) as JSON
into the 'ml_model_artifacts' table in car_scrapping_export.db.
"""
import os
import sys
import json
import sqlite3
import time

module_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.append(module_dir)

from MarketPositioning import CarComparatorBackend
try:
    from .ml_scoring import MLScoringEngine
except (ImportError, ValueError):
    from ml_scoring import MLScoringEngine
try:
    from .db import DB_PATH
except (ImportError, ValueError):
    import os
    DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'car_scrapping_export.db')

def serialize_engine(ml_engine: MLScoringEngine) -> dict:
    """Extract and serialize all parameters needed by MLScoringEngine at runtime."""
    # 1. Feature weights
    weights_data = [
        {"category": cat, "feature": feat, "weight": float(w)}
        for (cat, feat), w in ml_engine._feat_weights.items()
    ]

    # 2. Dedup groups and clusters
    dedup_cluster_data = [
        {"category": cat, "feature": feat, "cluster_id": int(cid)}
        for (cat, feat), cid in ml_engine._dedup_cluster.items()
    ]
    dedup_groups_data = {
        str(cid): [{"category": cat, "feature": feat} for cat, feat in members]
        for cid, members in ml_engine._dedup_groups.items()
    }

    # 3. Buyer segments
    buyer_segments_data = {
        "n_segments": int(ml_engine._n_segments),
        "feat_index": [list(item) for item in ml_engine._feat_index],
        "scaler_mean": ml_engine._seg_scaler.mean_.tolist(),
        "scaler_scale": ml_engine._seg_scaler.scale_.tolist(),
        "km_cluster_centers": ml_engine._km.cluster_centers_.tolist(),
        "centroids": ml_engine._centroids.tolist(),
        "seg_labels_text": {str(k): v for k, v in ml_engine._seg_labels_text.items()},
    }

    return {
        "weights": weights_data,
        "dedup_cluster": dedup_cluster_data,
        "dedup_groups": dedup_groups_data,
        "buyer_segments": buyer_segments_data,
    }

def setup_db_table(conn: sqlite3.Connection):
    """Create the ml_model_artifacts table if it doesn't already exist."""
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ml_model_artifacts (
            vehicle_type TEXT NOT NULL,
            artifact_type TEXT NOT NULL,
            payload TEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (vehicle_type, artifact_type)
        )
    """)
    conn.commit()

def save_artifact(conn: sqlite3.Connection, vehicle_type: str, artifact_type: str, data: object):
    """Save an artifact as JSON in ml_model_artifacts table."""
    cursor = conn.cursor()
    payload_json = json.dumps(data)
    cursor.execute("""
        INSERT INTO ml_model_artifacts (vehicle_type, artifact_type, payload, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(vehicle_type, artifact_type) DO UPDATE SET
            payload = excluded.payload,
            updated_at = CURRENT_TIMESTAMP
    """, (vehicle_type, artifact_type, payload_json))
    conn.commit()

def run_trainer():
    print(f"Opening database: {DB_PATH}")
    conn = sqlite3.connect(DB_PATH)
    setup_db_table(conn)

    for vtype in ["ICE", "EV"]:
        print(f"\n==========================================")
        print(f"Training and saving ML artifacts for: {vtype}")
        print(f"==========================================")
        t0 = time.time()
        api = CarComparatorBackend(vtype)
        ml_engine = MLScoringEngine(api)

        serialized = serialize_engine(ml_engine)
        
        # Save weights
        save_artifact(conn, vtype, "weights", serialized["weights"])
        print(f"  -> Saved {len(serialized['weights'])} feature weights to DB.")

        # Save dedup clusters
        dedup_payload = {
            "clusters": serialized["dedup_cluster"],
            "groups": serialized["dedup_groups"]
        }
        save_artifact(conn, vtype, "dedup", dedup_payload)
        print(f"  -> Saved dedup clusters to DB.")

        # Save buyer segments
        save_artifact(conn, vtype, "buyer_segments", serialized["buyer_segments"])
        print(f"  -> Saved buyer segments and clusters to DB.")

        print(f"  Completed {vtype} in {time.time()-t0:.2f}s.")

    # Verification: Read back from DB
    cursor = conn.cursor()
    cursor.execute("SELECT vehicle_type, artifact_type, LENGTH(payload), updated_at FROM ml_model_artifacts")
    rows = cursor.fetchall()
    print("\n--- DB VERIFICATION (ml_model_artifacts table) ---")
    for r in rows:
        print(f"Vehicle: {r[0]:<5} | Artifact: {r[1]:<15} | Size: {r[2]:>6} bytes | Saved at: {r[3]}")

    conn.close()
    print("\n[SUCCESS] All ML artifacts precomputed and stored in database.")

if __name__ == "__main__":
    run_trainer()
