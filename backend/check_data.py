import pandas as pd
import openpyxl

try:
    print("--- Car_Segments.xlsx (Segments_EV) ---")
    df = pd.read_excel("Car_Segments.xlsx", sheet_name="Segments_EV")
    print(df)
except Exception as e:
    print(f"Error reading Segments_EV: {e}")

try:
    print("\n--- Variant_Features_EV.xlsx Sheet Names ---")
    wb = openpyxl.load_workbook("Variant_Features_EV.xlsx", read_only=True)
    print(wb.sheetnames)
    wb.close()
except Exception as e:
    print(f"Error reading Variant_Features_EV: {e}")
