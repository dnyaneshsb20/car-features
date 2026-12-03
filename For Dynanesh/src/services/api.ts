import type { UserRole } from "../store/userSlice";
import type { SupplyChainNewsFeedParams, SupplyChainNewsItemRaw } from "../types/supplychainintelligence";
import type { 
  CountAndScoreParams, 
  CountAndScoreResponse, 
  RiskTrendsParams, 
  RiskTrendsResponse,
  NewsFeedParams,
  RiskEvent,
  OpportunityEvent
} from "../types/types";

const API_BASE_URL = "https://tml-az-dev-cv-ori-be-app.azurewebsites.net";



class APIService {
  // ── Abort controllers — one per intel_type ─────────────────────────────────
  private newsFeedControllers: Record<string, AbortController> = {};

  //Get count and average risk/opportunity score
  async getBarSummary(params: CountAndScoreParams): Promise<CountAndScoreResponse> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/bar_summary?start_date=${params.start_date}&end_date=${params.end_date}`
      );
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Error fetching count and score:', error);
      throw error;
    }
  }

  //Get risk trends analytics data
  async getRiskTrends(params: RiskTrendsParams): Promise<RiskTrendsResponse> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/risk-trends-analytics?start_date=${params.start_date}&end_date=${params.end_date}`
      );
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Error fetching risk trends:', error);
      throw error;
    }
  }
  
  //Get news feed for risk and opportunity
  async getNewsFeed(params: NewsFeedParams): Promise<{
    risk?: { total_count: number; data: RiskEvent[] };
    opportunity?: { total_count: number; data: OpportunityEvent[] };
  }> {
    // ── Abort any in-flight request for this intel_type ─────────────────────
    const key = params.intel_type ?? 'all';
    if (this.newsFeedControllers[key]) {
      this.newsFeedControllers[key].abort();
    }
    const controller = new AbortController();
    this.newsFeedControllers[key] = controller;

    try {
      const body: Record<string, any> = {
        start_date: params.start_date,
        end_date: params.end_date,
        limit: params.limit ?? 50,
        offset: params.offset ?? 0,
      };

      if (params.intel_type) body.intel_type = [params.intel_type];
      if (params.severity && Array.isArray(params.severity) && params.severity.length > 0) {
        body.severity = params.severity.map(
          sev => sev.charAt(0).toUpperCase() + sev.slice(1).toLowerCase()
        );
      }
      if (params.category && Array.isArray(params.category) && params.category.length > 0) body.category = params.category;
      if (params.competitor && Array.isArray(params.competitor) && params.competitor.length > 0) body.competitor = params.competitor;
      if (params.supplier && Array.isArray(params.supplier) && params.supplier.length > 0) body.supplier = params.supplier;
      if (params.keyword && params.keyword.trim()) body.keyword = params.keyword.trim();

      const response = await fetch(`${API_BASE_URL}/news-feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        // ✅ THROW instead of returning empty — lets EventsPanel set error state
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      delete this.newsFeedControllers[key];

      if (params.intel_type === 'risk') return { risk: data.risk || { total_count: 0, data: [] } };
      else if (params.intel_type === 'opportunity') return { opportunity: data.opportunity || { total_count: 0, data: [] } };

      return {
        risk: data.risk || { total_count: 0, data: [] },
        opportunity: data.opportunity || { total_count: 0, data: [] },
      };
    } catch (error: any) {
      // ✅ Abort is silent — caller checks for undefined
      if (error?.name === 'AbortError') {
        return params.intel_type === 'risk'
          ? { risk: undefined }
          : params.intel_type === 'opportunity'
          ? { opportunity: undefined }
          : {};
      }
      // ✅ Re-throw all real errors so EventsPanel can catch and set error state
      throw error;
    }
  }

  // ── Supply Chain News Feed ─────────────────────────────────────────────────
  async getSupplyChainNewsFeed(params: SupplyChainNewsFeedParams): Promise<{
    total_count: number;
    data: SupplyChainNewsItemRaw[];
  } | null> {
    const key = 'supply-chain';
    if (this.newsFeedControllers[key]) {
      this.newsFeedControllers[key].abort();
    }
    const controller = new AbortController();
    this.newsFeedControllers[key] = controller;

    try {
      const body: Record<string, any> = {
        start_date: params.start_date,
        end_date: params.end_date,
        limit: params.limit ?? 50,
        offset: params.offset ?? 0,
      };

      // Only send filter arrays when they are provided (not "all selected")
      if (params.matched_raw_materials && params.matched_raw_materials.length > 0) {
        body.matched_raw_materials = params.matched_raw_materials;
      }
      if (params.matched_energy_sources && params.matched_energy_sources.length > 0) {
        body.matched_energy_sources = params.matched_energy_sources;
      }
      if (params.matched_locations && params.matched_locations.length > 0) {
        body.matched_locations = params.matched_locations;
      }
      if (params.keyword && params.keyword.trim()) {
        body.keyword = params.keyword.trim();
      }

      const response = await fetch(`${API_BASE_URL}/supply-chain-news-feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        // ✅ THROW instead of returning empty — lets SupplyChainPanel set error state
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      delete this.newsFeedControllers[key];

      return {
        total_count: data.total_count || 0,
        data: data.data || [],
      };
    } catch (error: any) {
      if (error?.name === 'AbortError') return null; // aborted — caller ignores
      // ✅ Re-throw real errors so SupplyChainPanel can catch and set error state
      throw error;
    }
  }

  // Fetch user role from the server
  async fetchUserRole(userId: string): Promise<UserRole> {
    const authUrl = import.meta.env.DEV
      ? "/auth-api/authenticate/"
      : `${API_BASE_URL}/authenticate/`;
    const response = await fetch(
      `${authUrl}?user_mail=${encodeURIComponent(userId)}`,
      { method: "GET" }
    );
    if (!response.ok) throw new Error(`Authentication failed: ${response.status}`);
    const data: { role: UserRole; access_token: string } = await response.json();
    if (!data.role) throw new Error("User role not found in response");
    return data.role;
  }
}

export const apiService = new APIService();
