import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaSearch, FaCar, FaChartBar, FaChevronRight, FaTimesCircle, FaStar, FaCog, FaChevronDown, FaChevronUp } from "react-icons/fa";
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

const DIM_COLORS: Record<string, string> = {
  'Safety': '#2171c7',
  'ADAS Feature': '#e85d04',
  'Comfort & Convenience': '#1a8c5e',
  'Advance Internet Feature': '#6e44d4',
  'Entertainment & Communication': '#c0700a',
  'Exterior': '#2e7d6e',
  'Interior': '#6b4a10',
  'Charging': '#0891b2',
  'Dimensions & Capacity': '#5a67d8',
  'Engine & Transmission': '#9c4221',
  'Fuel & Performance': '#2b6cb0',
  'Suspension, Steering & Brakes': '#702459'
};

const getCatColor = (cat: string, opacity = 0.08) => {
  const hex = DIM_COLORS[cat] || '#1f2937';
  // Simple hex to rgba conversion
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

interface CarData {
  car_model: string;
  company: string[];
  features_by_price: Record<string, string[]>;
  categorized_features?: Record<string, string[]>;
  variants?: Array<{
    features: {
      categorized_features: Record<string, string[]>;
    };
  }>;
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

  // Advanced Filtering States (scopable per car using stable carKey)
  const [visibleFeatures, setVisibleFeatures] = useState<Record<string, string[]>>({});
  const [tempFeatures, setTempFeatures] = useState<Record<string, string[]>>({});
  const [selectedCategories, setSelectedCategories] = useState<Record<string, string[]>>({});
  const [openDropdown, setOpenDropdown] = useState<Record<string, 'category' | 'features' | null>>({});
  const [catSearch, setCatSearch] = useState<string>("");
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [featureToCategory, setFeatureToCategory] = useState<Record<string, Record<string, string>>>({});

  const toggleDropdown = (key: string, type: 'category' | 'features') => {
    setOpenDropdown(prev => ({
      ...prev,
      [key]: prev[key] === type ? null : type
    }));
  };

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

        // Build feature-to-category maps for each car using normalized stable carKey
        const featToCatMap: Record<string, Record<string, string>> = {};
        const initialCats: Record<string, string[]> = {};
        const initialTemp: Record<string, string[]> = {};

        res.data.data.forEach((car) => {
          const oem = (car.company && car.company[0]) || "unknown";
          const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
          const map: Record<string, string> = {};

          // Robustly extract categorized_features (check top-level or variants nested structure)
          const categorized = car.categorized_features || car.variants?.[0]?.features?.categorized_features;

          if (categorized) {
            // Flatten into the car object for easier UI access later
            car.categorized_features = categorized;
            initialCats[carKey] = Object.keys(categorized);
            initialTemp[carKey] = Object.values(categorized).flat();

            Object.entries(categorized).forEach(([cat, feats]) => {
              if (Array.isArray(feats)) {
                feats.forEach(f => { map[f] = cat; });
              }
            });
          }
          featToCatMap[carKey] = map;
        });
        setFeatureToCategory(featToCatMap);
        setSelectedCategories(initialCats);
        setTempFeatures(initialTemp);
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

  const toggleCar = (car: CarData, carIndex: number) => {
    if (expandedCar === carIndex) {
      setExpandedCar(null);
      setActiveTab(null);
      setFeatureSearch("");
    } else {
      setExpandedCar(carIndex);
      const firstNonEmpty = Object.entries(car.features_by_price).find(
        ([, features]) => features.length > 0
      );
      setActiveTab(firstNonEmpty ? firstNonEmpty[0] : Object.keys(car.features_by_price)[0]);
      setFeatureSearch("");
    }
  };


  const getFilteredFeatures = (features: string[], carKey: string, applySearch: boolean = true) => {
    let filtered = features;

    // Apply Customize Columns Filter (isolated to this car)
    if (visibleFeatures[carKey]) {
      const allowed = new Set(visibleFeatures[carKey]);
      filtered = filtered.filter(f => allowed.has(f));
    }

    if (filterType === 'features') {
      filtered = filtered.filter(f => !f.includes(':'));
    } else if (filterType === 'specs') {
      filtered = filtered.filter(f => f.includes(':'));
    }

    if (!applySearch || !featureSearch.trim()) return filtered;
    return filtered.filter((f) =>
      f.toLowerCase().includes(featureSearch.toLowerCase())
    );
  };

  useEffect(() => {
    if (featuresData && expandedCar !== null) {
      const car = featuresData.data[expandedCar];
      const oem = (car.company && car.company[0]) || "unknown";
      const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');

      const validBuckets = Object.entries(car.features_by_price)
        .filter(([, features]) => getFilteredFeatures(features, carKey, false).length > 0)
        .map(([bucket]) => bucket);

      setActiveTab(validBuckets.length > 0 ? validBuckets[0] : null);
    }
  }, [visibleFeatures, filterType, expandedCar, featuresData]);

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

          <div className="flex flex-col gap-5">
            {[...featuresData.data]
              .sort((a, b) => {
                const aIsTata = a.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
                const bIsTata = b.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
                return aIsTata - bIsTata;
              })
              .map((car, i) => {
                const oem = (car.company && car.company[0]) || "unknown";
                const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
                const isExpanded = expandedCar === i;
                const totalFeatures = getTotalFeatures(car);
                const globalAllFeatures = new Set(Object.values(car.features_by_price).flat());
                const allFeaturesRaw = (carKey in visibleFeatures) ? visibleFeatures[carKey] : Array.from(globalAllFeatures);
                const totalFeaturesForSelected = new Set(
                  (selectedCategories[carKey] || [])
                    .filter(cat => cat.toLowerCase() !== "price")
                    .flatMap(cat => car.categorized_features?.[cat] || [])
                ).size;

                const getFeatureCategory = (feature: string) => {
                  const selectedCats = selectedCategories[carKey] || [];
                  if (selectedCats.length > 0) {
                    for (const cat of selectedCats) {
                      if ((car.categorized_features?.[cat] || []).includes(feature)) {
                        return cat;
                      }
                    }
                  }
                  return featureToCategory[carKey]?.[feature] || "Other";
                };

                return (
                  <div
                    key={carKey}
                    className={`bg-white rounded-[20px] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)] relative ${isExpanded ? "shadow-[0_8px_25px_rgba(37,99,235,0.15)] border border-blue-600 z-10" : "overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)]"}`}
                  >
                    {/* Header */}
                    <div
                      className={`flex items-center justify-between p-[20px_24px] cursor-pointer select-none transition-all duration-300 gap-4 bg-gradient-to-br from-white to-[#f8fafc] hover:from-[#f0f9ff] hover:to-[#e0f2fe] ${isExpanded ? 'rounded-t-[20px]' : ''}`}
                      onClick={() => {
                        toggleCar(car, i);
                        setOpenDropdown(prev => ({ ...prev, [carKey]: null }));
                      }}
                    >
                      <div className="flex items-center gap-[14px] min-w-0">
                        <span className={`flex items-center justify-center w-8 h-8 rounded-[10px] text-[14px] transition-all duration-300 ${isExpanded ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white rotate-90" : "bg-[#eff6ff] text-blue-600"}`}>
                          <FaChevronRight />
                        </span>
                        {React.createElement(getOemIcon(oem, car.car_model), { className: "text-[28px] text-blue-600 flex-shrink-0" })}
                        <div className="flex flex-col gap-1 min-w-0">
                          <h3 className="text-[18px] font-bold text-[#1f2937] m-0">{car.car_model}</h3>
                          <span className="text-[13px] text-[#64748b] font-medium">{car.company.join(", ")}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 flex-shrink-0">
                        {isExpanded && (
                          <div className="flex items-center gap-4 mr-2" onClick={(e) => e.stopPropagation()}>
                            {/* Dual Filter Dropdowns */}
                            <div className="flex items-center gap-2">
                              <div className="relative">
                                <button
                                  className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all ${openDropdown[carKey] === 'category'
                                    ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                    : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                                    }`}
                                  onClick={() => {
                                    toggleDropdown(carKey, 'category');
                                    setCatSearch("");
                                  }}
                                >
                                  {/* <MdCategory className="text-[16px]" /> */}
                                  <span>Cat: {(selectedCategories[carKey] || []).length === Object.keys(car.categorized_features || {}).length ? "All" : (selectedCategories[carKey] || []).length}</span>
                                  {openDropdown[carKey] === 'category' ? <FaChevronUp /> : <FaChevronDown />}
                                </button>

                                {openDropdown[carKey] === 'category' && (
                                  <div className="absolute right-0 top-full mt-1 w-[300px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                    <div className="p-3 bg-gray-50 border-b border-gray-200">
                                      <div className="relative mb-2">
                                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                                        <input
                                          type="text"
                                          placeholder="Search categories..."
                                          className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded text-[13px] outline-none focus:border-blue-500"
                                          value={catSearch}
                                          onChange={(e) => setCatSearch(e.target.value)}
                                        />
                                      </div>
                                      <div className="flex gap-2">
                                        <button
                                          className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                          onClick={() => {
                                            const allCats = Object.keys(car.categorized_features || {});
                                            setSelectedCategories(prev => ({ ...prev, [carKey]: allCats }));
                                          }}
                                        >
                                          Select all
                                        </button>
                                        <button
                                          className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                          onClick={() => setSelectedCategories(prev => ({ ...prev, [carKey]: [] }))}
                                        >
                                          Deselect all
                                        </button>
                                      </div>
                                    </div>
                                    <div className="p-2 max-h-[300px] overflow-y-auto">
                                      <div className="flex flex-col">
                                        {Object.keys(car.categorized_features || {})
                                          .sort()
                                          .filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase()))
                                          .map(cat => (
                                            <label key={cat} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer group">
                                              <input
                                                type="checkbox"
                                                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                checked={(selectedCategories[carKey] || []).includes(cat)}
                                                onChange={(e) => {
                                                  const isChecked = e.target.checked;
                                                  setSelectedCategories(prev => {
                                                    const current = prev[carKey] || [];
                                                    const updated = isChecked ? [...current, cat] : current.filter(c => c !== cat);
                                                    return { ...prev, [carKey]: updated };
                                                  });

                                                  if (!isChecked) {
                                                    const featuresToRemove = new Set(car.categorized_features?.[cat] || []);
                                                    setTempFeatures(prev => ({
                                                      ...prev,
                                                      [carKey]: (prev[carKey] || []).filter(f => !featuresToRemove.has(f))
                                                    }));
                                                  }
                                                }}
                                              />
                                              <span
                                                className="text-[13px] font-bold transition-colors"
                                                style={{ color: DIM_COLORS[cat] || '#374151' }}
                                              >
                                                {cat}
                                              </span>
                                            </label>
                                          ))}
                                      </div>
                                    </div>
                                    <div className="p-3 bg-gray-50 border-t border-gray-200">
                                      <button
                                        className="w-full py-2 bg-blue-600 text-white rounded text-[13px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        onClick={() => {
                                          const currentCats = selectedCategories[carKey] || [];
                                          const allFeaturesInCats = currentCats.flatMap(cat => car.categorized_features?.[cat] || []);
                                          setVisibleFeatures(prev => ({ ...prev, [carKey]: allFeaturesInCats }));
                                          setTempFeatures(prev => ({ ...prev, [carKey]: allFeaturesInCats }));
                                          toggleDropdown(carKey, 'category');
                                        }}
                                        disabled={(selectedCategories[carKey] || []).length === 0}
                                      >
                                        Done
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="relative">
                                <button
                                  className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${openDropdown[carKey] === 'features'
                                    ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                    : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                                    }`}
                                  onClick={() => {
                                    toggleDropdown(carKey, 'features');
                                    setFilterSearch("");
                                  }}
                                  disabled={(selectedCategories[carKey] || []).length === 0}
                                >
                                  {/* <BsGrid3X3GapFill className="text-[16px]" /> */}
                                  <span>Features / Specs : {(!visibleFeatures[carKey] || new Set(allFeaturesRaw).size === totalFeaturesForSelected) ? "All" : new Set(allFeaturesRaw).size}</span>
                                  {openDropdown[carKey] === 'features' ? <FaChevronUp /> : <FaChevronDown />}
                                </button>

                                {openDropdown[carKey] === 'features' && (
                                  <div className="absolute right-0 top-full mt-1 w-[320px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                    <div className="p-3 bg-gray-50 border-b border-gray-200">
                                      <div className="relative mb-2">
                                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                                        <input
                                          type="text"
                                          placeholder="Search features..."
                                          className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded text-[13px] outline-none focus:border-blue-500"
                                          value={filterSearch}
                                          onChange={(e) => setFilterSearch(e.target.value)}
                                        />
                                      </div>
                                      <div className="flex gap-2">
                                        <button
                                          className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                          onClick={() => {
                                            const currentCats = selectedCategories[carKey] || [];
                                            const feats = currentCats.flatMap(cat => car.categorized_features?.[cat] || []);
                                            setTempFeatures(prev => ({ ...prev, [carKey]: [...new Set([...(prev[carKey] || []), ...feats])] }));
                                          }}
                                        >
                                          Select all
                                        </button>
                                        <button
                                          className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                          onClick={() => {
                                            const currentCats = selectedCategories[carKey] || [];
                                            const featsToClear = new Set(currentCats.flatMap(cat => car.categorized_features?.[cat] || []));
                                            setTempFeatures(prev => ({ ...prev, [carKey]: (prev[carKey] || []).filter(f => !featsToClear.has(f)) }));
                                          }}
                                        >
                                          Deselect all
                                        </button>
                                      </div>
                                    </div>

                                    <div className="p-2 max-h-[300px] overflow-y-auto">
                                      <div className="flex flex-col gap-1">
                                        {(selectedCategories[carKey] || [])
                                          .flatMap(cat => (car.categorized_features?.[cat] || []).map(f => ({ feature: f, category: cat })))
                                          .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                                          .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()))
                                          .map((item, idx, arr) => {
                                            const showHeader = idx === 0 || item.category !== arr[idx - 1].category;
                                            return (
                                              <React.Fragment key={idx}>
                                                {showHeader && (
                                                  <div
                                                    className="text-[10px] font-bold uppercase tracking-wider mt-2 mb-1 px-2 border-l-2 py-0.5"
                                                    style={{ color: DIM_COLORS[item.category] || '#3b82f6', borderColor: DIM_COLORS[item.category] || '#3b82f6', backgroundColor: getCatColor(item.category, 0.05) }}
                                                  >
                                                    {item.category}
                                                  </div>
                                                )}
                                                <label className="flex items-center gap-2 p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                    checked={(tempFeatures[carKey] || []).includes(item.feature)}
                                                    onChange={(e) => {
                                                      const isChecked = e.target.checked;
                                                      setTempFeatures(prev => {
                                                        const current = prev[carKey] || [];
                                                        const updated = isChecked ? [...current, item.feature] : current.filter(f => f !== item.feature);
                                                        return { ...prev, [carKey]: updated };
                                                      });
                                                    }}
                                                  />
                                                  <span className="text-[13px] text-gray-700">{item.feature}</span>
                                                </label>
                                              </React.Fragment>
                                            );
                                          })}
                                      </div>
                                    </div>

                                    <div className="p-3 bg-gray-50 border-t border-gray-200 flex flex-col gap-2">
                                      <button
                                        className="w-full py-2 bg-blue-600 text-white rounded text-[13px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        onClick={() => {
                                          setVisibleFeatures(prev => ({ ...prev, [carKey]: [...(tempFeatures[carKey] || [])] }));
                                          toggleDropdown(carKey, 'features');
                                        }}
                                        disabled={(selectedCategories[carKey] || []).length === 0 || (tempFeatures[carKey] || []).length === 0}
                                      >
                                        Apply Selection
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Checkboxes */}
                            <div className="flex items-center gap-4 bg-blue-50/50 p-[6px_12px] rounded-[12px] border border-blue-100 shadow-sm">
                              <label className={`flex items-center gap-1.5 text-[10px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'specs' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                                <FaStar className="text-[12px]" />
                                <input
                                  type="checkbox"
                                  checked={filterType === 'features'}
                                  onChange={() => setFilterType(filterType === 'features' ? null : 'features')}
                                  disabled={filterType === 'specs'}
                                  className="w-3.5 h-3.5 rounded border-blue-400 text-blue-600 cursor-pointer"
                                />
                                Features
                              </label>
                              <div className="w-[1px] h-3 bg-blue-200" />
                              <label className={`flex items-center gap-1.5 text-[10px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'features' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                                <FaCog className="text-[12px]" />
                                <input
                                  type="checkbox"
                                  checked={filterType === 'specs'}
                                  onChange={() => setFilterType(filterType === 'specs' ? null : 'specs')}
                                  disabled={filterType === 'features'}
                                  className="w-3.5 h-3.5 rounded border-blue-400 text-blue-600 cursor-pointer"
                                />
                                Specs
                              </label>
                            </div>
                          </div>
                        )}
                        {/* Total Count Badge */}
                        <div className="flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-[12px] p-[8px_14px] min-w-[55px] transition-transform duration-300 hover:scale-105">
                          <strong className="text-[20px] line-height-[1.1]">{totalFeatures}</strong>
                          <small className="text-[10px] uppercase tracking-[0.5px] opacity-90">total</small>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Content Area */}
                    {isExpanded && (
                      <div className="border-t-2 border-[#e2e8f0] p-[20px_24px_24px] animate-slideDown bg-white rounded-b-[20px]">
                        {/* Price Buckets (one line, scrollable) */}
                        <div className="flex flex-col gap-4 mb-5">
                          <div className="flex gap-2.5 w-full overflow-x-auto pb-2 custom-scrollbar">
                            {(() => {
                              const validBuckets = Object.entries(car.features_by_price)
                                .map(([bucket, features]) => ({ bucket, features, filteredFeatures: getFilteredFeatures(features, carKey, false) }))
                                .filter(({ filteredFeatures }) => filteredFeatures.length > 0);

                              if (validBuckets.length === 0) {
                                return (
                                  <div className="flex items-center gap-3 p-4 bg-red-50 text-red-500 rounded-xl w-full text-[14px] font-medium border border-red-100">
                                    <FaTimesCircle className="text-lg opacity-80" />
                                    No features match the selected filters for this car.
                                  </div>
                                );
                              }

                              return validBuckets.map(({ bucket, filteredFeatures }) => {
                                const colors = bucketColors[bucket] || { bg: "#f1f5f9", border: "#94a3b8", text: "#475569" };
                                const isActive = activeTab === bucket;
                                return (
                                  <button
                                    key={bucket}
                                    className="flex items-center gap-2 p-[10px_18px] rounded-[12px] border-2 cursor-pointer text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] hover:-translate-y-[2px] hover:shadow-[0_4px_12px_rgba(0,0,0,0.15)] flex-shrink-0"
                                    onClick={() => { setActiveTab(bucket); setFeatureSearch(""); }}
                                    style={isActive ? { background: colors.border, color: "#fff", borderColor: colors.border } : { background: colors.bg, color: colors.text, borderColor: colors.border }}
                                  >
                                    <span className="font-bold">{bucket}</span>
                                    <span className="inline-flex items-center justify-center min-w-[24px] h-6 rounded-[12px] text-[11px] font-bold bg-[rgba(255,255,255,0.35)]">{filteredFeatures.length}</span>
                                  </button>
                                );
                              });
                            })()}
                          </div>
                        </div>

                        {/* Search Input */}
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

                        {/* Features Display */}
                        {activeTab && (
                          <div className="min-height-[60px]">
                            {car.features_by_price[activeTab]?.length > 0 ? (
                              <>
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5 animate-fadeInUp">
                                  {getFilteredFeatures(car.features_by_price[activeTab], carKey).map((f, j) => {
                                    const cat = getFeatureCategory(f);
                                    const catBg = getCatColor(cat, 0.12);
                                    const catBorder = getCatColor(cat, 0.4);
                                    return (
                                      <span
                                        key={j}
                                        className="inline-flex items-center gap-1.5 p-[8px_12px] bg-white border-2 rounded-[10px] text-[13px] font-medium text-[#1f2937] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] cursor-default hover:-translate-y-[2px] hover:scale-[1.02] hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)] hover:border-blue-300 whitespace-nowrap overflow-hidden text-ellipsis group"
                                        style={{ borderColor: (bucketColors[activeTab] || { border: "#94a3b8" }).border }}
                                        title={`${f} (${cat})`}
                                      >
                                        <div className="flex flex-col min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            {f.includes(":") ? (
                                              <FaCog className="text-[12px] flex-shrink-0 opacity-70" style={{ color: (bucketColors[activeTab] || { border: "#94a3b8" }).border }} />
                                            ) : (
                                              <FaStar className="text-[12px] flex-shrink-0" style={{ color: (bucketColors[activeTab] || { border: "#94a3b8" }).border }} />
                                            )}
                                            <span className="flex-1 overflow-hidden text-ellipsis">{f}</span>
                                          </div>
                                          <div
                                            className="mt-1 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-md self-start"
                                            style={{ backgroundColor: catBg, color: catBorder.replace('0.4', '1'), border: `1px solid ${catBorder}` }}
                                          >
                                            {cat}
                                          </div>
                                        </div>
                                      </span>
                                    );
                                  })}
                                </div>
                                {featureSearch && getFilteredFeatures(car.features_by_price[activeTab], carKey).length === 0 && (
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
