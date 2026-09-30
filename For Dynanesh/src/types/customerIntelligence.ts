export enum CustomerPersona {
  VERIFIED_OWNER = "Verified Owner",
  PRODUCT_EVALUATOR = "Product Evaluator",
  COMPETITOR_OWNER = "Competitor Owner",
  GENERAL_ENTHUSIAST = "General Enthusiast"
}
 
export interface VerbatimMetadata {
  source_platform: "YouTube" | "Team-BHP" | "Reddit" | "Google Reviews";
  exact_url: string;
  accessibility_exception_reason?: string;
  timestamp: string; // ISO format or date string
}
 
export interface Verbatim {
  id: string;
  text: string;
  sentiment: "positive" | "neutral" | "mixed" | "negative";
  metadata: VerbatimMetadata;
}
 
export interface SentimentSplit {
  positive: number; // percentage
  neutral: number; // percentage
  mixed: number; // percentage
  negative: number; // percentage
}
 
export interface TaxonomyNode {
  level1: string; // Core Category (e.g., Performance, Comfort)
  level2: string; // Sub-Category (e.g., Engine, NVH, Cabin Space)
  level3: string; // Specific Component/Feature (e.g., Turbocharger, Clunking Noise)
  level4: string; // Root Problem/Driver (e.g., Turbo lag below 1500 RPM)
  level5: string; // Customer Sentiment & Business Impact (e.g., High Rejection Factor, Switch to Baleno)
  sentimentSplit: SentimentSplit;
  verbatims: Verbatim[];
}
 
export interface CategorySummary {
  name: string; // L1 Category Name
  sentimentSplit: SentimentSplit;
  volume: number; // post volume
  attributes: string[]; // e.g. ["Overall Design", "Material"]
  subCategories: {
    name: string; // L2 Sub-Category Name
    sentimentSplit: SentimentSplit;
    components: {
      name: string; // L3 Component Name
      sentimentSplit: SentimentSplit;
      drivers: TaxonomyNode[]; // Levels 4 & 5
    }[];
  }[];
}
 
export interface SourceMetric {
  platform: string;
  percentage: number;
  postCount: number;
  sentimentSplit: SentimentSplit;
  engagementIndex: number; // 0.0 to 1.0 (Mavenmagnet Consumer Engagement Index)
}
 
export interface CompetitorSentiment {
  brandName: string;
  sentimentSplit: SentimentSplit;
  engagementIndex: number;
}
 
export interface BrandImageryMappingPoint {
  brandName: string;
  driverName: string;
  score: number; // from -3 to +3
}
 
export interface BubblePoint {
  driverName: string;
  sentimentIndex: number; // Positivity of the insight space vs Category (-100 to 100)
  buzzVolumeIndex: number; // Buzz volume / Relative importance (0 to 100)
  engagementLevel: "Stronger" | "At Par" | "Weaker"; // Category engagement
}
 
export interface AuraWord {
  word: string;
  impact: "high" | "low";
  sentiment: "positive" | "neutral" | "mixed" | "negative";
  volume: number;
  verbatims: string[];
}
 
export interface TriangulationPoint {
  driverName: string;
  conversations: number; // 0 to 100 index
  primarySentiment: "positive" | "neutral" | "mixed" | "negative";
}
 
export interface TemporalTriggerPoint {
  date: string;
  title: string;
  description: string;
  sentimentShift: string; // e.g. "Negative NVH spike (+15%)" or "Positive DCA adoption (+25%)"
  locationCluster?: string; // e.g. "Mumbai & Pune batch"
}
 
export interface ActionableRecommendation {
  id: string;
  actionItem: string; // Explicit mechanical/digital/process adjustment
  targetCompetitor: string; // Benchmark vehicle driving this need
  groundingEvidence: {
    taxonomyL4_L5: string; // Linked taxonomy drivers
    sampleVerbatims: {
      text: string;
      source: string;
      timestamp: string;
    }[];
  };
}
 
export interface MavenmagnetDashboardData {
  mavenmagnet_dashboard_mapping: {
    geography: string;
    lastUpdatedDate: string;
    category: string;
    postsAggregated: string;
    platformDistribution: { platform: string; percentage: number }[];
    dataCleansing: {
      ingestedRaw: number;
      noisePurged: number;
      refinedCorpus: number;
      purgedPercent: number;
    };
  };
  source_segregated_analysis: SourceMetric[];
  five_level_drilldown: CategorySummary[];
  persona_metrics: {
    persona: CustomerPersona;
    percentage: number; // percentage of total feedback
    sentimentSplit: SentimentSplit;
    topDrivers: { driverName: string; positiveRatio: number }[];
  }[];
  temporal_triggers: {
    preNewAltroz: {
      dateRange: string;
      sentimentSplit: SentimentSplit;
      primaryDrivers: string[];
    };
    postNewAltroz: {
      dateRange: string;
      sentimentSplit: SentimentSplit;
      primaryDrivers: string[];
    };
    triggers: TemporalTriggerPoint[];
  };
  category_progression: {
    months: string[];
    drivers: {
      name: string;
      positive: number[];
      negative: number[];
      neutral: number[];
      total_count: number[];
      positive_count: number[];
      negative_count: number[];
      neutral_count: number[];
    }[];
  };
  actionable_recommendations: ActionableRecommendation[];
  competitor_benchmarks?: CompetitorSentiment[];
  brand_imagery_mapping?: BrandImageryMappingPoint[];
  brand_attribute_map?: BubblePoint[];
  brand_aura?: AuraWord[];
  triangulation?: TriangulationPoint[];
}