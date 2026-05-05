import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaSearch, FaCar, FaChartBar, FaChevronRight, FaTimesCircle, FaStar, FaCog } from "react-icons/fa";
import { MdCategory } from "react-icons/md";
import { SiTata, SiRenault, SiNissan, SiToyota, SiKia, SiMahindra, SiSkoda, SiVolkswagen, SiJeep, SiHonda, SiHyundai, SiMg, SiSuzuki, SiCitroen } from "react-icons/si";
import BASE_URL from "../util";
import Loader from "./Loader";

const OEM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  tata: SiTata,
  renault: SiRenault,
  nissan: SiNissan,
  toyota: SiToyota,
  kia: SiKia,
  mahindra: SiMahindra,
  skoda: SiSkoda,
  volkswagen: SiVolkswagen,
  jeep: SiJeep,
  honda: SiHonda,
  hyundai: SiHyundai,
  mg: SiMg,
  suzuki: SiSuzuki,
  maruti: SiSuzuki,
  citroen: SiCitroen,
};

function getOemIcon(companyName: string, carModel = ""): React.ComponentType<{ className?: string }> {
  const name = (companyName || "").toLowerCase();
  const model = (carModel || "").toLowerCase();
  for (const key in OEM_ICONS) {
    if (name.includes(key) || model.includes(key)) return OEM_ICONS[key];
  }
  if (model.includes("xuv") || model.includes("thar") || model.includes("scorpio") || model.includes("bolero")) {
    return OEM_ICONS["mahindra"];
  }
  return FaCar;
}

interface CarData {
  car_model: string;
  company: string[];
  features_by_price: Record<string, string[]>;
}

interface FeaturesResponse {
  segment: string;
  data: CarData[];
}

function FeaturePriceBucket({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [segments, setSegments] = useState<string[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<string>("");
  const [featuresData, setFeaturesData] = useState<FeaturesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [segmentsLoading, setSegmentsLoading] = useState<boolean>(true);

  const [expandedCar, setExpandedCar] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [featureSearch, setFeatureSearch] = useState<string>("");
  const [filterType, setFilterType] = useState<'features' | 'specs' | null>(null);

  useEffect(() => {
    setSegmentsLoading(true);
    setSelectedSegment("");
    setFeaturesData(null);

    axios.post<{ segments: string[] }>(`${BASE_URL}/first-dropdown`, {
      type: "tab3-segment",
      vehicle_type: vehicleType
    })
      .then((res) => {
        // Sort segments alphabetically
        const sortedSegments = [...res.data.segments].sort((a, b) => a.localeCompare(b));
        setSegments(sortedSegments);
        setSegmentsLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setSegmentsLoading(false);
      });
  }, [vehicleType]);

  const fetchFeatures = () => {
    if (!selectedSegment) {
      alert("Please select a segment");
      return;
    }

    setLoading(true);
    setFeaturesData(null);
    setExpandedCar(null);
    setActiveTab(null);
    setFeatureSearch("");

    axios.post<FeaturesResponse>(`${BASE_URL}/car_feature_comparison`, {
      module: "tab3",
      action: "features",
      vehicle_type: vehicleType,
      segment: selectedSegment
    })
      .then((res) => {
        setFeaturesData(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  const bucketColors: Record<string, { bg: string; border: string; text: string }> = Object.fromEntries(
    Array.from({ length: 49 }, (_, i) => i + 2).map((i, idx) => {
      const palettes = [
        { bg: "#eff6ff", border: "#3b82f6", text: "#1e3a8a" },
        { bg: "#f0f9ff", border: "#0ea5e9", text: "#0c4a6e" },
        { bg: "#eef2ff", border: "#6366f1", text: "#312e81" },
        { bg: "#f8fafc", border: "#64748b", text: "#1e293b" },
        { bg: "#ecfeff", border: "#06b6d4", text: "#164e63" },
        { bg: "#dbeafe", border: "#2563eb", text: "#1e40af" },
        { bg: "#e0f2fe", border: "#0284c7", text: "#075985" },
        { bg: "#e0e7ff", border: "#4f46e5", text: "#3730a3" }
      ];
      return [`${i}-${i + 1} L`, palettes[idx % palettes.length]];
    })
  );

  const getTotalFeatures = (car: CarData) => {
    return Object.values(car.features_by_price).reduce(
      (sum, features) => sum + features.length,
      0
    );
  };

  const toggleCar = (carIndex: number) => {
    if (expandedCar === carIndex) {
      setExpandedCar(null);
      setActiveTab(null);
      setFeatureSearch("");
    } else {
      setExpandedCar(carIndex);
      const car = featuresData!.data[carIndex];
      const firstNonEmpty = Object.entries(car.features_by_price).find(
        ([, features]) => features.length > 0
      );
      setActiveTab(firstNonEmpty ? firstNonEmpty[0] : Object.keys(car.features_by_price)[0]);
      setFeatureSearch("");
    }
  };

  const getFilteredFeatures = (features: string[]) => {
    let filtered = features;
    if (filterType === 'features') {
      filtered = filtered.filter(f => !f.includes(':'));
    } else if (filterType === 'specs') {
      filtered = filtered.filter(f => f.includes(':'));
    }

    if (!featureSearch.trim()) return filtered;
    return filtered.filter((f) =>
      f.toLowerCase().includes(featureSearch.toLowerCase())
    );
  };

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-3 mb-[30px] pb-[15px] border-b-3 border-blue-600">
        <FaChartBar className="text-[32px] text-blue-600" />
        <h2 className="text-[28px] text-[#333] font-bold m-0">Car Feature Comparison</h2>
      </div>

      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[20px] p-[25px] mb-[30px] flex gap-5 flex-wrap items-end shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)]">
        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdCategory className="text-[18px] text-blue-600" />
            Select Segment
          </label>
          <select
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
            value={selectedSegment}
            onChange={(e) => setSelectedSegment(e.target.value)}
            disabled={segmentsLoading || loading}
          >
            {segmentsLoading ? (
              <option>Loading segments...</option>
            ) : segments.length === 0 ? (
              <option>No segments available</option>
            ) : (
              <>
                <option value="">Choose segment</option>
                {segments.map((seg, i) => (
                  <option key={i} value={seg}>
                    {seg}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        <button
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[12px_28px] rounded-[12px] text-[15px] font-semibold cursor-pointer flex items-center gap-[10px] transition-all duration-300 min-w-[150px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
          onClick={fetchFeatures}
          disabled={loading}
        >
          <FaSearch className="text-[18px] transition-transform duration-300 hover:scale-110" />
          Analyze Cars
        </button>
      </div>

      {loading && <Loader message="Analyzing features across price ranges..." />}

      {featuresData && !loading && (
        <div className="flex flex-col gap-[30px]">
          <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 rounded-[16px] p-[20px_24px] animate-slideDown">
            <h3 className="flex items-center gap-2.5 text-[20px] font-bold text-[#1e3a8a] m-0 mb-1">
              <FaCar /> Segment Overview — {featuresData.segment}
            </h3>
            <p className="text-[#6b7280] text-[14px] m-0 mb-4">
              Click on any car below to explore its features by price bucket
            </p>
            <div className="flex flex-wrap gap-2.5">
              {Object.entries(bucketColors).map(([bucket, colors]) => (
                <span
                  key={bucket}
                  className="inline-flex items-center p-[6px_14px] rounded-[20px] text-[12px] font-semibold border-[1.5px] tracking-[0.3px] transition-all duration-200 hover:-translate-y-[2px] hover:shadow-[0_2px_8px_rgba(0,0,0,0.1)] cursor-default"
                  style={{ background: colors.bg, color: colors.text, borderColor: colors.border }}
                >
                  {bucket}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            {[...featuresData.data].sort((a, b) => {
              const aIsTata = a.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
              const bIsTata = b.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
              return aIsTata - bIsTata;
            }).map((car, i) => {
              const isExpanded = expandedCar === i;
              const totalFeatures = getTotalFeatures(car);

              return (
                <div
                  key={i}
                  className={`bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)] ${isExpanded ? "shadow-[0_8px_25px_rgba(37,99,235,0.15)] border border-blue-600" : ""
                    }`}
                >
                  <div
                    className="flex items-center justify-between p-[20px_24px] cursor-pointer select-none transition-all duration-300 gap-4 bg-gradient-to-br from-white to-[#f8fafc] hover:from-[#f0f9ff] hover:to-[#e0f2fe]"
                    onClick={() => toggleCar(i)}
                  >
                    <div className="flex items-center gap-[14px] min-w-0">
                      <span className={`flex items-center justify-center w-8 h-8 rounded-[10px] text-[14px] transition-all duration-300 ${isExpanded ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white rotate-90" : "bg-[#eff6ff] text-blue-600"
                        }`}>
                        <FaChevronRight />
                      </span>
                      {React.createElement(getOemIcon(car.company[0] || "", car.car_model), { className: "text-[28px] text-blue-600 flex-shrink-0" })}
                      <div className="flex flex-col gap-1 min-w-0">
                        <h3 className="text-[18px] font-bold text-[#1f2937] m-0">{car.car_model}</h3>
                        <span className="text-[13px] text-[#64748b] font-medium">{car.company.join(", ")}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 flex-shrink-0">

                      <div className="flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-[12px] p-[8px_14px] min-w-[55px] transition-transform duration-300 hover:scale-105">
                        <strong className="text-[20px] line-height-[1.1]">{totalFeatures}</strong>
                        <small className="text-[10px] uppercase tracking-[0.5px] opacity-90">total</small>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t-2 border-[#e2e8f0] p-[20px_24px_24px] animate-slideDown">
                      <div className="flex items-center justify-between gap-4 mb-5">
                        <div className="flex flex-wrap gap-2.5">
                          {Object.entries(car.features_by_price).filter(([, features]) => features.length > 0).map(([bucket, features]) => {
                            const colors = bucketColors[bucket] || { bg: "#f1f5f9", border: "#94a3b8", text: "#475569" };
                            const isActive = activeTab === bucket;
                            return (
                              <button
                                key={bucket}
                                className="flex items-center gap-2 p-[10px_18px] rounded-[12px] border-2 cursor-pointer text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] hover:-translate-y-[2px] hover:shadow-[0_4px_12px_rgba(0,0,0,0.15)]"
                                onClick={() => { setActiveTab(bucket); setFeatureSearch(""); }}
                                style={isActive ? {
                                  background: colors.border,
                                  color: "#fff",
                                  borderColor: colors.border,
                                } : {
                                  background: colors.bg,
                                  color: colors.text,
                                  borderColor: colors.border,
                                }}
                              >
                                <span className="font-bold">{bucket}</span>
                                <span className="inline-flex items-center justify-center min-w-[24px] h-6 rounded-[12px] text-[11px] font-bold bg-[rgba(255,255,255,0.35)]">{features.length}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-6 bg-blue-50/50 p-[8px_16px] rounded-[14px] border border-blue-100 shadow-sm flex-shrink-0">
                          <label className={`flex items-center gap-2 text-[12px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'specs' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                            <input
                              type="checkbox"
                              checked={filterType === 'features'}
                              onChange={() => setFilterType(filterType === 'features' ? null : 'features')}
                              disabled={filterType === 'specs'}
                              className="w-4 h-4 rounded border-blue-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            Features Only
                          </label>
                          <div className="w-[1px] h-4 bg-blue-200" />
                          <label className={`flex items-center gap-2 text-[12px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'features' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                            <input
                              type="checkbox"
                              checked={filterType === 'specs'}
                              onChange={() => setFilterType(filterType === 'specs' ? null : 'specs')}
                              disabled={filterType === 'features'}
                              className="w-4 h-4 rounded border-blue-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            Specs Only
                          </label>
                        </div>
                      </div>

                      {activeTab && car.features_by_price[activeTab]?.length > 5 && (
                        <div className="flex items-center gap-2.5 bg-white border-2 border-[#e2e8f0] rounded-[12px] p-[10px_16px] mb-5 transition-all duration-300 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.1)] focus-within:-translate-y-[1px]">
                          <FaSearch className="text-[#94a3b8] text-[16px] flex-shrink-0" />
                          <input
                            type="text"
                            placeholder="Search features..."
                            value={featureSearch}
                            onChange={(e) => setFeatureSearch(e.target.value)}
                            className="border-none outline-none bg-transparent flex-1 text-[14px] text-[#1f2937] placeholder-[#94a3b8]"
                          />
                          {featureSearch && (
                            <button className="bg-none border-none text-[#94a3b8] cursor-pointer text-[16px] p-1 flex transition-all duration-200 rounded-[6px] hover:text-[#ef4444] hover:scale-110" onClick={() => setFeatureSearch("")}>
                              <FaTimesCircle />
                            </button>
                          )}
                        </div>
                      )}

                      {activeTab && (
                        <div className="min-height-[60px]">
                          {car.features_by_price[activeTab]?.length > 0 ? (
                            <>
                              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5 animate-fadeInUp">
                                {getFilteredFeatures(car.features_by_price[activeTab]).map((f, j) => (
                                  <span
                                    key={j}
                                    className="inline-flex items-center gap-1.5 p-[8px_12px] bg-white border-2 rounded-[10px] text-[13px] font-medium text-[#1f2937] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] cursor-default hover:-translate-y-[2px] hover:scale-[1.02] hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)] hover:border-blue-300 whitespace-nowrap overflow-hidden text-ellipsis"
                                    style={{ borderColor: (bucketColors[activeTab] || { border: "#94a3b8" }).border }}
                                    title={f}
                                  >
                                    {f.includes(":") ? (
                                      <FaCog className="text-[12px] flex-shrink-0 opacity-70" style={{ color: (bucketColors[activeTab] || { border: "#94a3b8" }).border }} />
                                    ) : (
                                      <FaStar className="text-[12px] flex-shrink-0" style={{ color: (bucketColors[activeTab] || { border: "#94a3b8" }).border }} />
                                    )}
                                    <span className="flex-1 overflow-hidden text-ellipsis">{f}</span>
                                  </span>
                                ))}
                              </div>
                              {featureSearch && getFilteredFeatures(car.features_by_price[activeTab]).length === 0 && (
                                <p className="text-[#94a3b8] text-[14px] text-center p-[30px] font-italic bg-[#f8fafc] rounded-[12px]">No features matching "{featureSearch}"</p>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-[40px_20px] bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] rounded-[16px] text-[#dc2626] animate-fadeIn">
                              <FaTimesCircle className="text-[32px] mb-3 opacity-60" />
                              <p className="m-0 text-[14px] font-semibold">No new features in this price range</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default FeaturePriceBucket;
