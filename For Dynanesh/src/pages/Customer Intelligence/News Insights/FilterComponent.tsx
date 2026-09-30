import React, { useState, useEffect, useRef } from "react";
import { Search, Calendar, ChevronDown, Flag, BarChart3, X } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { PREDEFINED_CATEGORIES } from "../../../utils/eventHelpers";

// Date range configuration
export const DATE_RANGE_OPTIONS = [
  { value: "Last 7 Days", label: "Last 7 Days", daysBack: 7 },
  { value: "Last 30 Days", label: "Last 30 Days", daysBack: 30 },
  { value: "Last 6 Months", label: "Last 6 Months", daysBack: 180 },
  { value: "Last 1 Year", label: "Last 1 Year", daysBack: 365 },
];

interface DashboardStats {
  articles_by_category: { category_name: string; count: number }[];
  ingestion_trend: { date: string; count: number }[];
  top_competitors: { competitor_name: string; count: number }[];
  total_news: number;
}

interface FilterComponentProps {
  showFlaggedOnly: boolean;
  setShowFlaggedOnly: (value: boolean) => void;
  dateRange: string;
  setDateRange: (value: string) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  selectedCategory?: string;
  setSelectedCategory?: (value: string) => void;
  showAnalytics: boolean;
  setShowAnalytics: (value: boolean) => void;
  analyticsData?: DashboardStats | null;
  isLoadingAnalytics?: boolean;
  /** Set to false to hide the "Filter by Category" row entirely (e.g. Important Updates page) */
  showCategoryFilter?: boolean;
}

// Format "2026-09-01" -> "09-01" to match the previous chart's x-axis style
function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length === 3) return `${parts[1]}-${parts[2]}`;
  return dateStr;
}

const FilterComponent: React.FC<FilterComponentProps> = ({
  showFlaggedOnly,
  setShowFlaggedOnly,
  dateRange,
  setDateRange,
  searchQuery,
  setSearchQuery,
  selectedCategory = "All",
  setSelectedCategory,
  showAnalytics,
  setShowAnalytics,
  analyticsData,
  isLoadingAnalytics,
  showCategoryFilter = true,
}) => {
  // Local, immediate input value — updates on every keystroke with no lag
  const [searchInput, setSearchInput] = useState(searchQuery);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep local input in sync if searchQuery is changed from outside (e.g. a reset button)
  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value); // instant UI update, no API call yet

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      setSearchQuery(value); // only this triggers the parent's fetch, after a pause
    }, 500);
  };

  const handleClearSearch = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setSearchInput("");
    setSearchQuery(""); // clear immediately, no need to wait for debounce
  };

  // Cleanup any pending timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleCategoryChange = (category: string) => setSelectedCategory?.(category);

  // Set default value for dateRange if not provided
  useEffect(() => {
    if (!dateRange) {
      setDateRange("Last 7 Days");
    }
  }, [dateRange, setDateRange]);

  // Derive chart-ready data from the API response
  const articlesByCategoryData =
    analyticsData?.articles_by_category.map((c) => ({
      name: c.category_name,
      value: c.count,
    })) || [];

  const topCompetitorsData =
    analyticsData?.top_competitors.map((c) => ({
      name: c.competitor_name,
      mentions: c.count,
    })) || [];

  const totalArticles = analyticsData?.total_news;
  const categoriesCount = articlesByCategoryData.length;

  // Helper function to format date as month (e.g., "Jan", "Feb")
  function formatDateAsMonth(dateStr: string, isLongRange: boolean): string {
    if (!isLongRange) return formatShortDate(dateStr); // Use existing short date format for shorter ranges

    const date = new Date(dateStr);
    return date.toLocaleString('default', { month: 'short' }); // e.g., "Jan", "Feb"
  }

  // Inside the FilterComponent, derive the isLongRange flag
  const isLongRange = dateRange === "Last 6 Months" || dateRange === "Last 1 Year";

  // Update ingestionTrendData to use the new formatting
  const ingestionTrendData =
    analyticsData?.ingestion_trend.map((t) => ({
      date: formatDateAsMonth(t.date, isLongRange),
      count: t.count,
    })) || [];

  return (
    <div className="w-full p-2 bg-white rounded-xl shadow-md space-y-4">
      {/* First Row: Search, Date Range, Show Flagged, Open Analytics */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[250px]">
          <input
            type="text"
            placeholder="Search headline, summary, OEM, tech, author, keyword..."
            className="w-full p-2 pl-10 pr-10 border-2 border-blue-100 rounded-xl text-blue-900 text-sm font-medium focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all duration-200 hover:border-indigo-300 hover:shadow-md"
            value={searchInput}
            onChange={handleSearchChange}
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
          {searchInput && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative min-w-[180px] shrink-0">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="w-full px-4 py-2 pl-10 pr-10 bg-white border-2 border-blue-100 rounded-xl text-blue-900 text-sm font-medium focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none transition-all duration-200 appearance-none hover:border-indigo-300 hover:shadow-md"
          >
            {DATE_RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
        </div>

        <button
          type="button"
          onClick={() => setShowFlaggedOnly(!showFlaggedOnly)}
          className={`inline-flex items-center justify-center gap-2 p-2 px-4 rounded-xl text-sm font-medium transition-all duration-200 shrink-0 ${showFlaggedOnly ? "bg-blue-600 text-white shadow-sm" : "bg-white text-blue-900 border-2 border-blue-100 hover:bg-blue-50 hover:border-blue-300"
            }`}
        >
          <Flag className={`h-4 w-4 ${showFlaggedOnly ? "text-white" : "text-blue-500"}`} />
          <span>Show Flagged Only</span>
        </button>

        <button
          type="button"
          onClick={() => setShowAnalytics(!showAnalytics)}
          className={`inline-flex items-center justify-center gap-2 p-2 px-4 rounded-xl text-sm font-medium transition-all duration-200 shrink-0 ${showAnalytics ? "bg-blue-600 text-white shadow-sm" : "bg-white text-blue-900 border-2 border-blue-100 hover:bg-blue-50 hover:border-blue-300"
            }`}
        >
          <BarChart3 className={`h-4 w-4 ${showAnalytics ? "text-white" : "text-blue-500"}`} />
          <span>{showAnalytics ? "Hide Analytics" : "Open Analytics"}</span>
        </button>
      </div>

      {/* Second Row: Filter by Category — only rendered when showCategoryFilter is true */}
    {showCategoryFilter && (
      <div className="flex items-start gap-2 w-full">
        <h3 className="font-medium text-blue-900 text-sm whitespace-nowrap pt-1">
          Filter by Category :-
        </h3>

        <div className="flex flex-wrap gap-1.5 flex-1">
          {["All", ...PREDEFINED_CATEGORIES].map((category) => {
            const isSelected = selectedCategory === category;

            return (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryChange(category)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all duration-200 ${isSelected ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100 hover:border-blue-300"
                  }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>
    )}

      {showAnalytics && (
        <div className="space-y-6">
          {isLoadingAnalytics ? (
            <div className="w-full p-8 bg-gray-50 rounded-lg text-center">
              <p className="text-sm font-medium text-gray-500">Loading analytics...</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-50 p-3 rounded-lg text-center">
                  <p className="text-xs text-gray-500">TOTAL ARTICLES</p>
                  <p className="text-2xl font-bold text-blue-600">{totalArticles}</p>
                </div>

                <div className="bg-gray-50 p-3 rounded-lg text-center">
                  <p className="text-xs text-gray-500">CATEGORIES</p>
                  <p className="text-2xl font-bold text-green-600">{categoriesCount}</p>
                </div>

                <div className="bg-gray-50 p-3 rounded-lg text-center">
                  <p className="text-xs text-gray-500">TOP COMPETITORS</p>
                  <p className="text-2xl font-bold text-purple-600">{topCompetitorsData.length}</p>
                </div>

                <div className="bg-gray-50 p-3 rounded-lg text-center">
                  <p className="text-xs text-gray-500">DATE POINTS</p>
                  <p className="text-2xl font-bold text-orange-600">{ingestionTrendData.length}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-sm font-bold text-blue-800 mb-3">ARTICLES BY CATEGORY</h3>
                  {articlesByCategoryData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={articlesByCategoryData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis
                          dataKey="name"
                          type="category"
                          width={90}
                          tick={{ fontSize: 12 }}
                        />
                        <Tooltip />
                        <Bar dataKey="value" fill="#3B82F6" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-8">No category data available</p>
                  )}
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-sm font-bold text-blue-800 mb-3">NEWS INGESTION TREND</h3>
                  {ingestionTrendData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={ingestionTrendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Area type="monotone" dataKey="count" stroke="#3B82F6" fill="#3B82F6" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-8">No ingestion data available</p>
                  )}
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-sm font-bold text-blue-800 mb-3">TOP COMPETITORS MENTIONED</h3>
                  {topCompetitorsData.length > 0 ? (
                    <div className="w-full overflow-x-auto">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={topCompetitorsData} margin={{ left: 10, right: 10, bottom: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10 }}
                            interval={0}
                            angle={-35}
                            textAnchor="end"
                            height={50}
                          />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="mentions" fill="#10B981" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-8">No competitor data available</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default FilterComponent;