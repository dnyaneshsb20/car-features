import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BASE_URL } from './BrandIntelligence';
import { AlertTriangle, CheckCircle, CarFront, Search, LayoutGrid, Zap, Car } from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';


ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface Alert {
  tata_model: string;
  tata_variant: string | null;
  rival_oem: string;
  rival_model: string;
  rival_variant: string | null;
  feature: string;
  category: string;
  rival_price: number;
  tata_price: number | null;
  tata_price_range: { min: number; max: number; currency: string } | null;
  gap: number | null;
  weight: number;
}

interface GroupedAlert {
  feature: string;
  category: string;
  weight: number;
  tataModels: {
    [tataModel: string]: {
      tata_variant: string | null;
      tata_price: number | null;
      tata_price_range: { min: number; max: number; currency: string } | null;
      rivals: {
        rival_oem: string;
        rival_model: string;
        rival_variant: string | null;
        rival_price: number;
        gap: number | null;
      }[];
    }
  }
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];

const CompetitiveGapAlerts = ({ vehicleType = "ICE" }: { vehicleType?: string }) => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  
  const [selectedModel, setSelectedModel] = useState<string>("All");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedFeature, setSelectedFeature] = useState<string>("All");

  useEffect(() => {
    fetchAlerts();
  }, [vehicleType]);

  const fetchAlerts = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.post(`${BASE_URL}/market-alerts`, {
        module: 'alerts',
        action: 'get_all',
        vehicle_type: vehicleType
      });
      setAlerts(res.data.alerts || []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Failed to load alerts");
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedCategory(e.target.value);
    setSelectedFeature("All");
  };

  // Unique Dropdown Values
  const uniqueTataModels = ["All", ...Array.from(new Set(alerts.map(a => a.tata_model))).sort()];
  const uniqueCategories = ["All", ...Array.from(new Set(alerts.map(a => a.category))).sort()];
  
  const relevantFeatures = selectedCategory === "All" 
    ? alerts.map(a => a.feature) 
    : alerts.filter(a => a.category === selectedCategory).map(a => a.feature);
  const uniqueFeatures = ["All", ...Array.from(new Set(relevantFeatures)).sort()];

  // Filtering
  const filteredAlerts = alerts.filter(a => {
    const matchModel = selectedModel === "All" || a.tata_model === selectedModel;
    const matchCat = selectedCategory === "All" || a.category === selectedCategory;
    const matchFeat = selectedFeature === "All" || a.feature === selectedFeature;
    return matchModel && matchCat && matchFeat;
  });

  // Chart Data Preparation (Line Graph)
  const chartLabels: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartDatasets: any[] = [];

  if (selectedModel !== "All") {
    const modelAlerts = alerts.filter(a => a.tata_model === selectedModel);
    
    // Unique Features for X-Axis
    const uniqueFeats = Array.from(new Set(modelAlerts.map(a => a.feature)));
    chartLabels.push(...uniqueFeats);

    // TATA Dataset
    const tataData = uniqueFeats.map(feat => {
      const alert = modelAlerts.find(a => a.feature === feat);
      return alert && alert.tata_price !== null ? alert.tata_price : null;
    });

    chartDatasets.push({
      label: `TATA ${selectedModel}`,
      data: tataData,
      borderColor: '#3B82F6', // Prominent Blue
      backgroundColor: '#3B82F6',
      borderWidth: 4,
      pointRadius: 6,
      pointHoverRadius: 8,
      tension: 0.3,
      spanGaps: true
    });

    // Competitor Datasets
    const uniqueRivals = Array.from(new Set(modelAlerts.map(a => `${a.rival_oem} ${a.rival_model}`)));
    
    uniqueRivals.forEach((rivalName, idx) => {
      const rivalData = uniqueFeats.map(feat => {
        const alert = modelAlerts.find(a => a.feature === feat && `${a.rival_oem} ${a.rival_model}` === rivalName);
        return alert && alert.rival_price !== null ? alert.rival_price : null;
      });

      const color = COLORS[(idx + 1) % COLORS.length]; // Skip blue
      chartDatasets.push({
        label: rivalName,
        data: rivalData,
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2,
        borderDash: [5, 5], // Dashed line for competitors to distinguish from TATA
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.3,
        spanGaps: true
      });
    });
  }

  // Grouping by Feature
  const groupedFeaturesMap = new Map<string, GroupedAlert>();

  filteredAlerts.forEach(alert => {
    if (!groupedFeaturesMap.has(alert.feature)) {
      groupedFeaturesMap.set(alert.feature, {
        feature: alert.feature,
        category: alert.category,
        weight: alert.weight,
        tataModels: {}
      });
    }

    const group = groupedFeaturesMap.get(alert.feature)!;
    
    if (!group.tataModels[alert.tata_model]) {
      group.tataModels[alert.tata_model] = {
        tata_variant: alert.tata_variant,
        tata_price: alert.tata_price,
        tata_price_range: alert.tata_price_range,
        rivals: []
      };
    }

    group.tataModels[alert.tata_model].rivals.push({
      rival_oem: alert.rival_oem,
      rival_model: alert.rival_model,
      rival_variant: alert.rival_variant,
      rival_price: alert.rival_price,
      gap: alert.gap
    });
  });

  const groupedAlerts = Array.from(groupedFeaturesMap.values()).sort((a, b) => b.weight - a.weight);

  // Chart Data
  const chartDataMap: Record<string, number> = {};
  filteredAlerts.forEach(alert => {
    chartDataMap[alert.tata_model] = (chartDataMap[alert.tata_model] || 0) + 1;
  });

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      {/* 1. TITLE HEADER */}
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <AlertTriangle className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Competitive Gap Alerts</h2>
      </div>

      {/* 2. FILTER CONTROLS BAR */}
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[12px] p-3 mb-4 flex gap-2 flex-wrap items-end shadow-sm border border-gray-100">
        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <CarFront className="text-[14px] text-blue-600" />
            Select Model
          </label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={loading}
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
          >
            {loading ? (
              <option>Loading models...</option>
            ) : uniqueTataModels.length === 0 ? (
              <option>No models available</option>
            ) : (
              <>
                <option value="All">All Models</option>
                {uniqueTataModels.filter((m) => m !== "All").map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <LayoutGrid className="text-[14px] text-blue-600" />
            Select Category
          </label>
          <select
            value={selectedCategory}
            onChange={handleCategoryChange}
            disabled={loading}
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
          >
            {loading ? (
              <option>Loading categories...</option>
            ) : uniqueCategories.length === 0 ? (
              <option>No categories available</option>
            ) : (
              <>
                <option value="All">All Categories</option>
                {uniqueCategories.filter((c) => c !== "All").map((c) => (
                  <option key={c} value={c}>
                    {c.length > 35 ? c.substring(0, 35) + "..." : c}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <Search className="text-[14px] text-blue-600" />
            Select Feature
          </label>
          <select
            value={selectedFeature}
            onChange={(e) => setSelectedFeature(e.target.value)}
            disabled={loading}
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
          >
            {loading ? (
              <option>Loading features...</option>
            ) : uniqueFeatures.length === 0 ? (
              <option>No features available</option>
            ) : (
              <>
                <option value="All">All Features</option>
                {uniqueFeatures.filter((f) => f !== "All").map((f) => (
                  <option key={f} value={f}>
                    {f.length > 35 ? f.substring(0, 35) + "..." : f}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-[12px] px-[20px] pt-[12px] pb-[16px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 animate-fadeInUp h-fit relative">

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="flex justify-center items-center h-64 flex-col">
          <Car className="text-5xl text-blue-600 animate-[spin_2s_linear_infinite] mb-4" />
          <p className="text-gray-500 font-semibold animate-pulse">Scanning entire market database for pricing gaps...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200 flex items-center gap-2">
          <AlertTriangle className="text-lg" />
          {error}
        </div>
      ) : groupedAlerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4">
          <CheckCircle className="text-5xl text-green-500 mb-4" />
          <h3 className="text-lg font-bold text-gray-800 mb-2">No Significant Competitive Gaps Found</h3>
          <p className="text-gray-500 text-center max-w-md">
            Currently, TATA variants are highly competitive for premium features against standard market rivals in the {vehicleType} segment.
          </p>
        </div>
      ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groupedAlerts.map((group, idx) => (
                <div key={idx} className="bg-white border border-blue-100 rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow relative group/card flex flex-col h-full max-h-[350px]">
                  <div className="absolute top-0 right-0 bg-red-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-bl-[10px] tracking-wide uppercase shadow-sm">
                    Rival Alert
                  </div>
                  
                  {/* Feature Header */}
                  <div className="flex items-center gap-3 mb-3 mt-1 border-b border-gray-100 pb-3 shrink-0">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shadow-inner text-blue-600 shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-[14px] leading-tight">{group.feature}</h4>
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">{group.category}</span>
                    </div>
                  </div>

                {/* TATA Models */}
                <div className="flex flex-col gap-3 flex-grow overflow-y-auto pr-1">
                  {Object.entries(group.tataModels).map(([tataModel, details], modelIdx) => (
                    <div key={modelIdx} className="bg-gray-50 rounded-[8px] p-3 border border-gray-200">
                      
                      <div className="flex justify-between items-end mb-2">
                        <div className="font-bold text-gray-900 text-[12px] tracking-normal flex items-center gap-1.5 flex-wrap">
                          <span>TATA {tataModel.toUpperCase()}</span>
                          {details.tata_variant && (
                            <span className="text-blue-700">[{details.tata_variant}]</span>
                          )}
                          {details.tata_price !== null ? (
                            <span className="text-gray-500 font-medium text-[11px]">
                              [Starts at ₹{details.tata_price.toFixed(2)}L]
                            </span>
                          ) : details.tata_price_range ? (
                            <span className="text-gray-500 font-medium text-[11px]">
                              [₹{Number(details.tata_price_range.min).toFixed(2)}L - {Number(details.tata_price_range.max).toFixed(2)}L]
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] font-bold text-right shrink-0">
                          {details.tata_price === null ? (
                            <span className="text-red-500 bg-red-50 px-2 py-0.5 rounded-[4px] inline-block">Missing</span>
                          ) : (
                            <span className="text-red-500 bg-red-50 px-2 py-0.5 rounded-[4px] inline-block">High Price</span>
                          )}
                        </div>
                      </div>

                      <ul className="space-y-1.5">
                        {details.rivals.map((rival, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-1.5 text-[11px]">
                            <span className="text-red-400 mt-[3px] shrink-0">➤</span>
                            <div className="text-gray-700">
                              <span className="font-bold text-gray-900">{rival.rival_oem} {rival.rival_model}</span>
                              {rival.rival_variant && (
                                <span className="text-gray-600 ml-1 font-medium">[{rival.rival_variant}]</span>
                              )}
                              <span className="ml-1">offers this at <span className="font-bold text-green-600">₹{rival.rival_price.toFixed(2)} Lakhs</span>.</span>
                              
                              {rival.gap !== null && (
                                <span className="ml-2 inline-flex items-center gap-1 font-bold text-red-600 text-[10px] bg-red-50 px-2 py-0.5 rounded-[4px] border border-red-100">
                                  Gap: ₹{rival.gap.toFixed(2)}L
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>

                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CompetitiveGapAlerts;
