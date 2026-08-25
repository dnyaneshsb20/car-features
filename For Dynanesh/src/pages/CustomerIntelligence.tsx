import { useState, useEffect, useCallback } from "react";
import { fetchDashboard, fetchModels } from "./Customer Intelligence/vocApi";
import type { MavenmagnetDashboardData } from "../types/customerIntelligence";
import CustomerIntelligenceViews from "./Customer Intelligence/CustomerIntelligenceViews";
import CustomerIntelligenceIngestionPanel from "./Customer Intelligence/CustomerIntelligenceIngestionPanel";
import CustomerIntelligenceHeader from "./Customer Intelligence/CustomerIntelligenceHeader";
import CustomerIntelligenceSidebar from "./Customer Intelligence/CustomerIntelligenceSidebar";

export default function CustomerIntelligence() {
  const [currentView, setCurrentView] = useState<string>("business-objective");
  const [activeData, setActiveData] = useState<MavenmagnetDashboardData | null>(null);
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Model selector - populated from the backend's real distinct car_model list
  const [models, setModels] = useState<{ car_model: string; reviewCount: number }[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | undefined>(undefined);

  // Shows a transient "just ingested" badge after a successful upload
  const [recentlyIngested, setRecentlyIngested] = useState<boolean>(false);

  const loadDashboard = useCallback(async (carModel?: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchDashboard(carModel);
      setActiveData(data);
    } catch (err: any) {
      console.error(err);
      setLoadError(
        err.message ||
          "Could not reach the VOC backend. Is it running at the configured API base URL?"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // On mount: fetch the list of models available in the real dataset, pick
  // the highest-volume one as the default, then load its dashboard.
  useEffect(() => {
    (async () => {
      try {
        const modelList = await fetchModels();
        setModels(modelList);
        const defaultModel = modelList[0]?.car_model;
        setSelectedModel(defaultModel);
        await loadDashboard(defaultModel);
      } catch (err: any) {
        console.error(err);
        setLoadError(
          err.message ||
            "Could not reach the VOC backend. Is it running at the configured API base URL?"
        );
        setIsLoading(false);
      }
    })();
  }, [loadDashboard]);

  const handleModelChange = (carModel: string) => {
    setSelectedModel(carModel);
    loadDashboard(carModel);
  };

  // Called after IngestionPanel successfully uploads a new file to /api/ingest
  const handleIngested = async () => {
    setRecentlyIngested(true);
    setIsIngesting(false);
    await loadDashboard(selectedModel); // refresh with the newly appended real data
    setTimeout(() => setRecentlyIngested(false), 8000);
  };

  const handleRefresh = () => {
    loadDashboard(selectedModel);
  };

  const handleDownloadJson = () => {
    if (!activeData) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeData, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `voc_analysis_${selectedModel ?? "all"}_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // --- Loading / error states ---
  if (isLoading && !activeData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-blue-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-500">Loading live dataset from VOC backend...</p>
        </div>
      </div>
    );
  }

  if (loadError && !activeData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3 bg-white border border-rose-200 rounded-lg p-6 shadow-sm">
          <p className="font-bold text-rose-700 text-sm">Could not load dashboard data</p>
          <p className="text-xs text-slate-500">{loadError}</p>
          <p className="text-xs text-slate-400">
            Make sure the FastAPI backend is running (<code>uvicorn app.main:app --port 8000</code>)
            and <code>VITE_API_BASE_URL</code> points at it.
          </p>
          <button
            onClick={() => loadDashboard(selectedModel)}
            className="px-4 py-2 rounded bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!activeData) return null;

  return (
    <div className="flex h-[calc(100vh-128px)] overflow-hidden">
      {/* Sidebar - Fixed height with independent scroll */}
      <div className="flex-shrink-0 h-full border-r border-gray-200 bg-white">
        <CustomerIntelligenceSidebar
          currentView={currentView}
          setCurrentView={setCurrentView}
          postsCount={activeData.mavenmagnet_dashboard_mapping.postsAggregated}
          selectedModel={selectedModel || "Altroz"}
        />
      </div>

      {/* Main Content Area - Independent scroll */}
      <div className="flex-1 h-full overflow-y-auto bg-slate-50">
        {/* Header */}
        <CustomerIntelligenceHeader
          currentView={currentView}
          geography={activeData.mavenmagnet_dashboard_mapping.geography}
          lastUpdated={activeData.mavenmagnet_dashboard_mapping.lastUpdatedDate}
          category={activeData.mavenmagnet_dashboard_mapping.category}
          isIngesting={isIngesting}
          setIsIngesting={setIsIngesting}
          onRefresh={handleRefresh}
          isRefreshing={isLoading}
          hasCustomData={recentlyIngested}
          onDownloadJson={handleDownloadJson}
          models={models}
          selectedModel={selectedModel}
          onModelChange={handleModelChange}
        />

        {/* Workspace Body */}
        <main className="flex-1 p-3 space-y-4">
          {loadError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs font-semibold text-amber-700">
              Last refresh failed: {loadError}. Showing previously loaded data.
            </div>
          )}

          {/* Optional Ingestion Core panel */}
          {isIngesting && (
            <CustomerIntelligenceIngestionPanel
              onIngested={handleIngested}
              onClose={() => setIsIngesting(false)}
            />
          )}

          {/* Active View content */}
          <div className="transition-all duration-300">
            <CustomerIntelligenceViews currentView={currentView} data={activeData} />
          </div>
        </main>
      </div>
    </div>
  );
}