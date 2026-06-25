import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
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
  NO_CATEGORY_SENTINEL,  // ✅ ADD THIS
} from "../../../utils/eventHelpers";
import ChatbotModal from "../../../components/ChatbotModal";
import FeedbackDialog from "../FeedbackDialog";
import EventsView from "./EventsView";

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


// ── Sentinel → API string mapping ─────────────────────────────────────────────
const SENTINEL_TO_API: Record<string, string> = {
  [NO_COMPETITOR_SENTINEL]: 'No Competitor',
  [NO_SUPPLIER_SENTINEL]: 'No Supplier',
  [NO_CATEGORY_SENTINEL]: 'No Category',  // ✅ ADD THIS
};

// ── Helper: resolve sentinel values to API-expected strings ───────────────────
const resolveToApiValues = (values: string[]): string[] =>
  values.map(v => SENTINEL_TO_API[v] ?? v);

// ── Helper: map raw API item to internal event shape ──────────────────────────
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
  // ===== Chat & Feedback State =====
  const [chatContext, setChatContext] = useState<any>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'like' | 'dislike'>('like');
  const [feedbackNewsTitle, setFeedbackNewsTitle] = useState('');
  const [feedbackNewsId, setFeedbackNewsId] = useState('');

  // ===== Events Data State =====
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [opportunityEvents, setOpportunityEvents] = useState<OpportunityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [riskOffset, setRiskOffset] = useState(0);
  const [opportunityOffset, setOpportunityOffset] = useState(0);

  // Pagination loading (used by infinite scroll spinner at bottom of list)
  const [isLoadingMoreRisk, setIsLoadingMoreRisk] = useState(false);
  const [isLoadingMoreOpportunity, setIsLoadingMoreOpportunity] = useState(false);

  // Filter/search loading (replaces list with full-panel loader — NOT used for pagination)
  const [isFilteringRisk, setIsFilteringRisk] = useState(false);
  const [isFilteringOpportunity, setIsFilteringOpportunity] = useState(false);

  const [hasMoreRisk, setHasMoreRisk] = useState(true);
  const [hasMoreOpportunity, setHasMoreOpportunity] = useState(true);
  const lastFetchedDates = useRef<{ from: string; to: string } | null>(null);
  const [riskTotalCount, setRiskTotalCount] = useState(0);
  const [opportunityTotalCount, setOpportunityTotalCount] = useState(0);

  // ===== Filter State =====
  const ALL_COMPETITOR_OPTIONS = [NO_COMPETITOR_SENTINEL, ...PREDEFINED_COMPETITORS];
  const ALL_SUPPLIER_OPTIONS = [NO_SUPPLIER_SENTINEL, ...PREDEFINED_SUPPLIERS];
  const ALL_CATEGORY_OPTIONS = [NO_CATEGORY_SENTINEL, ...PREDEFINED_CATEGORIES];  // ✅ ADD THIS

  const [selectedRiskCategories, setSelectedRiskCategories] = useState<string[]>([...ALL_CATEGORY_OPTIONS]);   // ✅ CHANGED
  const [selectedOppCategories, setSelectedOppCategories] = useState<string[]>([...ALL_CATEGORY_OPTIONS]);     // ✅ CHANGED
  const [selectedRiskCompetitors, setSelectedRiskCompetitors] = useState<string[]>([...ALL_COMPETITOR_OPTIONS]);
  const [selectedOppCompetitors, setSelectedOppCompetitors] = useState<string[]>([...ALL_COMPETITOR_OPTIONS]);
  const [selectedRiskSuppliers, setSelectedRiskSuppliers] = useState<string[]>([...ALL_SUPPLIER_OPTIONS]);
  const [selectedOppSuppliers, setSelectedOppSuppliers] = useState<string[]>([...ALL_SUPPLIER_OPTIONS]);

  // ===== Search State with Debounce =====
  const [riskSearchInput, setRiskSearchInput] = useState('');
  const [oppSearchInput, setOppSearchInput] = useState('');
  const [debouncedRiskSearch] = useDebounce(riskSearchInput, 300);
  const [debouncedOppSearch] = useDebounce(oppSearchInput, 300);

  // ===== Refs to track previous filter values =====
  const prevRiskSeveritiesRef = useRef<RiskSeverity[]>(riskSeverities);
  const prevOpportunitySeveritiesRef = useRef<OpportunitySeverity[]>(opportunitySeverities);

  // ── Stable length constants ────────────────────────────────────────────────
  const ALL_COMPETITOR_OPTIONS_LENGTH = PREDEFINED_COMPETITORS.length + 1;
  const ALL_SUPPLIER_OPTIONS_LENGTH = PREDEFINED_SUPPLIERS.length + 1;
  const ALL_CATEGORY_OPTIONS_LENGTH = PREDEFINED_CATEGORIES.length + 1;  // ✅ ADD THIS

  // ── Helper: build filter params for a given panel ─────────────────────────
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

    // Severity: only send if not empty (empty = all)
    if (severities.length > 0 && severities.length < 4) {
      params.severity = severities;
    }

    // Category: only send if NOT all selected  ✅ CHANGED to use ALL_CATEGORY_OPTIONS_LENGTH
    if (categories.length > 0 && categories.length < ALL_CATEGORY_OPTIONS_LENGTH) {
      params.category = resolveToApiValues(categories);  // ✅ CHANGED: wrap with resolveToApiValues
    }

    // Competitor: only send if NOT all selected
    if (competitors.length > 0 && competitors.length < ALL_COMPETITOR_OPTIONS_LENGTH) {
      params.competitor = resolveToApiValues(competitors);
    }

    // Supplier: only send if NOT all selected
    if (suppliers.length > 0 && suppliers.length < ALL_SUPPLIER_OPTIONS_LENGTH) {
      params.supplier = resolveToApiValues(suppliers);
    }

    // Keyword
    if (keyword.trim()) {
      params.keyword = keyword.trim();
    }

    return params;
  }, [
    riskSeverities,
    opportunitySeverities,
    selectedRiskCategories,
    selectedOppCategories,
    selectedRiskCompetitors,
    selectedOppCompetitors,
    selectedRiskSuppliers,
    selectedOppSuppliers,
    debouncedRiskSearch,
    debouncedOppSearch,
    ALL_COMPETITOR_OPTIONS_LENGTH,
    ALL_SUPPLIER_OPTIONS_LENGTH,
    ALL_CATEGORY_OPTIONS_LENGTH,  // ✅ ADD THIS
  ]);

  // ===== Category Filter Handlers =====
  const toggleRiskCategory = useCallback((category: string) => {
    setSelectedRiskCategories(prev =>
      prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
    );
  }, []);

  const toggleOppCategory = useCallback((category: string) => {
    setSelectedOppCategories(prev =>
      prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
    );
  }, []);

  const selectAllRiskCategories = useCallback(() => setSelectedRiskCategories([...ALL_CATEGORY_OPTIONS]), []);   // ✅ CHANGED
  const deselectAllRiskCategories = useCallback(() => setSelectedRiskCategories([]), []);
  const selectAllOppCategories = useCallback(() => setSelectedOppCategories([...ALL_CATEGORY_OPTIONS]), []);     // ✅ CHANGED
  const deselectAllOppCategories = useCallback(() => setSelectedOppCategories([]), []);

  // ===== Competitor Filter Handlers =====
  const toggleRiskCompetitor = useCallback((competitor: string) => {
    setSelectedRiskCompetitors(prev =>
      prev.includes(competitor) ? prev.filter(c => c !== competitor) : [...prev, competitor]
    );
  }, []);

  const toggleOppCompetitor = useCallback((competitor: string) => {
    setSelectedOppCompetitors(prev =>
      prev.includes(competitor) ? prev.filter(c => c !== competitor) : [...prev, competitor]
    );
  }, []);

  const selectAllRiskCompetitors = useCallback(() =>
    setSelectedRiskCompetitors([...ALL_COMPETITOR_OPTIONS]), []);
  const deselectAllRiskCompetitors = useCallback(() => setSelectedRiskCompetitors([]), []);
  const selectAllOppCompetitors = useCallback(() =>
    setSelectedOppCompetitors([...ALL_COMPETITOR_OPTIONS]), []);
  const deselectAllOppCompetitors = useCallback(() => setSelectedOppCompetitors([]), []);

  // ===== Supplier Filter Handlers =====
  const toggleRiskSupplier = useCallback((supplier: string) => {
    setSelectedRiskSuppliers(prev =>
      prev.includes(supplier) ? prev.filter(s => s !== supplier) : [...prev, supplier]
    );
  }, []);

  const toggleOppSupplier = useCallback((supplier: string) => {
    setSelectedOppSuppliers(prev =>
      prev.includes(supplier) ? prev.filter(s => s !== supplier) : [...prev, supplier]
    );
  }, []);

  const selectAllRiskSuppliers = useCallback(() =>
    setSelectedRiskSuppliers([...ALL_SUPPLIER_OPTIONS]), []);
  const deselectAllRiskSuppliers = useCallback(() => setSelectedRiskSuppliers([]), []);
  const selectAllOppSuppliers = useCallback(() =>
    setSelectedOppSuppliers([...ALL_SUPPLIER_OPTIONS]), []);
  const deselectAllOppSuppliers = useCallback(() => setSelectedOppSuppliers([]), []);

  // ===== Feedback Handlers =====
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

  const handleFeedbackSubmit = useCallback((feedback: { type: 'like' | 'dislike'; comment: string }) => {
    console.log('Feedback submitted:', {
      newsId: feedbackNewsId,
      newsTitle: feedbackNewsTitle,
      type: feedback.type,
      comment: feedback.comment,
    });
    setIsFeedbackOpen(false);
  }, [feedbackNewsId, feedbackNewsTitle]);

  // ===== Ask AI Handler =====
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

  // ===== API Fetch Functions =====

  // Initial load — NO filter params at all
  const fetchInitialNews = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    if (
      lastFetchedDates.current?.from === dateFrom &&
      lastFetchedDates.current?.to === dateTo
    ) return;

    setIsLoading(true);
    setError(null);

    try {
      const [riskResponse, oppResponse] = await Promise.all([
        apiService.getNewsFeed({
          start_date: dateFrom,
          end_date: dateTo,
          intel_type: 'risk',
          limit: 50,
          offset: 0,
        }),
        apiService.getNewsFeed({
          start_date: dateFrom,
          end_date: dateTo,
          intel_type: 'opportunity',
          limit: 50,
          offset: 0,
        }),
      ]);

      // ── Abort guard: if either was aborted, skip state update ─────────────
      if (riskResponse.risk === undefined || oppResponse.opportunity === undefined) return;

      const risks = riskResponse.risk?.data || [];
      const opportunities = oppResponse.opportunity?.data || [];

      setRiskTotalCount(riskResponse.risk?.total_count || 0);
      setOpportunityTotalCount(oppResponse.opportunity?.total_count || 0);
      setRiskEvents(risks.map((r: any) => mapToEvent(r, 'risk')));
      setOpportunityEvents(opportunities.map((o: any) => mapToEvent(o, 'opportunity')));
      setHasMoreRisk(risks.length === 50);
      setHasMoreOpportunity(opportunities.length === 50);
      setRiskOffset(0);
      setOpportunityOffset(0);
      lastFetchedDates.current = { from: dateFrom, to: dateTo };
    } catch (err) {
      console.error('Failed to fetch news feed:', err);
      setError('Failed to load news feed');
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  // Filter-triggered fetch — shows full-panel loader, resets list
  const fetchNewsWithFilter = useCallback(async (
    intelType: 'risk' | 'opportunity',
    overrideSeverities?: string[],
  ) => {
    if (!dateFrom || !dateTo) return;

    const isRisk = intelType === 'risk';

    if (isRisk) setIsFilteringRisk(true);
    else setIsFilteringOpportunity(true);

    // ✅ Clear any previous error when starting a new fetch
    setError(null);

    let wasAborted = false;

    try {
      const filterParams = buildFilterParams(intelType, overrideSeverities);

      const response = await apiService.getNewsFeed({
        start_date: dateFrom,
        end_date: dateTo,
        intel_type: intelType,
        limit: 50,
        offset: 0,
        ...filterParams,
      });

      // ── Abort guard: if this call was aborted, skip state update ──────────
      if (response[intelType] === undefined) {
        wasAborted = true;
        return;
      }

      const newData = response[intelType]?.data || [];
      const mappedData = newData.map((item: any) => mapToEvent(item, intelType));

      if (isRisk) {
        setRiskEvents(mappedData);
        setRiskOffset(0);
        setHasMoreRisk(newData.length === 50);
        setRiskTotalCount(response.risk?.total_count || 0);
      } else {
        setOpportunityEvents(mappedData);
        setOpportunityOffset(0);
        setHasMoreOpportunity(newData.length === 50);
        setOpportunityTotalCount(response.opportunity?.total_count || 0);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        wasAborted = true;
      } else {
        // ✅ Set error state — EventsView will show "Error loading..." instead of "No results"
        setError(`Failed to load ${intelType} news. Please try again.`);
        // ✅ Clear stale data so the empty-state message is NOT shown alongside the error
        if (isRisk) setRiskEvents([]);
        else setOpportunityEvents([]);
      }
    } finally {
      // ✅ Only clear the loader if THIS call was NOT aborted
      // If aborted, the NEXT call already set isFiltering=true and owns the loader
      if (!wasAborted) {
        if (isRisk) setIsFilteringRisk(false);
        else setIsFilteringOpportunity(false);
      }
    }
  }, [dateFrom, dateTo, buildFilterParams]);

  // Pagination fetch — only shows bottom spinner, NEVER replaces the list
  const fetchMoreNews = useCallback(async (intelType: 'risk' | 'opportunity') => {
    if (!dateFrom || !dateTo) return;

    const isRisk = intelType === 'risk';
    const offset = isRisk ? riskOffset : opportunityOffset;
    const totalCount = isRisk ? riskTotalCount : opportunityTotalCount;

    if ((offset + 50) >= totalCount) {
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
        start_date: dateFrom,
        end_date: dateTo,
        intel_type: intelType,
        limit: 50,
        offset: offset + 50,
        ...filterParams,
      });

      // ── Abort guard: if this call was aborted, skip state update ──────────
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
        setRiskOffset(prev => prev + 50);
      } else {
        setOpportunityEvents(prev => [...prev, ...mappedData]);
        setOpportunityOffset(prev => prev + 50);
      }
    } catch (err) {
      console.error(`Failed to fetch more ${intelType}:`, err);
    } finally {
      if (isRisk) setIsLoadingMoreRisk(false);
      else setIsLoadingMoreOpportunity(false);
    }
  }, [
    dateFrom,
    dateTo,
    riskOffset,
    opportunityOffset,
    hasMoreRisk,
    hasMoreOpportunity,
    riskTotalCount,
    opportunityTotalCount,
    buildFilterParams,
  ]);

  // ===== Effects =====

  // Initial load on date change
  useEffect(() => {
    fetchInitialNews();
  }, [fetchInitialNews]);

  // Severity filter change → refetch
  useEffect(() => {
    const changed = JSON.stringify(prevRiskSeveritiesRef.current) !== JSON.stringify(riskSeverities);
    if (changed && dateFrom && dateTo) {
      prevRiskSeveritiesRef.current = riskSeverities;
      const el = document.querySelector('[data-panel="risk"] .scroll-area-viewport');
      if (el) el.scrollTop = 0;
      fetchNewsWithFilter('risk', riskSeverities);
    }
  }, [riskSeverities, dateFrom, dateTo, fetchNewsWithFilter]);

  useEffect(() => {
    const changed = JSON.stringify(prevOpportunitySeveritiesRef.current) !== JSON.stringify(opportunitySeverities);
    if (changed && dateFrom && dateTo) {
      prevOpportunitySeveritiesRef.current = opportunitySeverities;
      const el = document.querySelector('[data-panel="opportunity"] .scroll-area-viewport');
      if (el) el.scrollTop = 0;
      fetchNewsWithFilter('opportunity', opportunitySeverities);
    }
  }, [opportunitySeverities, dateFrom, dateTo, fetchNewsWithFilter]);

  // Category filter change → refetch (skip if "all" → initial state)
  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('risk');
  }, [selectedRiskCategories]);   // intentionally only watching this filter

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('opportunity');
  }, [selectedOppCategories]);

  // Competitor filter change → refetch
  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('risk');
  }, [selectedRiskCompetitors]);

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('opportunity');
  }, [selectedOppCompetitors]);

  // Supplier filter change → refetch
  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('risk');
  }, [selectedRiskSuppliers]);

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('opportunity');
  }, [selectedOppSuppliers]);

  // Debounced keyword search → refetch
  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('risk');
  }, [debouncedRiskSearch]);

  useEffect(() => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    fetchNewsWithFilter('opportunity');
  }, [debouncedOppSearch]);

  // ===== Memoized Severity Counts =====
  const riskSeverityCounts = useMemo(() =>
    calculateRiskSeverityCounts(riskEvents), [riskEvents]);

  const opportunitySeverityCounts = useMemo(() =>
    calculateOpportunitySeverityCounts(opportunityEvents), [opportunityEvents]);

  // ===== Memoize event handlers =====
  const handleRiskAskAI = useCallback((item: RiskEvent | OpportunityEvent) => {
    handleAskAI(item, true);
  }, [handleAskAI]);

  const handleOpportunityAskAI = useCallback((item: RiskEvent | OpportunityEvent) => {
    handleAskAI(item, false);
  }, [handleAskAI]);

  const handleFetchMoreRisk = useCallback(() => {
    fetchMoreNews('risk');
  }, [fetchMoreNews]);

  const handleFetchMoreOpportunity = useCallback(() => {
    fetchMoreNews('opportunity');
  }, [fetchMoreNews]);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Risk Panel */}
        <EventsView
          title="Risk Events Feed"
          description="Real-time detection from news and market data"
          Icon={TrendingDown}
          iconColor="text-red-600"
          events={riskEvents}
          severities={riskSeverities}
          severityCounts={riskSeverityCounts}
          onToggleSeverity={onToggleRiskSeverity}
          isRisk={true}
          isLoading={isLoading}
          isLoadingMore={isLoadingMoreRisk}     // ✅ pagination spinner only
          isFiltering={isFilteringRisk}          // ✅ filter/search full-panel loader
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
          onFetchMore={handleFetchMoreRisk}
          onAskAI={handleRiskAskAI}
          onLike={handleLikeClick}
          onDislike={handleDislikeClick}
        />

        {/* Opportunity Panel */}
        <EventsView
          title="Opportunity Events Feed"
          description="Real-time opportunities from news and market data"
          Icon={TrendingUp}
          iconColor="text-emerald-600"
          events={opportunityEvents}
          severities={opportunitySeverities}
          severityCounts={opportunitySeverityCounts}
          onToggleSeverity={onToggleOpportunitySeverity}
          isRisk={false}
          isLoading={isLoading}
          isLoadingMore={isLoadingMoreOpportunity}   // ✅ pagination spinner only
          isFiltering={isFilteringOpportunity}        // ✅ filter/search full-panel loader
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
          onFetchMore={handleFetchMoreOpportunity}
          onAskAI={handleOpportunityAskAI}
          onLike={handleLikeClick}
          onDislike={handleDislikeClick}
        />
      </div>

      <ChatbotModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        context={chatContext}
      />

      <FeedbackDialog
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        onSubmit={handleFeedbackSubmit}
        feedbackType={feedbackType}
        newsTitle={feedbackNewsTitle}
        isSubmitting={false}
      />
    </>
  );
};

export default EventsPanel;
