import MinimumPriceFeature as m

conn = m.get_db_connection()
c = conn.cursor(dictionary=True)
c.execute("""
    SELECT DISTINCT vf.feature_value 
    FROM variant_features vf 
    JOIN features f ON vf.feature_id = f.feature_id 
    JOIN feature_categories fc ON f.category_id = fc.category_id 
    JOIN variants v ON vf.variant_id = v.variant_id 
    JOIN car_models cm ON v.model_id = cm.model_id 
    JOIN companies c ON cm.company_id = c.company_id 
    WHERE fc.category_name = 'Comfort & Convenience' 
    AND f.feature_name = 'Drive Mode Types' 
    AND c.company_name = 'TOYOTA'
""")
rows = c.fetchall()
print("Toyota Drive Modes:")
for r in rows:
    print(f"RAW: '{r['feature_value']}' -> NORM: '{m.normalize_value(r['feature_value'])}'")

c.close()
conn.close()
