import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Tabs, TabsList, TabsTrigger } from "./tabs";
import { Calendar, X, ChevronDown, Lock } from "lucide-react";
import { formatCompactDate } from "../utils/utils";
import type { RootState } from "../store/store";
import { canAccessSection } from "../config/permissions";
import type { MainSection } from "../config/permissions";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

type TabValue = "1d" | "7d" | "30d" | "6m" | "1y" | "custom";

const Subheader: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // ── Role from Redux ────────────────────────────────────────────────────────
  const selectedRole = useSelector((state: RootState) => state.user.selectedRole);

  const [isScrolled, setIsScrolled] = useState(false);
  const [isNavHovered, setIsNavHovered] = useState(false);

  const [daysBack, setDaysBack] = useState<number>(
    parseInt(searchParams.get("daysBack") || "7")
  );
  const [activeTab, setActiveTab] = useState<TabValue>(
    (searchParams.get("period") as TabValue) || "7d"
  );
  const [dateFrom, setDateFrom] = useState<string>(
    searchParams.get("dateFrom") || ""
  );
  const [dateTo, setDateTo] = useState<string>(
    searchParams.get("dateTo") || ""
  );
  const [isCustomDateRange, setIsCustomDateRange] = useState<boolean>(
    searchParams.get("period") === "custom"
  );
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  // ── Disable date filter on Marketing Intelligence & Price Intelligence ────────────
  const isDateFilterDisabled =
    location.pathname.includes("/marketing-intelligence") ||
    location.pathname.includes("/price-intelligence") ||
    location.pathname.includes("/brand-intelligence") ||
    location.pathname.includes("/customer-intelligence") ||
    location.pathname.includes("/strategicintelligence");

  // Close date picker if user navigates to a page with its own date filter
  useEffect(() => {
    if (isDateFilterDisabled) {
      setShowDatePicker(false);
    }
  }, [isDateFilterDisabled]);

  // Determine active source from URL
  const getActiveSource = (): "news" | "research" | "competitive" | "supplychain" | "audit" => {
    if (location.pathname.includes("/competitiveintelligence")) return "competitive";
    if (location.pathname.includes("/strategicintelligence")) return "research";
    if (location.pathname.includes("/supplychainintelligence")) return "supplychain";
    if (location.pathname.includes("/auditintelligence")) return "audit";
    return "news";
  };

  const [activeSource, setActiveSource] = useState<
    "news" | "research" | "competitive" | "supplychain" | "audit"
  >(getActiveSource());

  // Keep activeSource in sync with URL
  useEffect(() => {
    setActiveSource(getActiveSource());
  }, [location.pathname]);

  // Scroll detection
  useEffect(() => {
    let timeoutId: number;

    const handleScroll = () => {
      clearTimeout(timeoutId);

      timeoutId = setTimeout(() => {
        const scrollThreshold = 150;
        const currentScrollY = window.scrollY;
        if (currentScrollY > scrollThreshold && !isScrolled) setIsScrolled(true);
        else if (currentScrollY < scrollThreshold - 50 && isScrolled) setIsScrolled(false);
      }, 50);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isScrolled]);

  // Initialize URL params on mount
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    let hasChanges = false;
    if (!params.has("daysBack")) { params.set("daysBack", "7"); hasChanges = true; }
    if (!params.has("period")) { params.set("period", "7d"); hasChanges = true; }
    if (hasChanges) setSearchParams(params, { replace: true });
  }, []);

  // Update URL params when date range changes
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    params.set("daysBack", daysBack.toString());
    params.set("period", activeTab);

    if (isCustomDateRange && dateFrom && dateTo) {
      params.set("dateFrom", dateFrom);
      params.set("dateTo", dateTo);
    } else {
      params.delete("dateFrom");
      params.delete("dateTo");
    }

    setSearchParams(params, { replace: true });
  }, [daysBack, activeTab, isCustomDateRange, dateFrom, dateTo]);

  const handleTabChange = (val: string) => {
    if (isDateFilterDisabled) return;
    const map: Record<string, number> = { "1d": 1, "7d": 7, "30d": 30, "6m": 180, "1y": 365 };
    setActiveTab(val as TabValue);
    setDaysBack(map[val] || 7);
    setIsCustomDateRange(false);
    setDateFrom("");
    setDateTo("");
    setShowDatePicker(false);
  };

  const handleApplyDateRange = () => {
    if (dateFrom && dateTo) {
      setIsCustomDateRange(true);
      setShowDatePicker(false);
      setActiveTab("custom");
    }
  };

  const handleClearDateRange = () => {
    setDateFrom("");
    setDateTo("");
    setIsCustomDateRange(false);
    setDaysBack(7);
    setActiveTab("7d");
    setShowDatePicker(false);
  };

  const handleSourceChange = (source: "news" | "research" | "competitive" | "supplychain" | "audit") => {
    // Map source to section key for permission check
    const sectionMap: Record<string, MainSection> = {
      competitive: "competitiveintelligence",
      news: "riskintelligence",
      research: "strategicintelligence",
      supplychain: "supplychainintelligence",
      audit: "auditintelligence",
    };
    if (!canAccessSection(selectedRole, sectionMap[source])) return;

    setActiveSource(source);
    const params = new URLSearchParams(searchParams);
    const newParams = new URLSearchParams();
    newParams.set("daysBack", params.get("daysBack") || daysBack.toString());
    newParams.set("period", params.get("period") || activeTab);
    if (isCustomDateRange && dateFrom && dateTo) {
      newParams.set("dateFrom", dateFrom);
      newParams.set("dateTo", dateTo);
    }

    switch (source) {
      case "news": navigate(`/spiroai-pv/riskintelligence?${newParams.toString()}`); break;
      case "research": navigate(`/spiroai-pv/strategicintelligence?${newParams.toString()}`); break;
      case "competitive": navigate(`/spiroai-pv/competitiveintelligence?${newParams.toString()}`); break;
      case "supplychain": navigate(`/spiroai-pv/supplychainintelligence?${newParams.toString()}`); break;
      case "audit": navigate(`/spiroai-pv/auditintelligence?${newParams.toString()}`); break;
    }
  };

  const getCompactDateDisplay = (): string => {
    if (isDateFilterDisabled) return "Page managed";
    if (isCustomDateRange && dateFrom && dateTo)
      return `${formatCompactDate(dateFrom)} - ${formatCompactDate(dateTo)}`;
    const labels: Record<string, string> = { "1d": "Today", "7d": "Last 7 Days", "30d": "Last 30 Days", "6m": "Last 6 Months", "1y": "Last Year" };
    return labels[activeTab] ?? "Custom Date";
  };

  const getCompactSourceDisplay = (): string => {
    const labels: Record<string, string> = { competitive: "Competitive Intelligence", research: "Strategic Intelligence", news: "Risk Intelligence", supplychain: "Supply Chain Intelligence", audit: "Audit Intelligence" };
    return labels[activeSource] ?? "Competitive Intelligence";
  };

  // ── Render a main-section navigation button with permission awareness ──────
  const renderSourceButton = (
    source: "competitive" | "news" | "research" | "supplychain" | "audit",
    label: string,
    section: MainSection
  ) => {
    const isActive = activeSource === source;
    const isAllowed = canAccessSection(selectedRole, section);

    // ✅ NEW: Visual styling for restricted tabs
    const buttonClass = ` p-1 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
      isActive
        ? "bg-gradient-to-br from-blue-600 to-green-500 text-white shadow-sm"
        : isAllowed
        ? "text-foreground/70 hover:text-foreground hover:bg-white/50 cursor-pointer"
        : "bg-red-50 text-red-400 cursor-not-allowed border border-red-200"
    }`;

    const button = (
      <button
        onClick={() => isAllowed && handleSourceChange(source)}
        className={buttonClass}
        disabled={!isAllowed}
        aria-disabled={!isAllowed}
      >
        {label}
        {/* ✅ Lock icon for restricted tabs */}
        {!isAllowed && <Lock className="h-3.5 w-3.5 flex-shrink-0" />}
      </button>
    );

    // Show tooltip only when disabled due to role restriction
    if (!isAllowed) {
      return (
        <TooltipProvider key={source}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span>{button}</span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              You don't have access to {label}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return <React.Fragment key={source}>{button}</React.Fragment>;
  };

  return (
    <div
      className={`sticky z-40 bg-background border-b transition-all duration-300 ${
        isScrolled && !isNavHovered ? "shadow-sm" : "shadow-md"
      }`}
      style={{ top: "64px" }}
      onMouseEnter={() => setIsNavHovered(true)}
      onMouseLeave={() => setIsNavHovered(false)}
    >
      <Tabs value={isCustomDateRange ? "custom" : activeTab} onValueChange={handleTabChange}>
        {/* Expanded View */}
        <div className={`transition-all duration-300 ${isScrolled && !isNavHovered ? "max-h-0 opacity-0" : "max-h-32 opacity-100"}`}>
          <div className="flex justify-between items-center py-3 px-8 gap-4">

            {/* Left: Time Period Tabs — disabled on Marketing Intelligence & Price Intelligence */}
            <div
              className={`flex items-center gap-3 transition-opacity duration-200 ${
                isDateFilterDisabled ? "opacity-40 pointer-events-none select-none" : ""
              }`}
            >
              <TabsList className="rounded-full bg-muted p-1 shadow-sm">
                {(["1d", "7d", "30d", "6m", "1y"] as const).map((val) => (
                  <TabsTrigger
                    key={val}
                    value={val}
                    disabled={isDateFilterDisabled}
                    className="rounded-full px-3 py-1.5 text-sm"
                  >
                    {{ "1d": "Today", "7d": "7 Days", "30d": "30 Days", "6m": "6 Months", "1y": "1 Year" }[val]}
                  </TabsTrigger>
                ))}
              </TabsList>

              {/* Custom Date */}
              <div className="relative">
                {isCustomDateRange ? (
                  <div className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-sm">
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm font-medium">{dateFrom} to {dateTo}</span>
                    <button
                      onClick={handleClearDateRange}
                      disabled={isDateFilterDisabled}
                      className="ml-1 hover:bg-primary-foreground/20 rounded-full p-0.5"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => !isDateFilterDisabled && setShowDatePicker(!showDatePicker)}
                    disabled={isDateFilterDisabled}
                    className="flex items-center gap-2 px-4 py-2 rounded-full border-2 border-dashed border-muted-foreground/30 hover:border-muted-foreground/50 hover:bg-muted/50 transition-all disabled:cursor-not-allowed"
                  >
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">Custom Date</span>
                  </button>
                )}

                {showDatePicker && !isCustomDateRange && !isDateFilterDisabled && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowDatePicker(false)} />
                    <div className="absolute top-full left-0 mt-2 bg-background border rounded-xl shadow-xl p-4 z-50 min-w-[320px]">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold pb-2 border-b">
                          <Calendar className="h-4 w-4" /> Select Date Range
                        </div>
                        {(["From", "To"] as const).map((label) => (
                          <div key={label} className="space-y-2">
                            <label className="text-xs font-medium text-muted-foreground">{label} Date</label>
                            <input
                              type="date"
                              value={label === "From" ? dateFrom : dateTo}
                              onChange={(e) =>
                                label === "From" ? setDateFrom(e.target.value) : setDateTo(e.target.value)
                              }
                              className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                            />
                          </div>
                        ))}
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={handleApplyDateRange}
                            disabled={!dateFrom || !dateTo}
                            className="flex-1 px-4 py-2 bg-gradient-to-br from-blue-600 to-green-500 text-white rounded-lg text-sm font-medium hover:from-blue-700 hover:to-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Apply
                          </button>
                          <button
                            onClick={() => setShowDatePicker(false)}
                            className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right: Source Tabs */}
            <div className="flex gap-1 bg-gradient-to-r from-blue-600/10 to-green-500/10 p-1 rounded-full shadow-sm border border-blue-600/20">
              {renderSourceButton("competitive", "Competitive\nIntelligence", "competitiveintelligence")}
              {renderSourceButton("supplychain", "SupplyChain\nIntelligence", "supplychainintelligence")}
              {renderSourceButton("news", "Risk\nIntelligence", "riskintelligence")}
              {renderSourceButton("research", "Strategic\nIntelligence", "strategicintelligence")}
              {renderSourceButton("audit", "Audit\nIntelligence", "auditintelligence")}
            </div>
          </div>
        </div>

        {/* Compressed View */}
        <div className={`transition-all duration-300 overflow-hidden ${isScrolled && !isNavHovered ? "max-h-14 opacity-100" : "max-h-0 opacity-0"}`}>
          <div className="flex justify-between items-center py-2 px-8">
            <div className="flex items-center gap-4">
              <div className={`flex items-center gap-2 text-sm font-medium ${isDateFilterDisabled ? "opacity-40" : ""}`}>
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{getCompactDateDisplay()}</span>
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="text-sm font-medium text-muted-foreground">
                {getCompactSourceDisplay()}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Hover to expand</span>
              <ChevronDown className="h-3 w-3 animate-bounce" />
            </div>
          </div>
        </div>
      </Tabs>
    </div>
  );
};

export default Subheader;