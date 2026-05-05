import pandas as pd
import sys

file_path = "backend/Variant_Features_ICE.xlsx"
try:
    sys.stdout.reconfigure(encoding='utf-8')
    df = pd.read_excel(file_path, sheet_name="SKODA")
    print(df.head(10).to_string())
    print("\nUnique Model Names in column 'Model Name':")
    if "Model Name" in df.columns:
        print(df["Model Name"].dropna().unique())
    else:
        print("Model Name column not found")
except Exception as e:
    print(f"Error: {e}")
