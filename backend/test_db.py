import mysql.connector

try:
    conn = mysql.connector.connect(user='root', password='mysql', host='127.0.0.1', port=3306, database='car_scrapping')
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
    SELECT m.model_name, v.variant_name, f.feature_name, vf.feature_value 
    FROM variant_features vf 
    JOIN variants v ON vf.variant_id = v.variant_id 
    JOIN car_models m ON v.model_id = m.model_id 
    JOIN features f ON vf.feature_id = f.feature_id 
    WHERE vf.feature_value LIKE '%pack%' OR vf.feature_value = 'p' OR vf.feature_value = 'P'
    LIMIT 20
    """)
    results = cursor.fetchall()
    if results:
        for r in results:
            print(f"{r['model_name']} - {r['variant_name']} - {r['feature_name']}: {r['feature_value']}")
    else:
        print("No package features found in DB.")
except Exception as e:
    print(f"Error: {e}")
