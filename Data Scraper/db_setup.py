import mysql.connector
from mysql.connector import errorcode

def setup_database():
    config = {
        'user': 'root',
        'password': 'mysql',
        'host': '127.0.0.1',
    }

    try:
        conn = mysql.connector.connect(**config)
        cursor = conn.cursor()
        
        # 1. Reset Database
        db_name = "car_scrapping"
        cursor.execute(f"DROP DATABASE IF EXISTS {db_name}")
        cursor.execute(f"CREATE DATABASE {db_name}")
        print(f"Database '{db_name}' created.")
        cursor.execute(f"USE {db_name}")

        # 2. COMPANIES
        cursor.execute("""
        CREATE TABLE companies (
            company_id INT AUTO_INCREMENT PRIMARY KEY,
            company_name VARCHAR(100) UNIQUE NOT NULL
        )
        """)
        print("Table 'companies' ready.")

        # 3. SEGMENTS
        cursor.execute("""
        CREATE TABLE segments (
            segment_id INT AUTO_INCREMENT PRIMARY KEY,
            segment_name VARCHAR(100) UNIQUE NOT NULL
        )
        """)
        cursor.execute("""
        INSERT INTO segments (segment_name) VALUES 
        ('Sub compact SUV'),
        ('Compact SUV'),
        ('Mid SUV'),
        ('High SUV'),
        ('Mid Hatch'),
        ('Entry Sedan')
        """)
        print("Table 'segments' ready and seeded with official segments.")

        # 4. VEHICLE_TYPES
        cursor.execute("""
        CREATE TABLE vehicle_types (
            vehicle_type_id INT AUTO_INCREMENT PRIMARY KEY,
            type_name VARCHAR(50) UNIQUE NOT NULL
        )
        """)
        print("Table 'vehicle_types' ready.")

        # 5. CAR_MODELS
        cursor.execute("""
        CREATE TABLE car_models (
            model_id INT AUTO_INCREMENT PRIMARY KEY,
            company_id INT,
            segment_id INT,
            vehicle_type_id INT,
            model_name VARCHAR(100) NOT NULL,
            UNIQUE KEY unique_model (company_id, model_name),
            FOREIGN KEY (company_id) REFERENCES companies(company_id),
            FOREIGN KEY (segment_id) REFERENCES segments(segment_id),
            FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(vehicle_type_id)
        )
        """)
        print("Table 'car_models' ready.")

        # 6. VARIANTS
        cursor.execute("""
        CREATE TABLE variants (
            variant_id INT AUTO_INCREMENT PRIMARY KEY,
            model_id INT,
            variant_name VARCHAR(255) NOT NULL,
            price_lakhs DECIMAL(10, 2),
            variant_tag VARCHAR(255),
            UNIQUE KEY unique_variant (model_id, variant_name),
            FOREIGN KEY (model_id) REFERENCES car_models(model_id) ON DELETE CASCADE
        )
        """)
        print("Table 'variants' ready.")

        # 7. FEATURE_CATEGORIES
        cursor.execute("""
        CREATE TABLE feature_categories (
            category_id INT AUTO_INCREMENT PRIMARY KEY,
            category_name VARCHAR(100) UNIQUE NOT NULL
        )
        """)
        print("Table 'feature_categories' ready.")

        # 8. FEATURES
        cursor.execute("""
        CREATE TABLE features (
            feature_id INT AUTO_INCREMENT PRIMARY KEY,
            category_id INT,
            feature_name VARCHAR(255) NOT NULL,
            UNIQUE KEY unique_feature (category_id, feature_name),
            FOREIGN KEY (category_id) REFERENCES feature_categories(category_id)
        )
        """)
        print("Table 'features' ready.")

        # 9. VARIANT_FEATURES (Junction Table)
        cursor.execute("""
        CREATE TABLE variant_features (
            variant_id INT,
            feature_id INT,
            feature_value TEXT,
            PRIMARY KEY (variant_id, feature_id),
            FOREIGN KEY (variant_id) REFERENCES variants(variant_id) ON DELETE CASCADE,
            FOREIGN KEY (feature_id) REFERENCES features(feature_id) ON DELETE CASCADE
        )
        """)
        print("Table 'variant_features' ready.")

        # ---------------------------------------------------------
        # PRE-POPULATE LOOKUP TABLES
        # ---------------------------------------------------------
        
        # Vehicle Types
        cursor.executemany(
            "INSERT INTO vehicle_types (type_name) VALUES (%s)",
            [('ICE',), ('EV',)]
        )

        # Segments (from images)
        # segments_list = [
        #     'Mid-Size SUV (3-Row)', 'Premium Hatchback', 'Sub-Compact Sedan', 
        #     'Sub-Compact SUV', 'Compact Hatchback', 'Premium Mid-Size SUV', 
        #     'Compact SUV', 'Micro SUV', 'Sub-Compact Crossover', 'Mid-Size SUV', 
        #     'Mid SUV', 'Sub-compact Hatchback', 'Mid Hatch', 'High SUV', 'Entry Sedan'
        # ]
        # cursor.executemany(
        #     "INSERT INTO segments (segment_name) VALUES (%s)",
        #     [(s,) for s in segments_list]
        # )

        conn.commit()
        print("\nDatabase Setup complete with 4NF Structure and Lookup Data!")
        
        cursor.close()
        conn.close()
        
    except mysql.connector.Error as err:
        print(f"Error: {err}")

if __name__ == "__main__":
    setup_database()
