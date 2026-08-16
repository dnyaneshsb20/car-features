export interface RiskEvent {
  id: string;
  title: string;
  description: string;
  categories: string[];
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: string;
  source: string;
  location: string;
  newsUrl?: string;
  primarySource?: { source_name: string; source_url?: string } | null;
  otherSources?: Array<{ source_name: string; source_url?: string }>;
  suggestions?: string[];
  kpisImpacted?: string[];
  qna?: Array<{ question: string; answer: string }>;
  competitors?: Array<{ competitor_name: string }>;
  suppliers: any[];
}

export interface OpportunityEvent {
  id: string;
  title: string;
  description: string;
  categories: string[];
  potential: 'fair' | 'good' | 'excellent' | 'outstanding';
  timestamp: string;
  source: string;
  location: string;
  newsUrl?: string;
  primarySource?: { source_name: string; source_url?: string } | null;
  otherSources?: Array<{ source_name: string; source_url?: string }>;
  suggestions?: string[];
  kpisImpacted?: string[];
  qna?: Array<{ question: string; answer: string }>;
  competitors?: Array<{ competitor_name: string }>;
  suppliers: any[];
}

export interface Article {
  id: string;
  title: string;
  content: string;
  source: string;
  published_at: string;
  url: string;
  analysis?: {
    risk_level: 'low' | 'medium' | 'high' | 'critical';
    risk_score: number;
    categories: string[];
    summary: string;
  };
}

export interface CountAndScoreParams {
  start_date: string; // YYYY-MM-DD format
  end_date: string;   // YYYY-MM-DD format
}

export interface SeverityCount {
  severity: string;
  news_count: number;
  avg_score: number;
}

export interface CountAndScoreResponse {
  risk: {
    counts: SeverityCount[];
    risk_avg_score: number;
  };
  opportunity: {
    counts: SeverityCount[];
    opportunity_avg_score: number;
  };
}

export interface RiskTrendsParams {
  start_date: string; // YYYY-MM-DD format
  end_date: string;   // YYYY-MM-DD format
}

export interface SubcategoryTrend {
  news_count: number;
  critical_or_excellent_count: number; // ✅ Updated field name
  avg_score: number;
}

export interface CategoryTrend {
  total_news_count: number;
  critical_or_excellent_count: number; // ✅ Updated field name
  avg_score: number;
  subcategories: {
    [subcategoryName: string]: SubcategoryTrend; // ✅ Changed from array to object
  };
}

export interface RiskTrendsResponse {
  risk: {
    [categoryName: string]: CategoryTrend;
  };
  opportunity: {
    [categoryName: string]: CategoryTrend;
  };
}

// ============================================
// NEW: News Feed API Types
// ============================================

// export interface NewsFeedParams {
//   start_date: string; // YYYY-MM-DD format
//   end_date: string;   // YYYY-MM-DD format
// }

export interface NewsFeedParams {
  start_date: string;
  end_date: string;
  intel_type?: 'risk' | 'opportunity';
  limit?: number;
  offset?: number;
  severity?: string[];
  category?: string[];       // NEW
  competitor?: string[];     // NEW
  supplier?: string[];       // NEW
  keyword?: string;          // NEW
}

export interface NewsItemAPI {
  news_id: number;
  news_title: string;
  news_summary: string;
  severity: string; // "Critical", "High", "Medium", "Low" for risk | "Outstanding", "Excellent", "Good", "Fair" for opportunity
  news_url: string;
  published_date: string; // YYYY-MM-DD
  primary_source: {
    source_id: number;
    source_name: string;
  };
  categories: Array<{
    category_name: string;
    subcategory_name: string;
  }>;
  suggestions: string[];
  qna: Array<{
    question: string;
    answer: string;
  }>;
  other_sources: Array<{
    source_name: string;
    source_url: string;
  }>;
  kpis: Array<{
    kpi_id: number;
    kpi_name: string;
  }>;
}

export interface NewsFeedResponse {
  total_count: number;
  data: {
    risk: NewsItemAPI[];
    opportunity: NewsItemAPI[];
  };
}
