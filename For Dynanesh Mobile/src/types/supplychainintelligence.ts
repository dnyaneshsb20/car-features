export interface NewsSource {
  source_name: string;
  news_primary_url: string;
}

export interface SupplyChainNewsItem {
  news_id: number; // news_id
  news_title: string; // news_title
  news_summary: string; // news_summary
  published_date: string; // published_date
  importance_score: number; // importance_score
  risk_category: string[]; // risk_category
  matched_raw_materials: string[]; // matched_raw_materials
  matched_energy_sources: string[]; // matched_energy_sources
  matched_norm_materials: string[]; // matched_norm_materials
  matched_vendor_descs: string[]; // matched_vendor_descs
  matched_vendor_ids: string[]; // matched_vendor_ids
  matched_locations: string[]; // matched_locations
  affected_norm_materials: string[]; // affected_norm_materials
  affected_material_ids: string[]; // affected_material_ids
  affected_vendor_ids: string[]; // affected_vendor_ids
  material_id_count: number; // material_id_count
  suggestions: string[];
  executive_brief: string; // executive_brief
  primary_source: NewsSource; // primary_source
  other_sources?: NewsSource[]; // other_sources
}

// ── Supply Chain News Feed Params ─────────────────────────────────────────────
export interface SupplyChainNewsFeedParams {
  start_date: string;
  end_date: string;
  matched_raw_materials?: string[];
  matched_energy_sources?: string[];
  matched_locations?: string[];
  keyword?: string;
  limit?: number;
  offset?: number;
}

export interface SupplyChainNewsItemRaw {
  news_id: number;
  news_title: string;
  published_date: string;
  news_summary?: string;
  executive_brief?: string;
  importance_score: number;
  risk_category: string[];
  matched_raw_materials: string[];
  matched_energy_sources: string[];
  matched_vendor_descs: string[];
  matched_locations: string[];
  matched_norm_materials: string[];
  affected_norm_materials: string[];
  affected_materials: string[];
  affected_vendors: string[];
  material_id_count: number;
  primary_source: { source_name: string; news_primary_url: string } | null;
  other_sources: { source_name: string; news_primary_url: string }[];
  suggestions: string[];
}