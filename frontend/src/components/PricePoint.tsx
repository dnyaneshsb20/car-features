import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaSearch, FaCar, FaCheckCircle, FaTimesCircle, FaChartLine, FaFilter, FaChevronDown, FaChevronUp, FaSlidersH } from "react-icons/fa";
import { MdCategory, MdCurrencyRupee, MdCompareArrows } from "react-icons/md";
import { SiTata, SiRenault, SiNissan, SiToyota, SiKia, SiMahindra, SiSkoda, SiVolkswagen, SiJeep, SiHonda, SiHyundai, SiMg, SiSuzuki, SiCitroen } from "react-icons/si";
import { BsGrid3X3GapFill } from "react-icons/bs";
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

function getOemIcon(oem: string): React.ComponentType<{ className?: string }> {
  const name = oem.toLowerCase();
  for (const key in OEM_ICONS) {
    if (name.includes(key)) return OEM_ICONS[key];
  }
  return FaCar;
}

interface FeatureList {
  available: string[];
  not_available: string[];
}

interface Variant {
  variant: string;
  price: number;
  features: FeatureList;
}

interface Car {
  car: string;
  oem: string;
  variants: Variant[];
}

interface PriceRange {
  label: string;
  min: number;
  max?: number;
}

interface SearchInfo {
  segment: string;
  range: string;
}

function PricePoint({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [segments, setSegments] = useState<string[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<string>("");
  const [selectedRange, setSelectedRange] = useState<string>("");
  const [cars, setCars] = useState<Car[]>([]);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [dynamicRanges, setDynamicRanges] = useState<PriceRange[]>([]);
  const [featureMap, setFeatureMap] = useState<Record<string, string[]>>({});
  const [visibleFeatures, setVisibleFeatures] = useState<Record<string, string[]>>({});
  const [tempFeatures, setTempFeatures] = useState<Record<string, string[]>>({});
  const [segmentsLoading, setSegmentsLoading] = useState<boolean>(true);
  const [rangesLoading, setRangesLoading] = useState<boolean>(false);

  const [expandedFilters, setExpandedFilters] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSegmentsLoading(true);
    setSelectedSegment("");
    setSelectedRange("");
    setCars([]);
    setSearchInfo(null);
    setDynamicRanges([]);

    axios.post<string[]>(`${BASE_URL}/first-dropdown`, {
      type: "segment",
      vehicle_type: vehicleType
    })
      .then(res => {
        setSegments([...res.data].sort((a, b) => a.localeCompare(b)));
        setSegmentsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setSegmentsLoading(false);
      });
  }, [vehicleType]);

  useEffect(() => {
    if (!selectedSegment) return;

    setRangesLoading(true);
    axios.post<PriceRange[]>(`${BASE_URL}/second-dropdown`, {
      type: "segment",
      type_name: selectedSegment,
      vehicle_type: vehicleType
    })
      .then(res => {
        setDynamicRanges(res.data);
        setRangesLoading(false);
      })
      .catch(err => {
        console.error(err);
        setRangesLoading(false);
      });

  }, [selectedSegment, vehicleType]);

  const fetchCars = () => {
    if (!selectedSegment || !selectedRange) {
      alert("Please select both segment and price range");
      return;
    }

    setCars([]);
    setFeatureMap({});
    setVisibleFeatures({});
    setTempFeatures({});
    setExpandedFilters({});
    setLoading(true);
    
    const range = dynamicRanges[Number(selectedRange)];
    if (!dynamicRanges.length) {
      alert("No price ranges found");
      return;
    }

    setSearchInfo({
      segment: selectedSegment,
      range: range.label
    });

    axios.post<Car[]>(`${BASE_URL}/search_by_segment_price`, {
      module: "menu1",
      action: "cars",
      vehicle_type: vehicleType,
      segment: selectedSegment,
      min_price: range.min,
      max_price: range.max ?? 1000
    })
      .then(res => {
        setCars(res.data);
        setLoading(false);

        const map: Record<string, string[]> = {};
        const vis: Record<string, string[]> = {};
        const temp: Record<string, string[]> = {};

        res.data.forEach((car) => {
          const key = car.car + "_" + car.oem;

          const allFeatures = [
            ...new Set(
              car.variants.flatMap(v => [
                ...v.features.available,
                ...v.features.not_available
              ])
            )
          ];

          map[key] = allFeatures;
          vis[key] = allFeatures;
          temp[key] = allFeatures;
        });

        setFeatureMap(map);
        setVisibleFeatures(vis);
        setTempFeatures(temp);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const toggleFilterExpand = (key: string) => {
    setExpandedFilters(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-3 mb-[30px] pb-[15px] border-b-3 border-blue-600">
        <FaChartLine className="text-[32px] text-blue-600" />
        <h2 className="text-[28px] text-[#333] font-bold m-0">Search by Segment & Price</h2>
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
                <option value="">Choose a segment</option>
                {segments.map((seg, i) => (
                  <option key={i} value={seg}>{seg}</option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdCurrencyRupee className="text-[18px] text-blue-600" />
            Select Price Range
          </label>
          <select
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
            value={selectedRange}
            onChange={(e) => setSelectedRange(e.target.value)}
            disabled={rangesLoading || loading || !selectedSegment}
          >
            {rangesLoading ? (
              <option>Loading price ranges...</option>
            ) : !selectedSegment ? (
              <option value="">Select first the segment</option>
            ) : dynamicRanges.length === 0 ? (
              <option>No price ranges available</option>
            ) : (
              <>
                <option value="">Choose price range</option>
                {dynamicRanges.map((range, index) => (
                  <option key={index} value={index}>
                    {range.label}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        <button
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[12px_28px] rounded-[12px] text-[15px] font-semibold cursor-pointer flex items-center gap-[10px] transition-all duration-300 min-w-[150px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] group"
          onClick={fetchCars}
          disabled={loading}
        >
          <FaSearch className="text-[18px] transition-transform duration-300 group-hover:scale-110" />
          Search Cars
        </button>
      </div>

      {loading && <Loader message="Finding the perfect cars for you..." />}

      {!loading && cars.length > 0 && searchInfo && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[15px_20px] rounded-[12px] mb-[30px] flex items-center gap-[15px] animate-slideDown">
          <FaChartLine className="text-[28px] text-blue-600" />
          <h3 className="m-0 text-[18px] text-[#333] font-medium">Currently showing <span className="text-blue-600 font-bold">{searchInfo.segment}</span> in <span className="text-blue-600 font-bold">{searchInfo.range}</span></h3>
        </div>
      )}

      <div className="flex flex-col gap-[30px]">
        {[...cars].sort((a, b) => {
          const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
          const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
          return aIsTata - bIsTata;
        }).map((car, carIndex) => {
          const key = car.car + "_" + car.oem;
          const allFeatures = visibleFeatures[key] || featureMap[key] || [];
          const isFilterExpanded = expandedFilters[key] || false;

          return (
            <div key={key} className="mb-[40px] animate-fadeInUp" style={{ animationDelay: `${carIndex * 0.1}s` }}>
              
              {/* Header Bar */}
              <div className="flex justify-between items-center bg-gradient-to-br from-white to-[#f8fafc] p-[20px_24px] rounded-t-[16px] border-b-3 border-blue-600 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-300">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-700 rounded-[12px] flex items-center justify-center animate-pulse">
                    {React.createElement(getOemIcon(car.oem), { className: "text-[30px] text-white" })}
                  </div>
                  <div className="flex flex-col gap-2">
                    <h2 className="m-0 text-[22px] font-bold flex items-baseline gap-2">
                      <span className="text-blue-600 font-extrabold">{car.oem}</span>
                      <span className="text-[#1f2937] font-semibold">{car.car}</span>
                    </h2>
                    <div className="flex gap-3">
                      <span className="flex items-center gap-[6px] p-[4px_10px] bg-[#f1f5f9] rounded-[20px] text-[12px] font-medium text-[#475569]">
                        <BsGrid3X3GapFill className="text-[12px] text-blue-600" />
                        {car.variants.length} Variants
                      </span>
                      <span className="flex items-center gap-[6px] p-[4px_10px] bg-[#f1f5f9] rounded-[20px] text-[12px] font-medium text-[#475569]">
                        <MdCompareArrows className="text-[12px] text-blue-600" />
                        {allFeatures.length} Features
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative">
                  <button
                    className={`flex items-center gap-[10px] p-[10px_20px] border rounded-[12px] text-[14px] font-semibold cursor-pointer transition-all duration-300 hover:from-[#e0e7ff] hover:to-[#dbeafe] hover:border-blue-600 hover:-translate-y-[2px] hover:shadow-[0_4px_12px_rgba(37,99,235,0.15)] ${
                      isFilterExpanded
                        ? "bg-gradient-to-br from-blue-600 to-blue-700 border-blue-600 text-white"
                        : "bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-[#e2e8f0] text-[#1f2937]"
                    }`}
                    onClick={() => toggleFilterExpand(key)}
                  >
                    <FaSlidersH className="text-[16px]" />
                    <span>Customize Columns</span>
                    {isFilterExpanded ? <FaChevronUp className="text-[14px]" /> : <FaChevronDown className="text-[14px]" />}
                  </button>

                  {isFilterExpanded && (
                    <div className="absolute right-0 top-full mt-2 w-[320px] bg-white rounded-[16px] shadow-[0_20px_40px_rgba(0,0,0,0.15)] z-[9999] overflow-hidden animate-slideDown">
                      <div className="flex items-center gap-2 p-[16px_20px] bg-gradient-to-br from-blue-600 to-blue-700 text-white">
                        <FaFilter className="text-[18px]" />
                        <h4 className="m-0 text-[16px] font-semibold">Select Features to Display</h4>
                      </div>
                      <div className="max-h-[400px] overflow-y-auto">
                        <div className="flex gap-3 p-4 border-b border-[#e2e8f0] bg-[#f8fafc]">
                          <button
                            className="flex-1 p-2 border-none rounded-[8px] text-[13px] font-semibold cursor-pointer transition-all duration-200 bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-[1px]"
                            onClick={() => {
                              setTempFeatures({
                                ...tempFeatures,
                                [key]: featureMap[key]
                              });
                            }}
                          >
                            Select All
                          </button>
                          <button
                            className="flex-1 p-2 border-none rounded-[8px] text-[13px] font-semibold cursor-pointer transition-all duration-200 bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                            onClick={() => {
                              setTempFeatures({
                                ...tempFeatures,
                                [key]: []
                              });
                            }}
                          >
                            Clear All
                          </button>
                        </div>
                        <div className="p-4 flex flex-col gap-3">
                          {(featureMap[key] || []).map((feature, idx) => (
                            <label key={idx} className="flex items-center gap-3 p-[8px_12px] rounded-[8px] cursor-pointer transition-all duration-200 hover:bg-[#f1f5f9] hover:translate-x-[4px]">
                              <input
                                type="checkbox"
                                className="w-[18px] h-[18px] cursor-pointer accent-blue-600"
                                checked={(tempFeatures[key] || []).includes(feature)}
                                onChange={(e) => {
                                  const current = tempFeatures[key] || [];
                                  const updated = e.target.checked
                                    ? [...current, feature]
                                    : current.filter(f => f !== feature);
                                  setTempFeatures({
                                    ...tempFeatures,
                                    [key]: updated
                                  });
                                }}
                              />
                              <span className="text-[14px] text-[#1f2937] flex-1">{feature}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                      <div className="p-4 border-t border-[#e2e8f0] bg-white">
                        {(!tempFeatures[key] || tempFeatures[key].length === 0) && (
                          <div className="flex items-center gap-2 p-[10px_14px] mb-3 bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] border border-[#fecaca] rounded-[10px] text-[13px] font-medium text-[#dc2626] animate-shakeWarning">
                            <FaTimesCircle className="text-[14px] text-[#ef4444] flex-shrink-0" />
                            <span>Select at least one feature to proceed</span>
                          </div>
                        )}
                        <button
                          className={`w-full p-3 border-none rounded-[10px] text-[14px] font-semibold cursor-pointer transition-all duration-300 text-white bg-gradient-to-br from-blue-600 to-blue-700 hover:-translate-y-[2px] hover:shadow-[0_4px_12px_rgba(37,99,235,0.3)] ${
                            (!tempFeatures[key] || tempFeatures[key].length === 0) ? "from-[#94a3b8] to-[#9ca3af] cursor-not-allowed opacity-70 hover:translate-y-0 hover:shadow-none" : ""
                          }`}
                          disabled={!tempFeatures[key] || tempFeatures[key].length === 0}
                          onClick={() => {
                            setVisibleFeatures((prev) => ({
                              ...prev,
                              [key]: tempFeatures[key]
                            }));
                            toggleFilterExpand(key);
                          }}
                        >
                          Apply Changes
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Table Container */}
              <div className="bg-white rounded-b-[16px] shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
                <div className="overflow-x-auto overflow-y-auto max-h-[600px] relative">
                  <table className="w-full border-collapse text-[14px]">
                    <thead className="sticky top-0 z-10 bg-[#f8fafc]">
                      <tr>
                        <th className="sticky left-0 bg-[#f8fafc] z-11 p-[16px_12px] border-b-2 border-[#e2e8f0] font-bold text-[#1f2937] text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            <FaCar className="text-[14px] text-blue-600" />
                            <span>Variant</span>
                          </div>
                        </th>
                        {allFeatures.map((feature, idx) => (
                          <th key={idx} className="p-[16px_12px] border-b-2 border-[#e2e8f0] font-bold text-[#1f2937] text-center whitespace-nowrap">
                            <span className="text-[13px] font-semibold">{feature}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...car.variants]
                        .sort((a, b) => a.price - b.price)
                        .map((v, j) => (
                          <tr key={j} className="transition-all duration-200 cursor-pointer hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white group/row">
                            <td className="sticky left-0 bg-white z-5 font-semibold text-left min-w-[200px] p-[16px_12px] border-b border-[#f1f5f9] group-hover/row:bg-[#f0f9ff]">
                              <div className="flex flex-col gap-1.5 items-center">
                                <div className="text-[15px] font-bold text-[#1f2937]">{v.variant}</div>
                                <div className="flex items-center gap-1 text-[13px] color-blue-600 font-semibold text-blue-600">
                                  <MdCurrencyRupee className="text-[12px]" />
                                  <span className="font-bold">{v.price} Lakh</span>
                                </div>
                              </div>
                            </td>
                            {allFeatures.map((feature, idx) => {
                              const isAvailable = v.features.available.includes(feature);
                              return (
                                <td key={idx} className="p-[16px_12px] border-b border-[#f1f5f9] text-center min-w-[100px]">
                                  <div className={`inline-flex items-center gap-2 p-[4px_12px] rounded-[20px] text-[12px] font-semibold transition-all duration-200 ${
                                    isAvailable
                                      ? "bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7] text-[#16a34a]"
                                      : "bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] text-[#dc2626]"
                                  }`}>
                                    {isAvailable ? (
                                      <FaCheckCircle className="text-[14px] text-[#22c55e]" />
                                    ) : (
                                      <FaTimesCircle className="text-[14px] text-[#ef4444]" />
                                    )}
                                    <span className="font-semibold md:inline hidden">{isAvailable ? 'Yes' : 'No'}</span>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          );
        })}
      </div>

      {!loading && cars.length === 0 && searchInfo && (
        <div className="flex flex-col justify-center items-center text-center rounded-[20px] p-10 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
          <SiTata className="text-[64px] mb-5 text-blue-600" />
          <p className="text-lg">No cars found matching your criteria. Try different filters!</p>
        </div>
      )}
    </div>
  );
}

export default PricePoint;
