/* ================= FLAT DATA STRUCTURE ================= */

export interface MarketingFlat {
  "Region": string
  "City": string
  "Area": string
  "OEM": string
  "Dealer Name": string
  "Model Name": string
  "Year": string
  "Month": string
  "Date Range": string
  "Consumer Offer"?: string | null
  "Exchange Bonus"?: string | null
  "Scrappage"?: string | null
  "Corporate"?: string | null
  "Loyalty Bonus"?: string | null
  "Other Offers"?: string | null
  "Monetary Value": string
  "Rational": string
  "Source Link"?: string
  "Value Proposition"?: string | null
  "Branding Type"?: string | null
  "Branding Methodology"?: string | null
  "Tata Competitor": string | null
}

/* ================= MARKETING BREAKDOWN ================= */

export interface MarketingBreakdown {
  consumer_offer?: string | null
  exchange_bonus?: string | null
  scrappage?: string | null
  corporate?: string | null
  loyalty_bonus?: string | null
  other_offers?: string | null
}

/* ================= EXHAUSTIVE MATRIX ROW ================= */

export interface MarketingRow {
  oem: string
  model: string
  price_range?: string
  dealer: string
  area: string
  period: string
  offer: string
  reason: string
  source?: string
  value_proposition?: string | null
  branding_type?: string | null
  branding_methodology?: string | null
  offer_breakdown?: MarketingBreakdown | null
}

/* ================= COMPARATIVE MATRIX ROW ================= */

export interface MarketingComparisonRow {
  tmlModel: string
  competitorModel: string
  competitiorOem: string
  tmlMaxOffer: string | null
  competitorMaxOffer: string | null
  tmlDealerName: string | null
  competitorDealerName: string | null
  competitorArea: string | null
  competitorCity: string | null
  competitorSource: string | null
  period: string
  area: string
  tmlDealers: MarketingFlat[]
  competitorDealers: MarketingFlat[]
  competitorValueProposition?: string | null
  competitorReason?: string | null
  competitorBrandingType?: string | null
  competitorBrandingMethodology?: string | null
  /** true only for the synthetic Tata header row */
  isTataRow?: boolean
}
