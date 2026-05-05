import pandas as pd
import sys

file_path = "backend/Variant_Features_ICE.xlsx"
try:
    sys.stdout.reconfigure(encoding='utf-8')
    df = pd.read_excel(file_path, sheet_name="TATA")
    print(df.iloc[15:30, :5].to_string())
except Exception as e:
    print(f"Error: {e}")
