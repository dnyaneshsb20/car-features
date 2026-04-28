import pandas as pd
import sys

# Ensure utf-8 output
sys.stdout.reconfigure(encoding='utf-8')

xls = pd.ExcelFile("Variant_Features_ICE.xlsx")
for sheet_name in xls.sheet_names:
    raw_df = pd.read_excel(xls, sheet_name=sheet_name, header=None)
    header_rows = raw_df[raw_df[0] == "Model Name"].index.tolist()
    for i in range(len(header_rows)):
        start = header_rows[i]
        end = header_rows[i+1] if i+1 < len(header_rows) else len(raw_df)
        df = raw_df.iloc[start:end].reset_index(drop=True)
        df.columns = df.iloc[0]
        df = df[1:]
        df = df.loc[:, ~df.columns.astype(str).str.contains("^Unnamed")]
        df = df.dropna(how="all")
        if not df.empty and df.iloc[0]["Model Name"]:
            model_name = str(df.iloc[0]["Model Name"]).strip()
            if "tigor" in model_name.lower():
                print(f"=== Found Tigor block in {sheet_name} ===")
                if "Feature Category" in df.columns:
                    df["Feature Category"] = df["Feature Category"].ffill()
                
                # Find price row
                price_row = df[df["Feature Category"] == "PRICE"]
                print("Price Row:")
                print(price_row.to_string())
                
                # Find all unique categories
                print("Categories:", df["Feature Category"].unique())
                
                # Print sample of some feature rows
                print("First 20 feature rows:")
                print(df.head(20).to_string())
