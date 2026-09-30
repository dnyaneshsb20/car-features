import { useState } from "react";
import {
  FileJson,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  Loader2
} from "lucide-react";
import { exportPpt } from "./vocApi";

interface HeaderProps {
  currentView: string;
  geography: string;
  lastUpdated: string;
  category: string;
  isIngesting: boolean;
  setIsIngesting: (val: boolean) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  hasCustomData: boolean;
  onDownloadJson: () => void;
  models: { car_model: string; reviewCount: number }[];
  selectedModel?: string;
  onModelChange: (carModel: string) => void;
  spiroType: "risk" | "opportunity";
  setSpiroType: (value: "risk" | "opportunity") => void;
}

export default function CustomerIntelligenceHeader({
  currentView,
  isIngesting,
  setIsIngesting,
  onRefresh,
  isRefreshing,
  hasCustomData,
  onDownloadJson,
  models,
  selectedModel,
  onModelChange,
  spiroType,
  setSpiroType
}: HeaderProps) {
  const [isExportingPpt, setIsExportingPpt] = useState(false);

  const handleExportPpt = async () => {
    if (isExportingPpt) return;
    setIsExportingPpt(true);
    try {
      await exportPpt(selectedModel);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to export PPT. Please try again.");
    } finally {
      setIsExportingPpt(false);
    }
  };

  // Translate view id into readable title
  const getTitle = () => {
    switch (currentView) {
      case "important-updates": return "Important Updates";
      case "news-insights": return "News Insights";
      case "study-setup": return "Study Setup & Platform Metrics";
      case "framework": return "Insights Mining Taxonomy Framework";
      case "category-drivers": return "Category Drivers & Sentiment Matrix";
      case "category-progression": return "Category Drivers Time Series Progression";
      case "health-overview": return "Brand Health Benchmarks & Sentiment Splits";
      case "imagery-map": return "Brand Imagery Mapping Matrix";
      case "altroz-drivers": return "Detailed Driver Breakdown";
      case "altroz-attribute-map": return "Brand Attribute Positioning Map";
      case "altroz-aura": return "Brand Aura (Visual Word-Wheel)";
      case "triangulation": return "Triangulation: Conversations, Search, and GenAI";
      case "recommendations": return "MECE Engineering & Product Planning Recommendations";
      case "genai-narrative": return "GenAI Strategic Driver Narrative Analysis";
      default: return "Automotive Intelligence Dashboard";
    }
  };

  return (
    <div className="flex flex-col shrink-0 sticky top-0 z-30 w-full">
      {/* Tier 1: Top Navigation Bar (White Theme) */}
      {/* 
      <header className="h-14 bg-white text-slate-900 flex items-center justify-between px-6 border-b border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-xs font-display tracking-tight text-white shadow-sm">
            TM
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-bold tracking-tight uppercase font-display leading-tight">Core Intelligence Engine</h1>
            <p className="text-[10px] text-slate-500 font-medium">Automotive Intelligence Platform | Live Dataset</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-50 rounded-full border border-slate-200">
            <span className={`w-2 h-2 rounded-full ${isRefreshing ? "bg-amber-400 animate-pulse" : "bg-emerald-500"}`}></span>
            <span className="text-[11px] font-medium text-slate-600">
              {isRefreshing ? "Refreshing from backend..." : "Live: Backend-computed dataset"}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-500 flex items-center gap-3">
            <span>GEO: <strong className="text-slate-800 font-medium">{geography}</strong></span>
            <span className="text-slate-300">|</span>
            <span>CAT: <strong className="text-slate-800 font-medium">{category}</strong></span>
            <span className="text-slate-300">|</span>
            <span className="hidden sm:inline">UPDATED: {lastUpdated}</span>
          </div>
        </div>
      </header>
      */}

      {/* Tier 2: Control Ribbon (White Theme) */}
      <div className="h-14 bg-white border-b border-slate-200 flex items-center px-6 justify-between">
        {/* Left Side: Current View Title & Ingestion Alerts */}
        <div className="flex items-center gap-3 overflow-hidden">
          <h2 id="header-view-title" className="font-bold text-slate-900 text-sm font-display tracking-tight truncate">
            {getTitle()}
          </h2>
          {hasCustomData && (
            <span className="shrink-0 flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" /> New Data Ingested & Recomputed
            </span>
          )}
        </div>

        {/* Center: Risk/Opportunity Tabs (Only for news-insights) */}
        {currentView === "news-insights" && (
          <div className="flex items-center justify-center absolute left-1/2 -translate-x-1/2">
            <div className="flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => setSpiroType("risk")}
                className={`px-5 py-1.5 rounded-md text-xs font-bold transition-all ${spiroType === "risk"
                  ? "bg-red-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white"
                  }`}
              >
                Risk
              </button>

              <button
                type="button"
                onClick={() => setSpiroType("opportunity")}
                className={`px-5 py-1.5 rounded-md text-xs font-bold transition-all ${spiroType === "opportunity"
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white"
                  }`}
              >
                Opportunity
              </button>
            </div>
          </div>
        )}

        {/* Right Side: Model Selector, Ingestion, Refresh, Export (Only for non-news-insights views) */}
        {currentView !== "news-insights" && (
          <div className="flex items-center gap-2 shrink-0">
            {models.length > 0 && (
              <select
                id="model-selector"
                value={selectedModel || ""}
                onChange={(e) => onModelChange(e.target.value)}
                className="bg-white border border-slate-200 text-xs text-slate-700 font-semibold rounded px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer hover:bg-slate-50 transition-colors"
              >
                {models.map((m) => (
                  <option key={m.car_model} value={m.car_model}>
                    {m.car_model} ({m.reviewCount})
                  </option>
                ))}
              </select>
            )}

            {/* Toggle Ingestion Core */}
            <button
              id="toggle-ingestion-btn"
              onClick={() => setIsIngesting(!isIngesting)}
              disabled={true}
              title="Ingestion is currently disabled for production"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-all duration-150 border opacity-50 cursor-not-allowed ${isIngesting
                ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                : "bg-slate-100 border-slate-200 text-slate-700"
                }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isIngesting ? "Hide Data Ingestion" : "Ingest New Reviews"}</span>
            </button>

            {/* Refresh from backend */}
            <button
              id="refresh-data-btn"
              onClick={onRefresh}
              title="Re-fetch the dashboard from the backend"
              disabled={isRefreshing}
              className="flex items-center justify-center px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-semibold gap-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            {/* Download JSON Schema */}
            <button
              id="export-json-btn"
              onClick={onDownloadJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold"
            >
              <FileJson className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Export Schema JSON</span>
              <span className="sm:hidden">JSON</span>
            </button>

            {/* Export PPT */}
            <button
              id="export-ppt-btn"
              onClick={handleExportPpt}
              disabled={isExportingPpt}
              title="Generate and download a PowerPoint summary of the current dashboard"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold shadow-sm disabled:opacity-60 disabled:cursor-wait transition-colors"
            >
              {isExportingPpt ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPpt ? "Generating..." : "Export to PPT"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
