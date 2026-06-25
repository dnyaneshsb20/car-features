import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../util';
import { FaBell, FaExclamationTriangle, FaCheckCircle, FaCar, FaSearch, FaChartBar, FaTimes, FaInfoCircle } from "react-icons/fa";
import { MdCategory } from "react-icons/md";
import { BsLightningFill } from "react-icons/bs";
import { SiTata } from "react-icons/si";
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
import { Line } from 'react-chartjs-2';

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
  const [showAnalysis, setShowAnalysis] = useState<boolean>(false);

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

  const lineChartData = {
    labels: chartLabels,
    datasets: chartDatasets
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 20,
          font: { family: "'Inter', sans-serif", weight: 'bold' as const }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        titleFont: { size: 14 },
        bodyFont: { size: 13, weight: 'bold' as const },
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          label: function(context: any) {
            let label = context.dataset.label || '';
            if (label) { label += ': '; }
            if (context.parsed.y !== null) {
              label += `₹${context.parsed.y.toFixed(2)} Lakhs`;
            }
            return label;
          }
        }
      }
    },
    scales: {
      y: {
        title: { display: true, text: 'Price (₹ Lakhs)', font: { weight: 'bold' as const } },
        grid: { color: '#F3F4F6' }
      },
      x: {
        grid: { display: false },
        ticks: {
          autoSkip: false,
          maxRotation: 45,
          minRotation: 45,
          font: { size: 11 },
          callback: function(value: any, index: number) {
            const label = chartLabels[index];
            return label.length > 25 ? label.substring(0, 25) + '...' : label;
          }
        }
      }
    }
  };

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
  const chartData = Object.keys(chartDataMap).map(model => ({
    name: model,
    Gaps: chartDataMap[model]
  })).sort((a, b) => b.Gaps - a.Gaps);

  return (
    <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 animate-fadeInUp min-h-[600px] p-6 relative">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col mb-8 gap-4 border-b border-gray-100 pb-4 relative">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-3">
              <FaBell className="text-blue-500" />
              Competitive Gap Alerts
            </h2>
            <p className="text-gray-500 mt-2 max-w-2xl">
              Automated intelligence tracking where competitors offer premium features at lower price points.
            </p>
          </div>
          
          {/* Analysis Button - Exact Top Right */}
          <button
            onClick={() => setShowAnalysis(!showAnalysis)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all duration-300 transform hover:scale-105 ${
              showAnalysis 
                ? "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100" 
                : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-lg hover:from-blue-700 hover:to-indigo-700"
            }`}
          >
            {showAnalysis ? (
              <>
                <FaTimes /> Close Analysis
              </>
            ) : (
              <>
                <FaChartBar /> Analysis
              </>
            )}
          </button>
        </div>
        
        {/* FILTERS */}
        {alerts.length > 0 && !showAnalysis && (
          <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[20px] p-[25px] mt-4 flex gap-5 flex-wrap items-end shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)]">
            <div className="flex-1 min-w-[200px]">
              <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
                <FaCar className="text-[18px] text-blue-600" />
                Select Model
              </label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]"
              >
                {uniqueTataModels.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            
            <div className="flex-1 min-w-[200px]">
              <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
                <MdCategory className="text-[18px] text-blue-600" />
                Select Category
              </label>
              <select
                value={selectedCategory}
                onChange={handleCategoryChange}
                className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] truncate"
              >
                {uniqueCategories.map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)}
              </select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
                <FaSearch className="text-[18px] text-blue-600" />
                Select Feature
              </label>
              <select
                value={selectedFeature}
                onChange={(e) => setSelectedFeature(e.target.value)}
                className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] truncate"
              >
                {uniqueFeatures.map(f => (
                  <option key={f} value={f}>
                    {f.length > 35 && f !== "All" ? f.substring(0, 35) + '...' : f}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* ANALYSIS VIEW */}
      {showAnalysis && (
        <div className="mb-10 bg-gray-50 rounded-2xl p-6 border border-gray-200 shadow-inner animate-fadeIn">
          <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
            <FaChartBar className="text-blue-500" /> 
            Feature Pricing Trends
          </h3>
          
          {selectedModel === "All" ? (
            <div className="flex flex-col items-center justify-center h-[300px] bg-white rounded-xl border border-blue-100 p-8 text-center shadow-sm">
              <FaInfoCircle className="text-5xl text-blue-400 mb-4 animate-bounce" />
              <h4 className="text-lg font-bold text-gray-800 mb-2">Select a TATA Model to View Trends</h4>
              <p className="text-gray-500 max-w-md">
                To view a detailed line graph of pricing "ups and downs" across specific features, please select a specific TATA Model from the dropdown below.
              </p>
            </div>
          ) : chartLabels.length > 0 ? (
            <div className="w-full bg-white rounded-xl border border-gray-200 p-4 shadow-sm mt-4 overflow-x-auto">
              <div className="h-[500px]" style={{ minWidth: `${Math.max(1000, chartLabels.length * 80)}px` }}>
                <Line data={lineChartData} options={lineChartOptions} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[300px] bg-white rounded-xl border border-gray-200 p-8 text-center mt-4">
              <p className="text-gray-500 font-bold">No feature gaps found for TATA {selectedModel}.</p>
            </div>
          )}
        </div>
      )}

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="flex justify-center items-center h-64 flex-col">
          <SiTata className="text-6xl text-blue-600 animate-[spin_2s_linear_infinite] mb-4" />
          <p className="text-gray-500 font-semibold animate-pulse">Scanning entire market database for pricing gaps...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200 flex items-center gap-3">
          <FaExclamationTriangle className="text-xl" />
          {error}
        </div>
      ) : groupedAlerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4">
          <FaCheckCircle className="text-6xl text-green-500 mb-4" />
          <h3 className="text-xl font-bold text-gray-800 mb-2">No Significant Competitive Gaps Found</h3>
          <p className="text-gray-500 text-center max-w-md">
            Currently, TATA variants are highly competitive for premium features against standard market rivals in the {vehicleType} segment.
          </p>
        </div>
      ) : (
        !showAnalysis && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {groupedAlerts.map((group, idx) => (
              <div key={idx} className="bg-white border-2 border-blue-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative group/card flex flex-col h-full">
                <div className="absolute top-0 right-0 bg-red-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl tracking-wider uppercase shadow-sm">
                  Rival Alert
                </div>
                
                {/* Feature Header */}
                <div className="flex items-center gap-4 mb-6 mt-2 border-b border-gray-100 pb-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center shadow-inner text-blue-600 shrink-0">
                    <BsLightningFill className="text-2xl" />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-xl leading-tight">{group.feature}</h4>
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">{group.category}</span>
                  </div>
                </div>

                {/* TATA Models */}
                <div className="flex flex-col gap-5 flex-grow">
                  {Object.entries(group.tataModels).map(([tataModel, details], modelIdx) => (
                    <div key={modelIdx} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      
                      <div className="flex justify-between items-start mb-3">
                        <div className="font-extrabold text-gray-900 text-sm tracking-wide">
                          TATA {tataModel.toUpperCase()}
                          {details.tata_variant && (
                            <span className="text-blue-700 ml-1">[{details.tata_variant}]</span>
                          )}
                        </div>
                        <div className="text-xs font-bold">
                          {details.tata_price === null ? (
                            <span className="text-red-500 bg-red-50 px-2 py-1 rounded">Missing</span>
                          ) : (
                            <span className="text-gray-500">Starts at ₹{details.tata_price.toFixed(2)}L</span>
                          )}
                        </div>
                      </div>

                      <ul className="space-y-2">
                        {details.rivals.map((rival, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-2 text-sm">
                            <span className="text-red-400 mt-1 shrink-0">•</span>
                            <div className="text-gray-700">
                              <span className="font-bold text-gray-900">{rival.rival_oem} {rival.rival_model}</span>
                              {rival.rival_variant && (
                                <span className="text-gray-600 ml-1 font-medium">[{rival.rival_variant}]</span>
                              )}
                              <span className="ml-1">offers this at <span className="font-bold text-green-600">₹{rival.rival_price.toFixed(2)} Lakhs</span>.</span>
                              
                              {rival.gap !== null && (
                                <span className="ml-2 inline-flex items-center gap-1 font-bold text-red-600 text-xs bg-red-50 px-2 py-0.5 rounded border border-red-100">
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
        )
      )}
    </div>
  );
};

export default CompetitiveGapAlerts;
