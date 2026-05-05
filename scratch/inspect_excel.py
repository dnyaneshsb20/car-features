import pandas as pd
import sys

file_path = "backend/Variant_Features_ICE.xlsx"
try:
    # Set output to utf-8
    sys.stdout.reconfigure(encoding='utf-8')
    
    sheets = pd.read_excel(file_path, sheet_name=None)
    print(f"Sheets: {list(sheets.keys())}")
    for name, df in sheets.items():
        print(f"\nSheet: {name}")
        print(f"Shape: {df.shape}")
        
        # Look for 'Model Name'
        model_name_rows = []
        for i, row in df.iterrows():
            if any(str(val).strip().lower() == "model name" for val in row.values):
                model_name_rows.append(i)
        
        print(f"Rows containing 'Model Name': {model_name_rows}")
        
        # Print a few rows around the first match
        if model_name_rows:
            start = max(0, model_name_rows[0] - 2)
            end = model_name_rows[0] + 5
            print(f"Preview around row {model_name_rows[0]}:")
            print(df.iloc[start:end, :5].to_string())
            
        # Check total unique features if possible
        if "Feature" in df.columns:
            print(f"Total unique features in column 'Feature': {df['Feature'].nunique()}")
        else:
            # Maybe 'Feature' is in a different column?
            for col in df.columns:
                if "feature" in str(col).lower():
                    print(f"Total unique features in column '{col}': {df[col].nunique()}")
                    break

except Exception as e:
    import traceback
    traceback.print_exc()
