import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { View, ScrollView } from "react-native";
import { TrendingUp, TrendingDown } from "lucide-react-native";
import { useDebounce } from 'use-debounce';
import type { RiskEvent, OpportunityEvent } from "../../../types/types";
import { apiService } from "../../../services/api";
import {
  getUniqueCategories,
  getUniqueQnA,
  PREDEFINED_CATEGORIES,
  PREDEFINED_COMPETITORS,
  PREDEFINED_SUPPLIERS,
  calculateRiskSeverityCounts,
  calculateOpportunitySeverityCounts,
  NO_SUPPLIER_SENTINEL,
  NO_COMPETITOR_SENTINEL,
  NO_CATEGORY_SENTINEL,
} from "../../../utils/eventHelpers";
import EventsView from "./EventsView";
// import ChatbotModal from "../../../components/ChatbotModal";
// import FeedbackDialog from "../FeedbackDialog";

type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';
type OpportunitySeverity = 'fair' | 'good' | 'excellent' | 'outstanding';

interface EventsPanelProps {
  dateFrom?: string;
  dateTo?: string;
  riskSeverities?: RiskSeverity[];
  onToggleRiskSeverity?: (sev: RiskSeverity, isCtrlClick?: boolean) => void;
  opportunitySeverities?: OpportunitySeverity[];
  onToggleOpportunitySeverity?: (sev: OpportunitySeverity, isCtrlClick?: boolean) => void;
}

const SENTINEL_TO_API: Record<string, string> = {
  [NO_COMPETITOR_SENTINEL]: 'No Competitor',
  [NO_SUPPLIER_SENTINEL]: 'No Supplier',
  [NO_CATEGORY_SENTINEL]: 'No Category',
};

const resolveToApiValues = (values: string[]): string[] =>
  values.map(v => SENTINEL_TO_API[v] ?? v);

const mapToEvent = (item: any, intelType: 'risk' | 'opportunity') => ({
  id: `${intelType}-${item.news_id}`,
  title: item.news_title || '',
  description: item.news_summary || '',
  categories: getUniqueCategories(item.categories),
  severity: item.severity?.toLowerCase() || '',
  potential: item.severity?.toLowerCase() || '',
  timestamp: item.published_date || '',
  source: item.primary_source?.source_name || 'Unknown',
  location: '',
  newsUrl: item.news_url || '',
  primarySource: item.primary_source || null,
  otherSources: item.other_sources || [],
  suggestions: item.suggestions || [],
  kpisImpacted: item.kpis?.map((kpi: any) => kpi.kpi_name) || [],
  qna: item.qna || [],
  competitors: item.competitors || [],
  suppliers: item.suppliers || [],
});

const EventsPanel: React.FC<EventsPanelProps> = ({ 
  dateFrom,
  dateTo,
  riskSeverities = [],
  onToggleRiskSeverity,
  opportunitySeverities = [],
  onToggleOpportunitySeverity,
}) => {
  const [chatContext, setChatContext] = useState<any>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'like' | 'dislike'>('like');
  const [feedbackNewsTitle, setFeedbackNewsTitle] = useState('');
  const [feedbackNewsId, setFeedbackNewsId] = useState('');

  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [opportunityEvents, setOpportunityEvents] = useState<OpportunityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [riskOffset, setRiskOffset] = useState(0);
  const [opportunityOffset, setOpportunityOffset] = useState(0);

  const [isLoadingMoreRisk, setIsLoadingMoreRisk] = useState(false);
  const [isLoadingMoreOpportunity, setIsLoadingMoreOpportunity] = useState(false);

  const [isFilteringRisk, setIsFilteringRisk] = useState(false);
  const [isFilteringOpportunity, setIsFilteringOpportunity] = useState(false);

  const [hasMoreRisk, setHasMoreRisk] = useState(true);
  const [hasMoreOpportunity, setHasMoreOpportunity] = useState(true);
  const lastFetchedDates = useRef<{ from: string; to: string } | null>(null);
  const [riskTotalCount, setRiskTotalCount] = useState(0);
  const [opportunityTotalCount, setOpportunityTotalCount] = useState(0);

  const ALL_COMPETITOR_OPTIONS = [NO_COMPETITOR_SENTINEL, ...PREDEFINED_COMPETITORS];
  const ALL_SUPPLIER_OPTIONS = [NO_SUPPLIER_SENTINEL, ...PREDEFINED_SUPPLIERS];
  const ALL_CATEGORY_OPTIONS = [NO_CATEGORY_SENTINEL, ...PREDEFINED_CATEGORIES];

  const [selectedRiskCategories, setSelectedRiskCategories] = useState<string[]>([...ALL_CATEGORY_OPTIONS]);
  const [selectedOppCategories, setSelectedOppCategories] = useState<string[]>([...ALL_CATEGORY_OPTIONS]);
  const [selectedRiskCompetitors, setSelectedRiskCompetitors] = useState<string[]>([...ALL_COMPETITOR_OPTIONS]);
  const [selectedOppCompetitors, setSelectedOppCompetitors] = useState<string[]>([...ALL_COMPETITOR_OPTIONS]);
  const [selectedRiskSuppliers, setSelectedRiskSuppliers] = useState<string[]>([...ALL_SUPPLIER_OPTIONS]);
  const [selectedOppSuppliers, setSelectedOppSuppliers] = useState<string[]>([...ALL_SUPPLIER_OPTIONS]);

  const [riskSearchInput, setRiskSearchInput] = useState('');
  const [oppSearchInput, setOppSearchInput] = useState('');
  const [debouncedRiskSearch] = useDebounce(riskSearchInput, 300);
  const [debouncedOppSearch] = useDebounce(oppSearchInput, 300);

  const prevRiskSeveritiesRef = useRef<RiskSeverity[]>(riskSeverities);
  const prevOpportunitySeveritiesRef = useRef<OpportunitySeverity[]>(opportunitySeverities);

  const ALL_COMPETITOR_OPTIONS_LENGTH = PREDEFINED_COMPETITORS.length + 1;
  const ALL_SUPPLIER_OPTIONS_LENGTH = PREDEFINED_SUPPLIERS.length + 1;
  const ALL_CATEGORY_OPTIONS_LENGTH = PREDEFINED_CATEGORIES.length + 1;

  const buildFilterParams = useCallback((
    intelType: 'risk' | 'opportunity',
    overrideSeverities?: string[],
  ) => {
    const isRisk = intelType === 'risk';
    const severities = overrideSeverities ?? (isRisk ? riskSeverities : opportunitySeverities);
    const categories = isRisk ? selectedRiskCategories : selectedOppCategories;
    const competitors = isRisk ? selectedRiskCompetitors : selectedOppCompetitors;
    const suppliers = isRisk ? selectedRiskSuppliers : selectedOppSuppliers;
    const keyword = isRisk ? debouncedRiskSearch : debouncedOppSearch;

    const params: Record<string, any> = {};

    if (severities.length > 0 && severities.length < 4) {
      params.severity = severities;
    }
    if (categories.length > 0 && categories.length < ALL_CATEGORY_OPTIONS_LENGTH) {
      params.category = resolveToApiValues(categories);
    }
    if (competitors.length > 0 && competitors.length < ALL_COMPETITOR_OPTIONS_LENGTH) {
      params.competitor = resolveToApiValues(competitors);
    }
    if (suppliers.length > 0 && suppliers.length < ALL_SUPPLIER_OPTIONS_LENGTH) {
      params.supplier = resolveToApiValues(suppliers);
    }
    if (keyword.trim()) {
      params.keyword = keyword.trim();
    }
    return params;
  }, [
    riskSeverities, opportunitySeverities, selectedRiskCategories, selectedOppCategories,
    selectedRiskCompetitors, selectedOppCompetitors, selectedRiskSuppliers, selectedOppSuppliers,
    debouncedRiskSearch, debouncedOppSearch, ALL_COMPETITOR_OPTIONS_LENGTH, ALL_SUPPLIER_OPTIONS_LENGTH,
    ALL_CATEGORY_OPTIONS_LENGTH,
  ]);

  const toggleRiskCategory = useCallback((category: string) => {
    setSelectedRiskCategories(prev => prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]);
  }, []);

  const toggleOppCategory = useCallback((category: string) => {
    setSelectedOppCategories(prev => prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]);
  }, []);

  const selectAllRiskCategories = useCallback(() => setSelectedRiskCategories([...ALL_CATEGORY_OPTIONS]), []);
  const deselectAllRiskCategories = useCallback(() => setSelectedRiskCategories([]), []);
  const selectAllOppCategories = useCallback(() => setSelectedOppCategories([...ALL_CATEGORY_OPTIONS]), []);
  const deselectAllOppCategories = useCallback(() => setSelectedOppCategories([]), []);

  const toggleRiskCompetitor = useCallback((competitor: string) => {
    setSelectedRiskCompetitors(prev => prev.includes(competitor) ? prev.filter(c => c !== competitor) : [...prev, competitor]);
  }, []);

  const toggleOppCompetitor = useCallback((competitor: string) => {
    setSelectedOppCompetitors(prev => prev.includes(competitor) ? prev.filter(c => c !== competitor) : [...prev, competitor]);
  }, []);

  const selectAllRiskCompetitors = useCallback(() => setSelectedRiskCompetitors([...ALL_COMPETITOR_OPTIONS]), []);
  const deselectAllRiskCompetitors = useCallback(() => setSelectedRiskCompetitors([]), []);
  const selectAllOppCompetitors = useCallback(() => setSelectedOppCompetitors([...ALL_COMPETITOR_OPTIONS]), []);
  const deselectAllOppCompetitors = useCallback(() => setSelectedOppCompetitors([]), []);

  const toggleRiskSupplier = useCallback((supplier: string) => {
    setSelectedRiskSuppliers(prev => prev.includes(supplier) ? prev.filter(s => s !== supplier) : [...prev, supplier]);
  }, []);

  const toggleOppSupplier = useCallback((supplier: string) => {
    setSelectedOppSuppliers(prev => prev.includes(supplier) ? prev.filter(s => s !== supplier) : [...prev, supplier]);
  }, []);

  const selectAllRiskSuppliers = useCallback(() => setSelectedRiskSuppliers([...ALL_SUPPLIER_OPTIONS]), []);
  const deselectAllRiskSuppliers = useCallback(() => setSelectedRiskSuppliers([]), []);
  const selectAllOppSuppliers = useCallback(() => setSelectedOppSuppliers([...ALL_SUPPLIER_OPTIONS]), []);
  const deselectAllOppSuppliers = useCallback(() => setSelectedOppSuppliers([]), []);

  const handleLikeClick = useCallback((item: RiskEvent | OpportunityEvent) => {
    setFeedbackType('like');
    setFeedbackNewsTitle(item.title);
    setFeedbackNewsId(item.id);
    setIsFeedbackOpen(true);
  }, []);

  const handleDislikeClick = useCallback((item: RiskEvent | OpportunityEvent) => {
    setFeedbackType('dislike');
    setFeedbackNewsTitle(item.title);
    setFeedbackNewsId(item.id);
    setIsFeedbackOpen(true);
  }, []);

  const handleAskAI = useCallback((item: RiskEvent | OpportunityEvent, isRisk: boolean) => {
    const context = {
      type: 'news' as const,
      company: item.title,
      category: item.categories.join(', '),
      newsTitle: item.title,
      newsDescription: item.description,
      newsSource: item.source || 'Industry Report',
      sentiment: isRisk ? 'negative' : 'positive',
      impact: isRisk ? 'high' : 'positive',
      qna: getUniqueQnA(item.qna),
    };
    setChatContext(context);
    setIsChatOpen(true);
  }, []);

  const fetchInitialNews = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    if (lastFetchedDates.current?.from === dateFrom && lastFetchedDates.current?.to === dateTo) return;

    setIsLoading(true);
    setError(null);

    try {
      const [riskResponse, oppResponse] = await Promise.all([
        apiService.getNewsFeed({ start_date: dateFrom, end_date: dateTo, intel_type: 'risk', limit: 20, offset: 0 }),
        apiService.getNewsFeed({ start_date: dateFrom, end_date: dateTo, intel_type: 'opportunity', limit: 20, offset: 0 }),
      ]);

      if (riskResponse.risk === undefined || oppResponse.opportunity === undefined) return;

      const risks = riskResponse.risk?.data || [];
      const opportunities = oppResponse.opportunity?.data || [];

      setRiskTotalCount(riskResponse.risk?.total_count || 0);
      setOpportunityTotalCount(oppResponse.opportunity?.total_count || 0);
      setRiskEvents(risks.map((r: any) => mapToEvent(r, 'risk')));
      setOpportunityEvents(opportunities.map((o: any) => mapToEvent(o, 'opportunity')));
      setHasMoreRisk(risks.length === 20);
      setHasMoreOpportunity(opportunities.length === 20);
      setRiskOffset(0);
      setOpportunityOffset(0);
      lastFetchedDates.current = { from: dateFrom, to: dateTo };
    } catch (err) {
      setError('Failed to load news feed');
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  const fetchNewsWithFilter = useCallback(async (intelType: 'risk' | 'opportunity', overrideSeverities?: string[]) => {
    if (!dateFrom || !dateTo) return;
    const isRisk = intelType === 'risk';
    if (isRisk) setIsFilteringRisk(true);
    else setIsFilteringOpportunity(true);
    setError(null);

    try {
      const filterParams = buildFilterParams(intelType, overrideSeverities);
      const response = await apiService.getNewsFeed({
        start_date: dateFrom, end_date: dateTo, intel_type: intelType, limit: 20, offset: 0, ...filterParams,
      });

      if (response[intelType] === undefined) return;

      const newData = response[intelType]?.data || [];
      const mappedData = newData.map((item: any) => mapToEvent(item, intelType));

      if (isRisk) {
        setRiskEvents(mappedData);
        setRiskOffset(0);
        setHasMoreRisk(newData.length === 20);
        setRiskTotalCount(response.risk?.total_count || 0);
      } else {
        setOpportunityEvents(mappedData);
        setOpportunityOffset(0);
        setHasMoreOpportunity(newData.length === 20);
        setOpportunityTotalCount(response.opportunity?.total_count || 0);
      }
    } catch (err: any) {
      setError(`Failed to load ${intelType} news.`);
      if (isRisk) setRiskEvents([]);
      else setOpportunityEvents([]);
    } finally {
      if (isRisk) setIsFilteringRisk(false);
      else setIsFilteringOpportunity(false);
    }
  }, [dateFrom, dateTo, buildFilterParams]);

  const fetchMoreNews = useCallback(async (intelType: 'risk' | 'opportunity') => {
    if (!dateFrom || !dateTo) return;
    const isRisk = intelType === 'risk';
    const offset = isRisk ? riskOffset : opportunityOffset;
    const totalCount = isRisk ? riskTotalCount : opportunityTotalCount;

    if ((offset + 20) >= totalCount) {
      if (isRisk) setHasMoreRisk(false);
      else setHasMoreOpportunity(false);
      return;
    }
    if ((!hasMoreRisk && isRisk) || (!hasMoreOpportunity && !isRisk)) return;

    if (isRisk) setIsLoadingMoreRisk(true);
    else setIsLoadingMoreOpportunity(true);

    try {
      const filterParams = buildFilterParams(intelType);
      const response = await apiService.getNewsFeed({
        start_date: dateFrom, end_date: dateTo, intel_type: intelType, limit: 20, offset: offset + 20, ...filterParams,
      });
      if (response[intelType] === undefined) return;
      const newData = response[intelType]?.data || [];

      if (newData.length === 0) {
        if (isRisk) setHasMoreRisk(false);
        else setHasMoreOpportunity(false);
        return;
      }
      const mappedData = newData.map((item: any) => mapToEvent(item, intelType));

      if (isRisk) {
        setRiskEvents(prev => [...prev, ...mappedData]);
        setRiskOffset(prev => prev + 20);
      } else {
        setOpportunityEvents(prev => [...prev, ...mappedData]);
        setOpportunityOffset(prev => prev + 20);
      }
    } catch (err) {
    } finally {
      if (isRisk) setIsLoadingMoreRisk(false);
      else setIsLoadingMoreOpportunity(false);
    }
  }, [dateFrom, dateTo, riskOffset, opportunityOffset, hasMoreRisk, hasMoreOpportunity, riskTotalCount, opportunityTotalCount, buildFilterParams]);

  useEffect(() => { fetchInitialNews(); }, [fetchInitialNews]);

  useEffect(() => {
    const changed = JSON.stringify(prevRiskSeveritiesRef.current) !== JSON.stringify(riskSeverities);
    if (changed && dateFrom && dateTo) {
      prevRiskSeveritiesRef.current = riskSeverities;
      fetchNewsWithFilter('risk', riskSeverities);
    }
  }, [riskSeverities, dateFrom, dateTo, fetchNewsWithFilter]);

  useEffect(() => {
    const changed = JSON.stringify(prevOpportunitySeveritiesRef.current) !== JSON.stringify(opportunitySeverities);
    if (changed && dateFrom && dateTo) {
      prevOpportunitySeveritiesRef.current = opportunitySeverities;
      fetchNewsWithFilter('opportunity', opportunitySeverities);
    }
  }, [opportunitySeverities, dateFrom, dateTo, fetchNewsWithFilter]);

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('risk');
  }, [selectedRiskCategories, selectedRiskCompetitors, selectedRiskSuppliers, debouncedRiskSearch]);

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('opportunity');
  }, [selectedOppCategories, selectedOppCompetitors, selectedOppSuppliers, debouncedOppSearch]);

  const riskSeverityCounts = useMemo(() => calculateRiskSeverityCounts(riskEvents), [riskEvents]);
  const opportunitySeverityCounts = useMemo(() => calculateOpportunitySeverityCounts(opportunityEvents), [opportunityEvents]);

  return (
    <ScrollView className="flex-1 space-y-6">
      <View className="mb-6">
        <EventsView
          title="Risk Events Feed"
          description="Real-time detection from news and market data"
          Icon={TrendingDown}
          iconColor="#dc2626"
          events={riskEvents}
          severities={riskSeverities}
          severityCounts={riskSeverityCounts}
          onToggleSeverity={onToggleRiskSeverity}
          isRisk={true}
          isLoading={isLoading}
          isLoadingMore={isLoadingMoreRisk}
          isFiltering={isFilteringRisk}
          hasMore={hasMoreRisk}
          error={error}
          searchTerm={riskSearchInput}
          onSearchChange={setRiskSearchInput}
          selectedCategories={selectedRiskCategories}
          onToggleCategory={toggleRiskCategory}
          onSelectAllCategories={selectAllRiskCategories}
          onDeselectAllCategories={deselectAllRiskCategories}
          selectedCompetitors={selectedRiskCompetitors}
          onToggleCompetitor={toggleRiskCompetitor}
          onSelectAllCompetitors={selectAllRiskCompetitors}
          onDeselectAllCompetitors={deselectAllRiskCompetitors}
          selectedSuppliers={selectedRiskSuppliers}
          onToggleSupplier={toggleRiskSupplier}
          onSelectAllSuppliers={selectAllRiskSuppliers}
          onDeselectAllSuppliers={deselectAllRiskSuppliers}
          onFetchMore={() => fetchMoreNews('risk')}
          onAskAI={(item) => handleAskAI(item, true)}
          onLike={handleLikeClick}
          onDislike={handleDislikeClick}
        />
      </View>
      <View>
        <EventsView
          title="Opportunity Events Feed"
          description="Real-time opportunities from news and market data"
          Icon={TrendingUp}
          iconColor="#16a34a"
          events={opportunityEvents}
          severities={opportunitySeverities}
          severityCounts={opportunitySeverityCounts}
          onToggleSeverity={onToggleOpportunitySeverity}
          isRisk={false}
          isLoading={isLoading}
          isLoadingMore={isLoadingMoreOpportunity}
          isFiltering={isFilteringOpportunity}
          hasMore={hasMoreOpportunity}
          error={error}
          searchTerm={oppSearchInput}
          onSearchChange={setOppSearchInput}
          selectedCategories={selectedOppCategories}
          onToggleCategory={toggleOppCategory}
          onSelectAllCategories={selectAllOppCategories}
          onDeselectAllCategories={deselectAllOppCategories}
          selectedCompetitors={selectedOppCompetitors}
          onToggleCompetitor={toggleOppCompetitor}
          onSelectAllCompetitors={selectAllOppCompetitors}
          onDeselectAllCompetitors={deselectAllOppCompetitors}
          selectedSuppliers={selectedOppSuppliers}
          onToggleSupplier={toggleOppSupplier}
          onSelectAllSuppliers={selectAllOppSuppliers}
          onDeselectAllSuppliers={deselectAllOppSuppliers}
          onFetchMore={() => fetchMoreNews('opportunity')}
          onAskAI={(item) => handleAskAI(item, false)}
          onLike={handleLikeClick}
          onDislike={handleDislikeClick}
        />
      </View>
    </ScrollView>
  );
};

export default EventsPanel;
