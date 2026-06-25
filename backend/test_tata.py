import MinimumPriceFeature as m

conn = m.get_db_connection()
c = conn.cursor(dictionary=True)
c.execute("""
    SELECT c.company_name, vf.feature_value 
    FROM variant_features vf 
    JOIN features f ON vf.feature_id = f.feature_id 
    JOIN feature_categories fc ON f.category_id = fc.category_id 
    JOIN variants v ON vf.variant_id = v.variant_id 
    JOIN car_models cm ON v.model_id = cm.model_id 
    JOIN companies c ON cm.company_id = c.company_id 
    WHERE fc.category_name = 'Comfort & Convenience' 
    AND f.feature_name = 'Drive Mode Types'
""")
rows = c.fetchall()

print("Companies with 'city | eco | sport' normalized:")
res = {row['company_name']: row['feature_value'] for row in rows if m.normalize_value(row['feature_value']) == 'city | eco | sport'}
for k, v in res.items():
    print(f"{k}: {v}")

print("\nCompanies with 'eco | normal | sport' normalized:")
res2 = {row['company_name']: row['feature_value'] for row in rows if m.normalize_value(row['feature_value']) == 'eco | normal | sport'}
for k, v in res2.items():
    print(f"{k}: {v}")

c.close()
conn.close()
