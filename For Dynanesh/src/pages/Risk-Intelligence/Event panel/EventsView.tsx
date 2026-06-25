import React, { useRef, useState, useCallback, useMemo } from "react";
import { FixedSizeList as List } from "react-window";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/card";
import {
  Loader2,
  ChevronDown,
  Search,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../../components/tooltip";
import type { RiskEvent, OpportunityEvent } from "../../../types/types";
import {
  getSeverityColor,
  getSeverityRangeLabel,
  PREDEFINED_CATEGORIES,
  PREDEFINED_COMPETITORS,
  PREDEFINED_SUPPLIERS,
  NO_SUPPLIER_SENTINEL,
  NO_COMPETITOR_SENTINEL,
  NO_CATEGORY_SENTINEL,  // ✅ ADD THIS
} from "../../../utils/eventHelpers";
import SearchBox from "./SearchBox";
import VirtualizedEventsList from "./VirtualizedEventsList";

// ─── Constants ────────────────────────────────────────────────────────────────
const ITEM_HEIGHT = 32;
const DROPDOWN_LIST_HEIGHT = 240;

// ─── Interfaces ───────────────────────────────────────────────────────────────
interface EventsViewProps {
  title: string;
  description: string;
  Icon: React.ElementType;
  iconColor: string;
  events: (RiskEvent | OpportunityEvent)[];
  severities: string[];
  severityCounts: Record<string, number>;
  onToggleSeverity: ((sev: any, isCtrlClick?: boolean) => void) | undefined;
  isRisk: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  isFiltering: boolean;   // NEW: true when a filter/search API call is in-flight
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedCategories: string[];
  onToggleCategory: (category: string) => void;
  onSelectAllCategories: () => void;
  onDeselectAllCategories: () => void;
  selectedCompetitors: string[];
  onToggleCompetitor: (competitor: string) => void;
  onSelectAllCompetitors: () => void;
  onDeselectAllCompetitors: () => void;
  onFetchMore: () => void;
  onAskAI: (item: RiskEvent | OpportunityEvent) => void;
  onLike: (item: RiskEvent | OpportunityEvent) => void;
  onDislike: (item: RiskEvent | OpportunityEvent) => void;
  selectedSuppliers: string[];
  onToggleSupplier: (supplier: string) => void;
  onSelectAllSuppliers: () => void;
  onDeselectAllSuppliers: () => void;
}

// ─── Reusable Dropdown Header ─────────────────────────────────────────────────
// ✅ Defined OUTSIDE EventsView so React never remounts it on re-render
interface DropdownHeaderProps {
  label: string;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}

const DropdownHeader: React.FC<DropdownHeaderProps> = ({ label, onSelectAll, onDeselectAll }) => (
  <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gray-50 shrink-0">
    <span className="text-xs font-semibold text-gray-700">{label}</span>
    <div className="flex gap-2">
      <button
        onClick={(e) => { e.stopPropagation(); onSelectAll(); }}
        className="text-xs text-blue-600 hover:text-blue-700 font-medium"
      >
        All
      </button>
      <span className="text-gray-300">|</span>
      <button
        onClick={(e) => { e.stopPropagation(); onDeselectAll(); }}
        className="text-xs text-blue-600 hover:text-blue-700 font-medium"
      >
        Clear
      </button>
    </div>
  </div>
);

// ─── Reusable Dropdown Search Input ──────────────────────────────────────────
// ✅ Defined OUTSIDE EventsView so React never remounts it on re-render
interface DropdownSearchInputProps {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}

const DropdownSearchInput: React.FC<DropdownSearchInputProps> = ({ value, onChange, placeholder }) => (
  <div className="px-2 py-1.5 border-b border-gray-100 shrink-0">
    <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-md border border-gray-200">
      <Search className="h-3 w-3 text-gray-400 shrink-0" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        placeholder={placeholder}
        className="text-xs bg-transparent outline-none w-full text-gray-700 placeholder-gray-400"
      />
      {value && (
        <button
          onClick={(e) => { e.stopPropagation(); onChange(''); }}
          className="text-gray-400 hover:text-gray-600 text-xs leading-none"
        >
          ✕
        </button>
      )}
    </div>
  </div>
);

// ─── Reusable Virtualized Checkbox List ───────────────────────────────────────
// ✅ Already outside — no change needed
interface VirtualizedCheckboxListProps {
  items: string[];
  selectedItems: string[];
  onToggle: (item: string) => void;
  sentinelValue?: string;
  sentinelLabel?: string;
  isSentinelSelected?: boolean;
  onToggleSentinel?: () => void;
}

const VirtualizedCheckboxList: React.FC<VirtualizedCheckboxListProps> = ({
  items,
  selectedItems,
  onToggle,
  sentinelValue,
  sentinelLabel,
  isSentinelSelected,
  onToggleSentinel,
}) => {
  const totalCount = items.length + (sentinelValue ? 1 : 0);
  const listHeight = Math.min(totalCount * ITEM_HEIGHT, DROPDOWN_LIST_HEIGHT);

  const Row = useCallback(
    ({ index, style }: { index: number; style: React.CSSProperties }) => {
      if (sentinelValue && index === 0) {
        return (
          <div style={style}>
            <label
              className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer transition-colors border-b border-gray-100"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={isSentinelSelected ?? false}
                onChange={onToggleSentinel}
                className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer flex-shrink-0"
              />
              <span className="text-xs text-gray-500 italic select-none truncate">
                {sentinelLabel}
              </span>
            </label>
          </div>
        );
      }

      const itemIndex = sentinelValue ? index - 1 : index;
      const item = items[itemIndex];
      if (!item) return null;

      return (
        <div style={style}>
          <label
            className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={selectedItems.includes(item)}
              onChange={() => onToggle(item)}
              className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer flex-shrink-0"
            />
            <span className="text-xs text-gray-700 select-none truncate">{item}</span>
          </label>
        </div>
      );
    },
    [items, selectedItems, onToggle, sentinelValue, sentinelLabel, isSentinelSelected, onToggleSentinel]
  );

  if (totalCount === 0) {
    return (
      <div className="flex items-center justify-center py-4">
        <span className="text-xs text-gray-400">No results</span>
      </div>
    );
  }

  return (
    <List
      height={listHeight}
      itemCount={totalCount}
      itemSize={ITEM_HEIGHT}
      width="100%"
      overscanCount={5}
    >
      {Row}
    </List>
  );
};

// ─── Main EventsView Component ────────────────────────────────────────────────
const EventsView: React.FC<EventsViewProps> = ({
  title,
  description,
  Icon,
  iconColor,
  events,
  severities,
  severityCounts,
  onToggleSeverity,
  isRisk,
  isLoading,
  isLoadingMore,
  hasMore,
  error,
  isFiltering,   // NEW
  searchTerm,
  onSearchChange,
  selectedCategories,
  onToggleCategory,
  onSelectAllCategories,
  onDeselectAllCategories,
  selectedCompetitors,
  onToggleCompetitor,
  onSelectAllCompetitors,
  onDeselectAllCompetitors,
  onFetchMore,
  onAskAI,
  onLike,
  onDislike,
  selectedSuppliers,
  onToggleSupplier,
  onSelectAllSuppliers,
  onDeselectAllSuppliers,
}) => {
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const competitorDropdownRef = useRef<HTMLDivElement>(null);
  const supplierDropdownRef = useRef<HTMLDivElement>(null);

  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isCompetitorDropdownOpen, setIsCompetitorDropdownOpen] = useState(false);
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);

  // ── In-dropdown search states (UI only — does NOT affect filter logic) ──────
  const [categorySearch, setCategorySearch] = useState('');
  const [competitorSearch, setCompetitorSearch] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');

  // ── Stable length constants for "All" comparison ────────────────────────────
  const ALL_COMPETITOR_OPTIONS_LENGTH = PREDEFINED_COMPETITORS.length + 1;
  const ALL_SUPPLIER_OPTIONS_LENGTH = PREDEFINED_SUPPLIERS.length + 1;
  const ALL_CATEGORY_OPTIONS_LENGTH = PREDEFINED_CATEGORIES.length + 1;  // ✅ ADD THIS

  // ── Filtered lists for virtualized display (search only filters what you SEE,
  //    NOT what is selected — filter logic in EventsPanel is untouched) ─────────
  const visibleCategories = useMemo(() => {
    const term = categorySearch.toLowerCase().trim();
    if (!term) return [...PREDEFINED_CATEGORIES] as string[];
    return (PREDEFINED_CATEGORIES as readonly string[]).filter((c) =>
      c.toLowerCase().includes(term)
    );
  }, [categorySearch]);

  const visibleCompetitors = useMemo(() => {
    const term = competitorSearch.toLowerCase().trim();
    if (!term) return [...PREDEFINED_COMPETITORS] as string[];
    return (PREDEFINED_COMPETITORS as readonly string[]).filter((c) =>
      c.toLowerCase().includes(term)
    );
  }, [competitorSearch]);

  const visibleSuppliers = useMemo(() => {
    const term = supplierSearch.toLowerCase().trim();
    if (!term) return [...PREDEFINED_SUPPLIERS] as string[];
    return (PREDEFINED_SUPPLIERS as readonly string[]).filter((s) =>
      s.toLowerCase().includes(term)
    );
  }, [supplierSearch]);

  // ── Close dropdowns on outside click + clear search when closing ─────────────
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCategoryDropdownOpen(false);
        setCategorySearch('');
      }
      if (
        competitorDropdownRef.current &&
        !competitorDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCompetitorDropdownOpen(false);
        setCompetitorSearch('');
      }
      if (
        supplierDropdownRef.current &&
        !supplierDropdownRef.current.contains(event.target as Node)
      ) {
        setIsSupplierDropdownOpen(false);
        setSupplierSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ── Toggle helpers that also close+clear search ──────────────────────────────
  const handleToggleCategoryDropdown = useCallback(() => {
    setIsCategoryDropdownOpen((prev) => {
      if (prev) setCategorySearch('');
      return !prev;
    });
  }, []);

  const handleToggleCompetitorDropdown = useCallback(() => {
    setIsCompetitorDropdownOpen((prev) => {
      if (prev) setCompetitorSearch('');
      return !prev;
    });
  }, []);

  const handleToggleSupplierDropdown = useCallback(() => {
    setIsSupplierDropdownOpen((prev) => {
      if (prev) setSupplierSearch('');
      return !prev;
    });
  }, []);

  return (
    <Card className="h-full" data-panel={isRisk ? 'risk' : 'opportunity'}>
      <CardHeader>
        {/* Title Row with Search */}
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Icon className={`h-5 w-5 ${iconColor}`} />
            {title}
          </CardTitle>
          <SearchBox
            value={searchTerm}
            onChange={onSearchChange}
            placeholder={isRisk ? "Search Risks..." : "Search Opportunity..."}
          />
        </div>

        <CardDescription className="mb-3">{description}</CardDescription>

        <div className="pt-2">
          <div className="flex items-center justify-between gap-2 flex-nowrap">
            {/* Severity Filter */}
            <div className="flex flex-wrap gap-1.5 items-center min-w-0 flex-1">
              <span className="text-xs text-muted-foreground shrink-0">Filter</span>
              {Object.keys(severityCounts).map((sev) => (
                <button
                  key={sev}
                  onClick={(e) => {
                    const isCtrlClick = e.ctrlKey || e.metaKey;
                    onToggleSeverity?.(sev, isCtrlClick);
                  }}
                  className={`text-xs px-2 py-0.5 rounded-full border transition-all ${
                    severities.includes(sev)
                      ? getSeverityColor(sev, isRisk)
                      : 'bg-transparent border-gray-200 text-muted-foreground hover:bg-accent hover:border-gray-300'
                  }`}
                >
                  {getSeverityRangeLabel(sev, isRisk)}
                </button>
              ))}
            </div>

            {/* ── Filter Dropdowns ─────────────────────────────────────────── */}
            <div className="flex items-center gap-1.5 shrink-0">

              {/* ── Category Dropdown ──────────────────────────────────────── */}
              <div className="relative" ref={categoryDropdownRef}>
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={handleToggleCategoryDropdown}
                        className="text-xs px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <span className="text-muted-foreground">Cat:</span>
                        <span className="font-medium">
                          {selectedCategories.length === ALL_CATEGORY_OPTIONS_LENGTH
                            ? 'All'
                            : selectedCategories.length === 0
                            ? 'Clear'
                            : selectedCategories.length}
                        </span>
                        <ChevronDown className={`h-3 w-3 transition-transform ${isCategoryDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="text-xs">
                        {selectedCategories.length === ALL_CATEGORY_OPTIONS_LENGTH
                          ? 'All categories selected'
                          : selectedCategories.length === 0
                          ? 'No categories selected'
                          : `${selectedCategories.length} categories selected`}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                {isCategoryDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 flex flex-col overflow-hidden">
                    <DropdownHeader
                      label="Select Categories"
                      onSelectAll={onSelectAllCategories}
                      onDeselectAll={onDeselectAllCategories}
                    />
                    <DropdownSearchInput
                      value={categorySearch}
                      onChange={setCategorySearch}
                      placeholder="Search categories..."
                    />
                    <div className="p-1">
                      {/* ✅ ADD sentinel props — same pattern as Competitor & Supplier */}
                      <VirtualizedCheckboxList
                        items={visibleCategories}
                        selectedItems={selectedCategories}
                        onToggle={onToggleCategory}
                        sentinelValue={NO_CATEGORY_SENTINEL}
                        sentinelLabel="(No Category)"
                        isSentinelSelected={selectedCategories.includes(NO_CATEGORY_SENTINEL)}
                        onToggleSentinel={() => onToggleCategory(NO_CATEGORY_SENTINEL)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ── Competitor Dropdown ────────────────────────────────────── */}
              <div className="relative" ref={competitorDropdownRef}>
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={handleToggleCompetitorDropdown}
                        className="text-xs px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <span className="text-muted-foreground">Comp:</span>
                        <span className="font-medium">
                          {selectedCompetitors.length === ALL_COMPETITOR_OPTIONS_LENGTH
                            ? 'All'
                            : selectedCompetitors.length === 0
                            ? 'Clear'
                            : selectedCompetitors.length}
                        </span>
                        <ChevronDown className={`h-3 w-3 transition-transform ${isCompetitorDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="text-xs">
                        {selectedCompetitors.length === ALL_COMPETITOR_OPTIONS_LENGTH
                          ? 'All competitors selected'
                          : selectedCompetitors.length === 0
                          ? 'No competitors selected'
                          : `${selectedCompetitors.length} competitors selected`}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                {isCompetitorDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 flex flex-col overflow-hidden">
                    <DropdownHeader
                      label="Select Competitors"
                      onSelectAll={onSelectAllCompetitors}
                      onDeselectAll={onDeselectAllCompetitors}
                    />
                    <DropdownSearchInput
                      value={competitorSearch}
                      onChange={setCompetitorSearch}
                      placeholder="Search competitors..."
                    />
                    <div className="p-1">
                      {/* Sentinel always visible regardless of search */}
                      <VirtualizedCheckboxList
                        items={visibleCompetitors}
                        selectedItems={selectedCompetitors}
                        onToggle={onToggleCompetitor}
                        sentinelValue={NO_COMPETITOR_SENTINEL}
                        sentinelLabel="(No Competitor)"
                        isSentinelSelected={selectedCompetitors.includes(NO_COMPETITOR_SENTINEL)}
                        onToggleSentinel={() => onToggleCompetitor(NO_COMPETITOR_SENTINEL)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ── Supplier Dropdown ──────────────────────────────────────── */}
              <div className="relative" ref={supplierDropdownRef}>
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={handleToggleSupplierDropdown}
                        className="text-xs px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <span className="text-muted-foreground">Supp:</span>
                        <span className="font-medium">
                          {selectedSuppliers.length === ALL_SUPPLIER_OPTIONS_LENGTH
                            ? 'All'
                            : selectedSuppliers.length === 0
                            ? 'Clear'
                            : selectedSuppliers.length}
                        </span>
                        <ChevronDown className={`h-3 w-3 transition-transform ${isSupplierDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="text-xs">
                        {selectedSuppliers.length === ALL_SUPPLIER_OPTIONS_LENGTH
                          ? 'All suppliers selected'
                          : selectedSuppliers.length === 0
                          ? 'No suppliers selected'
                          : `${selectedSuppliers.length} suppliers selected`}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                {isSupplierDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 flex flex-col overflow-hidden">
                    <DropdownHeader
                      label="Select Suppliers"
                      onSelectAll={onSelectAllSuppliers}
                      onDeselectAll={onDeselectAllSuppliers}
                    />
                    <DropdownSearchInput
                      value={supplierSearch}
                      onChange={setSupplierSearch}
                      placeholder="Search suppliers..."
                    />
                    <div className="p-1">
                      {/* Sentinel always visible regardless of search */}
                      <VirtualizedCheckboxList
                        items={visibleSuppliers}
                        selectedItems={selectedSuppliers}
                        onToggle={onToggleSupplier}
                        sentinelValue={NO_SUPPLIER_SENTINEL}
                        sentinelLabel="(No Supplier)"
                        isSentinelSelected={selectedSuppliers.includes(NO_SUPPLIER_SENTINEL)}
                        onToggleSentinel={() => onToggleSupplier(NO_SUPPLIER_SENTINEL)}
                      />
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-[400px]">
          {/* NEW: show loader whenever a filter/search fetch is in-flight */}
          {isFiltering ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-primary" />
                <p className="text-sm text-muted-foreground">
                  {searchTerm ? 'Searching...' : 'Applying filters...'}
                </p>
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-primary" />
                <p className="text-sm text-muted-foreground">Loading news feed...</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : events.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center py-8 text-muted-foreground">
                {searchTerm ? (
                  <div className="space-y-2">
                    <p>No results found for "{searchTerm}"</p>
                    <button
                      onClick={() => onSearchChange('')}
                      className="text-xs text-blue-600 hover:text-blue-700 underline"
                    >
                      Clear search to see all news
                    </button>
                  </div>
                ) : (
                  <p>{isRisk ? 'No risks found for selected filters' : 'No opportunities found for selected filters'}</p>
                )}
              </div>
            </div>
          ) : (
            <VirtualizedEventsList
              events={events}
              isRisk={isRisk}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              onFetchMore={onFetchMore}
              onAskAI={onAskAI}
              onLike={onLike}
              onDislike={onDislike}
              height={400}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default EventsView;