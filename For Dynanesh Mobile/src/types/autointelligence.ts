export type InsightKey = 
  | 'key_insights'
  | 'trends'
  | 'competitive'
  | 'market_opportunity'
  | 'product_intelligence'
  | 'customer_intelligence'
  | 'recommendations';

export interface TagInfo {
  label: string;
  colorClass: string;
  bulletClass: string;
}

export interface AutoIntelligenceInsightsPanelProps {
  label: string;
  tagInfo: TagInfo;
  items: string[];
  total: number;
  sourceCount: number;
}
