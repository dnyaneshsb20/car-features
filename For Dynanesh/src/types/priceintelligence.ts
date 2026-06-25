export interface FlatRow {
  Zone: string;
  Region: string;
  Manufacturer: string;
  Model: string;
  Segment?: string;
  Fuel?: string | null;
  Transmission?: string;
  "TML Product Compared"?: string;
  "Delivery Period"?: string | null;
  "Consumer Offer (A)"?: number | null;
  "Exchange Bonus (B)"?: number | null;
  "Corp./Gov./Professionals/Ref. Cust. (C)"?: number | null;
  "Loyalty Bonus (D)"?: number | string | null;
  "Other Offers (E)"?: number | Record<string, number | string> | null;
  "Total Benefit Upto (A+B+C+D+E)"?: number | null; 
  "Monthly Total Offer"?: number | null;             
  "Diff"?: number | null;
  "Remarks"?: string | null;
  "Offer Month & Year"?: string | null; 
  "Manufacturing Year"?: number | null; 
}

export interface PriceComparisonRow {
  tmlModel: string;
  competitorModel: string;
  competitiorOem: string | null;
  tmlMaxOffer: string | null;        
  competitorMaxOffer: string | null;
  tmlDealerName?: string | null;
  competitorDealerName?: string | null;
  competitorArea?: string | null;    
  competitorFuel?: string | null
  competitorCity?: string | null;    
  competitorSource?: string | null;
  period?: string | null;
  tmlRows: FlatRow[];                
  competitorRows: FlatRow[];         
}
