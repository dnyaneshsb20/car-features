import React, {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from "react";
import { Search, ChevronDown, X } from "lucide-react";
import { useDebounce } from "use-debounce";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../components/tooltip";
import SupplyChainList from "./SupplyChainList";
import ChatbotModal from "../../components/ChatbotModal";
import { SC_ENERGY_SOURCES, SC_LOCATIONS, SC_RAW_MATERIALS } from "../../utils/supplychainHelpers";
import { apiService } from "../../services/api";
import type { SupplyChainNewsItem, SupplyChainNewsItemRaw } from "../../types/supplychainintelligence";

// ── Map raw API item → SupplyChainNewsItem shape used by the card ─────────────
const mapToSCItem = (item: SupplyChainNewsItemRaw): SupplyChainNewsItem => ({
  news_id: item.news_id,
  news_title: item.news_title,
  news_summary: item.executive_brief || item.news_summary || "",
  published_date: item.published_date,
  importance_score: item.importance_score,
  risk_category: item.risk_category || [],
  matched_raw_materials: item.matched_raw_materials || [],
  matched_energy_sources: item.matched_energy_sources || [],
  matched_norm_materials: item.matched_norm_materials || [],
  matched_vendor_descs: item.matched_vendor_descs || [],
  matched_vendor_ids: [], // Not present in raw, set as empty array
  matched_locations: item.matched_locations || [],
  affected_norm_materials: item.affected_norm_materials || [],
  affected_material_ids: item.affected_materials || [],
  affected_vendor_ids: item.affected_vendors || [],
  material_id_count: item.material_id_count || 0,
  suggestions: item.suggestions || [],
  executive_brief: item.executive_brief || "",
  primary_source: item.primary_source
    ? { source_name: item.primary_source.source_name, news_primary_url: item.primary_source.news_primary_url }
    : { source_name: "", news_primary_url: "" }, // fallback to empty NewsSource object
  other_sources: (item.other_sources || []).map(src => ({
    source_name: src.source_name,
    news_primary_url: src.news_primary_url,
  })),
});

// ─── Reusable Dropdown Header ─────────────────────────────────────────────────
const DropdownHeader: React.FC<{
  label: string;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}> = ({ label, onSelectAll, onDeselectAll }) => (
  <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gray-50 shrink-0">
    <span className="text-xs font-semibold text-gray-700">{label}</span>
    <div className="flex gap-2">
      <button onClick={(e) => { e.stopPropagation(); onSelectAll(); }} className="text-xs text-blue-600 hover:text-blue-700 font-medium">All</button>
      <span className="text-gray-300">|</span>
      <button onClick={(e) => { e.stopPropagation(); onDeselectAll(); }} className="text-xs text-blue-600 hover:text-blue-700 font-medium">Clear</button>
    </div>
  </div>
);

// ─── Reusable Dropdown Search Input ──────────────────────────────────────────
const DropdownSearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <div className="px-2 py-1.5 border-b border-gray-100 shrink-0">
    <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-md border border-gray-200">
      <Search className="h-3 w-3 text-gray-400 shrink-0" />
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} onClick={(e) => e.stopPropagation()} placeholder={placeholder} className="text-xs bg-transparent outline-none w-full text-gray-700 placeholder-gray-400" />
      {value && <button onClick={(e) => { e.stopPropagation(); onChange(''); }} className="text-gray-400 hover:text-gray-600 text-xs leading-none">✕</button>}
    </div>
  </div>
);

// ─── Reusable Checkbox List ───────────────────────────────────────────────────
const CheckboxList: React.FC<{ items: string[]; selected: string[]; onToggle: (item: string) => void }> = ({ items, selected, onToggle }) => (
  <div className="max-h-48 overflow-y-auto p-1">
    {items.length === 0 ? (
      <div className="flex items-center justify-center py-4"><span className="text-xs text-gray-400">No results</span></div>
    ) : (
      items.map((item) => (
        <label key={item} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer transition-colors" onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={selected.includes(item)} onChange={() => onToggle(item)} className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 cursor-pointer flex-shrink-0" />
          <span className="text-xs text-gray-700 truncate select-none">{item}</span>
        </label>
      ))
    )}
  </div>
);

// ─── Filter Dropdown ──────────────────────────────────────────────────────────
interface FilterDropdownProps {
  label: string; shortLabel: string; items: readonly string[];
  selected: string[]; onToggle: (item: string) => void;
  onSelectAll: () => void; onDeselectAll: () => void;
  isOpen: boolean; onToggleOpen: () => void;
  dropdownRef: React.RefObject<HTMLDivElement | null>; align?: "left" | "right";
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({ label, shortLabel, items, selected, onToggle, onSelectAll, onDeselectAll, isOpen, onToggleOpen, dropdownRef, align = "left" }) => {
  const [searchValue, setSearchValue] = useState('');
  const allSelected = selected.length === items.length;
  const noneSelected = selected.length === 0;

  const filteredItems = useMemo(() => {
    const term = searchValue.toLowerCase().trim();
    if (!term) return [...items] as string[];
    return (items as readonly string[]).filter((item) => item.toLowerCase().includes(term));
  }, [searchValue, items]);

  const handleToggleOpen = useCallback(() => {
    onToggleOpen();
    if (isOpen) setSearchValue('');
  }, [isOpen, onToggleOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button onClick={handleToggleOpen} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap font-medium ${allSelected ? "border-gray-200 bg-white hover:bg-gray-50 text-gray-700" : noneSelected ? "border-red-200 bg-red-50 text-red-600" : "border-blue-200 bg-blue-50 text-blue-700"}`}>
              <span>{shortLabel}:</span>
              <span>{allSelected ? "All" : noneSelected ? "None" : selected.length}</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {allSelected ? `All ${label} selected` : noneSelected ? `No ${label} selected` : `${selected.length} ${label} selected`}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {isOpen && (
        <div className={`absolute top-full mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden flex flex-col ${align === "right" ? "right-0" : "left-0"}`}>
          <DropdownHeader label={`Select ${label}`} onSelectAll={onSelectAll} onDeselectAll={onDeselectAll} />
          <DropdownSearchInput value={searchValue} onChange={setSearchValue} placeholder={`Search ${label.toLowerCase()}...`} />
          <div className="p-1 overflow-hidden">
            <CheckboxList items={filteredItems} selected={selected} onToggle={onToggle} />
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Main Panel ───────────────────────────────────────────────────────────────
interface SupplyChainPanelProps {
  dateFrom: string;
  dateTo: string;
}

const SupplyChainPanel: React.FC<SupplyChainPanelProps> = ({ dateFrom, dateTo }) => {
  // ── API Data State ────────────────────────────────────────────────────────
  const [items, setItems] = useState<SupplyChainNewsItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const lastFetchedDates = useRef<{ from: string; to: string } | null>(null);

  // ── Filter State ──────────────────────────────────────────────────────────
  const [selectedRawMaterials, setSelectedRawMaterials] = useState<string[]>([...SC_RAW_MATERIALS]);
  const [selectedEnergySources, setSelectedEnergySources] = useState<string[]>([...SC_ENERGY_SOURCES]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([...SC_LOCATIONS]);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch] = useDebounce(searchInput, 300);

  // ── Dropdown open state ───────────────────────────────────────────────────
  const [isRawMatOpen, setIsRawMatOpen] = useState(false);
  const [isEnergyOpen, setIsEnergyOpen] = useState(false);
  const [isLocationOpen, setIsLocationOpen] = useState(false);

  // ── Chatbot State ─────────────────────────────────────────────────────────
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatContext, setChatContext] = useState<any>(null);

  const rawMatRef = useRef<HTMLDivElement>(null);
  const energyRef = useRef<HTMLDivElement>(null);
  const locationRef = useRef<HTMLDivElement>(null);

  // ── Close dropdowns on outside click ─────────────────────────────────────
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (rawMatRef.current && !rawMatRef.current.contains(e.target as Node)) setIsRawMatOpen(false);
      if (energyRef.current && !energyRef.current.contains(e.target as Node)) setIsEnergyOpen(false);
      if (locationRef.current && !locationRef.current.contains(e.target as Node)) setIsLocationOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // ── Build filter params — only send when NOT all selected ─────────────────
  const buildFilterParams = useCallback(() => {
    const params: Record<string, any> = {};
    if (selectedRawMaterials.length > 0 && selectedRawMaterials.length < SC_RAW_MATERIALS.length) {
      params.matched_raw_materials = selectedRawMaterials;
    }
    if (selectedEnergySources.length > 0 && selectedEnergySources.length < SC_ENERGY_SOURCES.length) {
      params.matched_energy_sources = selectedEnergySources;
    }
    if (selectedLocations.length > 0 && selectedLocations.length < SC_LOCATIONS.length) {
      params.matched_locations = selectedLocations;
    }
    if (debouncedSearch.trim()) {
      params.keyword = debouncedSearch.trim();
    }
    return params;
  }, [selectedRawMaterials, selectedEnergySources, selectedLocations, debouncedSearch]);

  // ── Initial fetch (no filters) — only when dates change ──────────────────
  const fetchInitialData = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    if (lastFetchedDates.current?.from === dateFrom && lastFetchedDates.current?.to === dateTo) return;

    setIsLoading(true);
    setError(null);
    try {
      const result = await apiService.getSupplyChainNewsFeed({
        start_date: dateFrom,
        end_date: dateTo,
        limit: 50,
        offset: 0,
      });
      if (!result) return; // aborted
      setItems(result.data.map(mapToSCItem));
      setTotalCount(result.total_count);
      setHasMore(result.data.length === 50);
      setOffset(0);
      lastFetchedDates.current = { from: dateFrom, to: dateTo };
    } catch {
      // ✅ Set error — show "Error loading" not "No results"
      setError(`Failed to load supply chain news. Please try again.`);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  // ── Filter-triggered fetch — shows loader, resets list ───────────────────
  const fetchWithFilters = useCallback(async () => {
    if (!dateFrom || !dateTo || !lastFetchedDates.current) return;
    let wasAborted = false;
    setIsFiltering(true);
    setError(null); // ✅ clear previous error on new filter attempt
    try {
      const filterParams = buildFilterParams();
      const result = await apiService.getSupplyChainNewsFeed({
        start_date: dateFrom,
        end_date: dateTo,
        limit: 50,
        offset: 0,
        ...filterParams,
      });
      if (!result) { wasAborted = true; return; }
      // ✅ API succeeded — set items (may be empty, that's fine → shows "No results" message)
      setItems(result.data.map(mapToSCItem));
      setTotalCount(result.total_count);
      setHasMore(result.data.length === 50);
      setOffset(0);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        wasAborted = true;
      } else {
        // ✅ API failed — set error, clear stale items
        setError(`Failed to load supply chain news. Please try again.`);
        setItems([]);
      }
    } finally {
      if (!wasAborted) setIsFiltering(false);
    }
  }, [dateFrom, dateTo, buildFilterParams]);

  // ── Pagination fetch — appends to list ───────────────────────────────────
  const fetchMore = useCallback(async () => {
    if (!dateFrom || !dateTo || isLoadingMore || !hasMore) return;
    if ((offset + 50) >= totalCount) { setHasMore(false); return; }

    setIsLoadingMore(true);
    try {
      const filterParams = buildFilterParams();
      const result = await apiService.getSupplyChainNewsFeed({
        start_date: dateFrom,
        end_date: dateTo,
        limit: 50,
        offset: offset + 50,
        ...filterParams,
      });
      if (!result || result.data.length === 0) { setHasMore(false); return; }
      setItems(prev => [...prev, ...result.data.map(mapToSCItem)]);
      setOffset(prev => prev + 50);
      setHasMore(result.data.length === 50);
    } catch {
      // silent
    } finally {
      setIsLoadingMore(false);
    }
  }, [dateFrom, dateTo, isLoadingMore, hasMore, offset, totalCount, buildFilterParams]);

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => { fetchInitialData(); }, [fetchInitialData]);

  useEffect(() => { fetchWithFilters(); }, [selectedRawMaterials]);  // eslint-disable-line
  useEffect(() => { fetchWithFilters(); }, [selectedEnergySources]); // eslint-disable-line
  useEffect(() => { fetchWithFilters(); }, [selectedLocations]);     // eslint-disable-line
  useEffect(() => { fetchWithFilters(); }, [debouncedSearch]);       // eslint-disable-line

  // ── Toggle helpers ────────────────────────────────────────────────────────
  const toggleItem = useCallback((setter: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setter(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]);
  }, []);

  const handleAskAI = useCallback((item: SupplyChainNewsItem) => {
    setChatContext({
      type: "news",
      newsTitle: item.news_title,
      newsDescription: item.news_summary,
      newsSource: item.primary_source?.source_name || "Unknown",
      company: item.news_title,
      category: item.risk_category.join(', '),
      sentiment: '', impact: '', qna: '',
    });
    setIsChatOpen(true);
  }, []);

  const LIST_HEIGHT = 600;

  // ── Loading state (initial load) ──────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2" />
          <p className="text-muted-foreground text-sm">Loading supply chain news...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-red-500 text-sm font-medium">{error}</p>
          <button
            onClick={() => { setError(null); fetchInitialData(); }}
            className="text-xs text-blue-600 hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-2 space-y-4">
      {/* ── Filter Bar ────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm">
        <span className="text-xs font-semibold text-gray-500 mr-1">Filters:</span>

        {/* Raw Material Filter */}
        <FilterDropdown
          label="Raw Materials" shortLabel="Raw Material" items={SC_RAW_MATERIALS}
          selected={selectedRawMaterials}
          onToggle={(item) => toggleItem(setSelectedRawMaterials, item)}
          onSelectAll={() => setSelectedRawMaterials([...SC_RAW_MATERIALS])}
          onDeselectAll={() => setSelectedRawMaterials([])}
          isOpen={isRawMatOpen}
          onToggleOpen={() => { setIsRawMatOpen(p => !p); setIsEnergyOpen(false); setIsLocationOpen(false); }}
          dropdownRef={rawMatRef} align="left"
        />

        {/* Location Filter */}
        <FilterDropdown
          label="Locations" shortLabel="Location" items={SC_LOCATIONS}
          selected={selectedLocations}
          onToggle={(item) => toggleItem(setSelectedLocations, item)}
          onSelectAll={() => setSelectedLocations([...SC_LOCATIONS])}
          onDeselectAll={() => setSelectedLocations([])}
          isOpen={isLocationOpen}
          onToggleOpen={() => { setIsLocationOpen(p => !p); setIsRawMatOpen(false); setIsEnergyOpen(false); }}
          dropdownRef={locationRef} align="left"
        />

        {/* Energy Source Filter */}
        <FilterDropdown
          label="Energy Sources" shortLabel="Energy Source" items={SC_ENERGY_SOURCES}
          selected={selectedEnergySources}
          onToggle={(item) => toggleItem(setSelectedEnergySources, item)}
          onSelectAll={() => setSelectedEnergySources([...SC_ENERGY_SOURCES])}
          onDeselectAll={() => setSelectedEnergySources([])}
          isOpen={isEnergyOpen}
          onToggleOpen={() => { setIsEnergyOpen(p => !p); setIsRawMatOpen(false); setIsLocationOpen(false); }}
          dropdownRef={energyRef} align="left"
        />

        <div className="h-5 w-px bg-gray-200 mx-1" />

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search supply chain news..."
            className="h-8 w-52 pl-8 pr-8 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
          />
          {searchInput && (
            <button onClick={() => setSearchInput("")} className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full hover:bg-gray-200 flex items-center justify-center">
              <X className="h-3 w-3 text-gray-500" />
            </button>
          )}
        </div>

        {/* Count + date range */}
        <span className="ml-auto text-xs text-muted-foreground">
          {isFiltering ? (
            <span className="flex items-center gap-1">
              <span className="animate-spin inline-block h-3 w-3 border-b border-blue-500 rounded-full" />
              Filtering...
            </span>
          ) : (
            <>
              {totalCount} article{totalCount !== 1 ? "s" : ""}
              <span className="ml-1 text-gray-400">({dateFrom} – {dateTo})</span>
            </>
          )}
        </span>
      </div>

      {/* ── News List ─────────────────────────────────────────────────────── */}
      {isFiltering ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2" />
            <p className="text-muted-foreground text-sm">Applying filters...</p>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center space-y-2">
            <p className="text-muted-foreground">
              {searchInput ? `No results found for "${searchInput}"` : `No supply chain news found between ${dateFrom} and ${dateTo}`}
            </p>
            {searchInput && (
              <button onClick={() => setSearchInput("")} className="text-xs text-blue-600 hover:underline">Clear search</button>
            )}
          </div>
        </div>
      ) : (
        <>
          <SupplyChainList
            items={items}
            onAskAI={handleAskAI}
            height={LIST_HEIGHT}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={fetchMore}
          />

          {/* ── Bottom loading indicator (outside the virtual list) ──────── */}
          {isLoadingMore && (
            <div className="flex justify-center items-center py-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500" />
              <span className="ml-2 text-xs text-muted-foreground">Loading more articles...</span>
            </div>
          )}

          {/* ── End of list indicator ────────────────────────────────────── */}
          {!hasMore && items.length > 0 && (
            <div className="flex justify-center py-3">
              <span className="text-xs text-gray-400">All {totalCount} articles loaded</span>
            </div>
          )}
        </>
      )}

      <ChatbotModal isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} context={chatContext} />
    </div>
  );
};

export default SupplyChainPanel;