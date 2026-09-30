import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import XLSX from "xlsx-js-style";
import {
  Search as LucideSearch,
  Car as LucideCar,
  BarChart2,
  Tag,
  IndianRupee,
  Table2,
  Layers,
  Badge,
  Settings,
  ListOrdered,
  FileSpreadsheet,
  Fuel,
  Sparkles
} from "lucide-react";
import { Spinner } from "../../../components/Spinner";
import { getOemIcon } from "../../../utils/utils";

const BASE_URL: string = "http://127.0.0.1:8000"; // local
//const BASE_URL: string = "https://brand-intelligence-db82.onrender.com";
// const BASE_URL: string = "https://groin-corrode-overall.ngrok-free.dev";

interface FeatureItem {
  feature: string;
  category: string;
}

interface MinPriceRow {
  company: string;
  model: string;
  fuel_type?: string;
  variant: string;
  price: string;
  num_price?: number;
}

interface Menu4Result {
  company_min: MinPriceRow[];
  model_min: MinPriceRow[];
  available_fuel_types?: string[];
  fuel_counts?: Record<string, number>;
}

interface SearchInfo {
  category: string;
  feature: string;
  feature_value?: string;
  fuel_type?: string;
}

function extractPriceNum(priceStr: string | number): number {
  const match = String(priceStr).match(/(\d+\.?\d*)/);
  return match ? parseFloat(match[1]) : Infinity;
}

function MinimumPriceFeature({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [allFeatureItems, setAllFeatureItems] = useState<FeatureItem[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<string>("");
  const [selectedFuelType, setSelectedFuelType] = useState<"All" | "Petrol" | "Diesel" | "CNG">("All");
  const [menu4Result, setMenu4Result] = useState<Menu4Result | null>(null);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [featuresLoading, setFeaturesLoading] = useState<boolean>(true);
  const [featureValues, setFeatureValues] = useState<string[]>([]);
  const [selectedFeatureValue, setSelectedFeatureValue] = useState<string>("");
  const [featureValuesLoading, setFeatureValuesLoading] = useState<boolean>(false);

  const isIceMode = vehicleType === "ICE";

  // Available fuel types dynamically computed from database results for this feature
  const availableFuelTypes = useMemo(() => {
    if (!isIceMode) return [];
    if (menu4Result && Array.isArray(menu4Result.available_fuel_types)) {
      return menu4Result.available_fuel_types.filter(f => f !== "Electric") as ("Petrol" | "Diesel" | "CNG")[];
    }
    // Default before any search is performed
    return ["Petrol", "Diesel", "CNG"] as ("Petrol" | "Diesel" | "CNG")[];
  }, [menu4Result, isIceMode]);

  // If currently selected fuel type is no longer available in the results, reset to "All"
  useEffect(() => {
    if (selectedFuelType !== "All" && availableFuelTypes.length > 0 && !availableFuelTypes.includes(selectedFuelType)) {
      setSelectedFuelType("All");
    }
  }, [availableFuelTypes, selectedFuelType]);

  // ── DROPDOWN 1: Fetch categories via /first-dropdown (API 1) ──
  useEffect(() => {
    setCategoriesLoading(true);
    setSelectedCategory("");
    setSelectedFeature("");
    setSelectedFuelType("All");
    setAllFeatureItems([]);
    setMenu4Result(null);
    setSearchInfo(null);
    setFeatureValues([]);
    setSelectedFeatureValue("");

    axios.post<string[]>(`${BASE_URL}/first-dropdown`, {
      type: "category",
      vehicle_type: vehicleType
    })
      .then(res => {
        setCategories(Array.isArray(res.data) ? res.data : []);
        setCategoriesLoading(false);
      })
      .catch(err => {
        console.error("Error fetching categories from /first-dropdown:", err);
        setCategoriesLoading(false);
      });
  }, [vehicleType]);

  // ── DROPDOWN 2: Fetch features via /second-dropdown (API 2) ──
  // If selectedCategory is empty ("All Categories"), /second-dropdown returns all features immediately.
  // If selectedCategory is chosen, /second-dropdown returns only that category's features.
  useEffect(() => {
    setFeaturesLoading(true);
    setSelectedFeature("");
    setSelectedFeatureValue("");
    setFeatureValues([]);

    axios.post<{
      features?: string[];
      feature_items?: FeatureItem[];
      features_with_values?: string[];
    }>(`${BASE_URL}/second-dropdown`, {
      type: "category",
      type_name: selectedCategory || "all",
      vehicle_type: vehicleType
    })
      .then(res => {
        const raw = res.data;
        if (raw && Array.isArray(raw.feature_items) && raw.feature_items.length > 0) {
          setAllFeatureItems(raw.feature_items);
        } else if (raw && Array.isArray(raw.features)) {
          setAllFeatureItems(raw.features.map(f => ({ feature: f, category: selectedCategory || "" })));
        } else if (Array.isArray(raw)) {
          setAllFeatureItems(raw.map((f: any) => typeof f === "string" ? { feature: f, category: selectedCategory || "" } : f));
        } else {
          setAllFeatureItems([]);
        }
        setFeaturesLoading(false);
      })
      .catch(err => {
        console.error("Error fetching features from /second-dropdown:", err);
        setFeaturesLoading(false);
      });
  }, [selectedCategory, vehicleType]);

  // Features available for selection
  const displayedFeatures = allFeatureItems;

  // Handle category change: update category, triggering /second-dropdown automatically
  const handleCategoryChange = (newCategory: string) => {
    setSelectedCategory(newCategory);
  };

  // Handle feature change: fetch possible feature values
  const handleFeatureChange = (newFeature: string) => {
    setSelectedFeature(newFeature);
    setSelectedFeatureValue("");
    setFeatureValues([]);

    if (!newFeature) return;

    // Fetch feature values if this feature offers specific options
    setFeatureValuesLoading(true);
    axios.post<string[]>(`${BASE_URL}/third-dropdown`, {
      module: "menu4",
      action: "feature_values",
      vehicle_type: vehicleType,
      category: selectedCategory || null,
      feature: newFeature
    })
      .then(res => {
        const vals = Array.isArray(res.data) ? res.data : [];
        setFeatureValues(vals);
        setFeatureValuesLoading(false);
      })
      .catch(err => {
        console.error("Error fetching feature values:", err);
        setFeatureValues([]);
        setFeatureValuesLoading(false);
      });
  };

  // Execute search function
  const executeSearch = useCallback((cat: string, feat: string, featVal: string, fuel: string) => {
    if (!feat) return;

    const matchedCategory = cat || allFeatureItems.find(item => item.feature === feat)?.category || "All Categories";

    setLoading(true);
    setSearchInfo({
      category: matchedCategory,
      feature: feat,
      feature_value: featVal || undefined,
      fuel_type: vehicleType === "ICE" ? fuel : "Electric"
    });

    axios.post<Menu4Result>(`${BASE_URL}/search_by_feature`, {
      module: "menu4",
      action: "logic",
      vehicle_type: vehicleType,
      category: cat || null,
      feature: feat,
      feature_value: featVal || null,
      fuel_type: vehicleType === "ICE" ? fuel : "All"
    })
      .then(res => {
        setMenu4Result(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error executing search_by_feature:", err);
        setLoading(false);
      });
  }, [allFeatureItems, vehicleType]);

  const handleSearchClick = () => {
    if (!selectedFeature) {
      alert("Please select a feature to search");
      return;
    }

    executeSearch(selectedCategory, selectedFeature, selectedFeatureValue, selectedFuelType);
  };

  // When user clicks a fuel type tab, switch filter and re-run search if already searched
  const handleFuelFilterClick = (fuel: "All" | "Petrol" | "Diesel" | "CNG") => {
    setSelectedFuelType(fuel);
    if (selectedFeature && searchInfo) {
      executeSearch(selectedCategory, selectedFeature, selectedFeatureValue, fuel);
    }
  };

  const renderFuelBadge = (fuelType?: string) => {
    const ft = (fuelType || "Petrol").toLowerCase();
    if (ft.includes("diesel")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Diesel
        </span>
      );
    }
    if (ft.includes("cng")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
          CNG
        </span>
      );
    }
    if (ft.includes("electric")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
          Electric
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        Petrol
      </span>
    );
  };

  function exportToExcel() {
    if (!menu4Result || !searchInfo) return;

    const wb = XLSX.utils.book_new();
    const allData: any[][] = [];
    const merges: XLSX.Range[] = [];
    const boldCells = new Set<string>();
    let currentRow = 0;

    const isIce = vehicleType === "ICE";
    const displayFeat = searchInfo.feature + (searchInfo.feature_value ? ` (${searchInfo.feature_value})` : "");
    const fuelText = isIce && searchInfo.fuel_type && searchInfo.fuel_type !== "All"
      ? ` [Fuel: ${searchInfo.fuel_type}]`
      : "";

    // Main Header
    allData.push([`Currently exploring cars with ${displayFeat} feature under ${searchInfo.category} category${fuelText}`]);
    boldCells.add(XLSX.utils.encode_cell({ r: 0, c: 0 }));
    allData.push([]);
    currentRow = 2;

    // Table 1: Company-wise Min Price
    allData.push([`Minimum Price starting for Feature ${displayFeat}`.toUpperCase()]);
    boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c: 0 }));
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: isIce ? 4 : 3 } });
    currentRow++;

    const header = isIce
      ? ["Company", "Model", "Fuel Type", "Variant", "Price (Lakh)"]
      : ["Company", "Model", "Variant", "Price (Lakh)"];
    allData.push(header);
    header.forEach((_, c) => boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c })));
    currentRow++;

    [...menu4Result.company_min].sort((a, b) => extractPriceNum(a.price) - extractPriceNum(b.price)).forEach(row => {
      if (isIce) {
        allData.push([row.company, row.model, row.fuel_type || "Petrol", row.variant, row.price]);
      } else {
        allData.push([row.company, row.model, row.variant, row.price]);
      }
      currentRow++;
    });

    allData.push([]);
    currentRow++;

    // Table 2: Model-wise Min Price
    allData.push([`Model-wise Minimum Price starting for Feature ${displayFeat}`.toUpperCase()]);
    boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c: 0 }));
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: isIce ? 5 : 4 } });
    currentRow++;

    const header2 = isIce
      ? ["Rank", "Company", "Model", "Fuel Type", "Variant", "Price (Lakh)"]
      : ["Rank", "Company", "Model", "Variant", "Price (Lakh)"];
    allData.push(header2);
    header2.forEach((_, c) => boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c })));
    currentRow++;

    const rows2 = [...menu4Result.model_min];
    const companyMinPrice: Record<string, number> = {};
    rows2.forEach(row => {
      const comp = row.company.toLowerCase();
      const price = extractPriceNum(row.price);
      if (!(comp in companyMinPrice) || price < companyMinPrice[comp]) companyMinPrice[comp] = price;
    });
    rows2.sort((a, b) => {
      const compA = a.company.toLowerCase();
      const compB = b.company.toLowerCase();
      if (compA !== compB) return companyMinPrice[compA] - companyMinPrice[compB];
      return extractPriceNum(a.price) - extractPriceNum(b.price);
    }).forEach((row, idx) => {
      if (isIce) {
        allData.push([idx + 1, row.company, row.model, row.fuel_type || "Petrol", row.variant, row.price]);
      } else {
        allData.push([idx + 1, row.company, row.model, row.variant, row.price]);
      }
      currentRow++;
    });

    const ws = XLSX.utils.aoa_to_sheet(allData);
    const borderStyle = { style: 'thin', color: { rgb: "000000" } };

    for (const cellId in ws) {
      if (cellId[0] === '!') continue;
      const cell = ws[cellId];
      const isBold = boldCells.has(cellId);
      cell.s = {
        font: { bold: isBold, sz: 10 },
        alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
        border: {
          top: borderStyle,
          bottom: borderStyle,
          left: borderStyle,
          right: borderStyle
        }
      };
    }

    ws['!merges'] = merges;
    ws['!cols'] = isIce
      ? [{ wch: 8 }, { wch: 20 }, { wch: 20 }, { wch: 15 }, { wch: 30 }, { wch: 15 }]
      : [{ wch: 8 }, { wch: 20 }, { wch: 20 }, { wch: 30 }, { wch: 15 }];

    XLSX.utils.book_append_sheet(wb, ws, "Min Price Feature");
    const sanitizedFeat = displayFeat.replace(/[\/\\?%*:|"<>]/g, '_');
    XLSX.writeFile(wb, `Min_Price_${sanitizedFeat}${selectedFuelType !== "All" ? `_${selectedFuelType}` : ""}.xlsx`);
  }

  const displaySearchFeature = searchInfo
    ? searchInfo.feature + (searchInfo.feature_value ? ` (${searchInfo.feature_value})` : "")
    : "";

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      {/* Title */}
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <Tag className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Search by Features</h2>
      </div>

      {/* Filter Section */}
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[12px] p-3 mb-4 flex flex-col gap-3 shadow-sm border border-gray-100">
        <div className="flex gap-2 flex-wrap items-end w-full">
          {/* Optional Category Dropdown */}
          <div className="flex-1 min-w-[170px]">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
              <Layers className="text-[14px] text-blue-600" />
              Category <span className="text-[10px] text-gray-400 font-normal lowercase">(optional)</span>
            </label>
            <select
              className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              disabled={categoriesLoading || loading}
            >
              {categoriesLoading ? (
                <option>Loading categories...</option>
              ) : (
                <>
                  <option value="">All Categories (Direct Search)</option>
                  {categories.map((c, i) => (
                    <option key={i} value={c}>{c}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          {/* Select Feature Dropdown (Immediately enabled, with category hints) */}
          <div className="flex-[2] min-w-[240px]">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
              <Settings className="text-[14px] text-blue-600" />
              Select Feature
            </label>
            <select
              className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
              value={selectedFeature}
              onChange={(e) => handleFeatureChange(e.target.value)}
              disabled={featuresLoading || loading}
            >
              {featuresLoading ? (
                <option>Loading all features...</option>
              ) : displayedFeatures.length === 0 ? (
                <option value="">No features found</option>
              ) : (
                <>
                  <option value="">Choose a feature directly...</option>
                  {displayedFeatures.map((item, i) => (
                    <option key={i} value={item.feature}>
                      {item.feature} {!selectedCategory ? `[${item.category}]` : ""}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          {/* Feature Value Dropdown (if feature has values, optional) */}
          {featureValues.length > 0 && (
            <div className="flex-1 min-w-[160px] animate-fadeIn">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                <Settings className="text-[14px] text-blue-600" />
                Select Value <span className="text-[10px] text-gray-400 font-normal lowercase">(optional)</span>
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
                value={selectedFeatureValue}
                onChange={(e) => setSelectedFeatureValue(e.target.value)}
                disabled={featureValuesLoading || loading}
              >
                {featureValuesLoading ? (
                  <option>Loading values...</option>
                ) : (
                  <>
                    <option value="">All Values / Any Option ({featureValues.length})</option>
                    {featureValues.map((v, i) => (
                      <option key={i} value={v}>{v}</option>
                    ))}
                  </>
                )}
              </select>
            </div>
          )}

          {/* Search Cars Button */}
          <button
            className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[110px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(37,99,235,0.2)] group"
            onClick={handleSearchClick}
            disabled={loading || !selectedFeature}
          >
            <LucideSearch className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
            Search Cars
          </button>
        </div>

        {/* Fuel Type Filters (ICE Mode Only - Hidden in EV Mode, dynamically filtered) */}
        {isIceMode && availableFuelTypes.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-100 pt-2 flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] font-semibold text-gray-600 flex items-center gap-1">
                <Fuel className="text-[14px] text-blue-600" />
                Fuel Type Filter:
              </span>
              <div className="inline-flex rounded-lg bg-gray-100 p-0.5 border border-gray-200 flex-wrap">
                {/* "All Fuel Types" button */}
                <button
                  type="button"
                  onClick={() => handleFuelFilterClick("All")}
                  className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-all duration-200 flex items-center gap-1.5 ${
                    selectedFuelType === "All"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-gray-600 hover:text-gray-900 hover:bg-white/60"
                  }`}
                >
                  All Fuel Types {menu4Result?.fuel_counts ? `(${Object.values(menu4Result.fuel_counts).reduce((a, b) => a + b, 0)})` : ""}
                </button>

                {/* Only render buttons for fuel types that actually exist for this feature! */}
                {(["Petrol", "Diesel", "CNG"] as const).filter(f => availableFuelTypes.includes(f)).map(fuel => {
                  const isSelected = selectedFuelType === fuel;
                  const count = menu4Result?.fuel_counts?.[fuel];
                  return (
                    <button
                      key={fuel}
                      type="button"
                      onClick={() => handleFuelFilterClick(fuel)}
                      className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-all duration-200 flex items-center gap-1.5 ${
                        isSelected
                          ? fuel === "Petrol"
                            ? "bg-emerald-600 text-white shadow-sm"
                            : fuel === "Diesel"
                            ? "bg-amber-600 text-white shadow-sm"
                            : "bg-sky-600 text-white shadow-sm"
                          : "text-gray-600 hover:text-gray-900 hover:bg-white/60"
                      }`}
                    >
                      {fuel === "Petrol" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>}
                      {fuel === "Diesel" && <span className="w-1.5 h-1.5 rounded-full bg-amber-300"></span>}
                      {fuel === "CNG" && <span className="w-1.5 h-1.5 rounded-full bg-sky-300"></span>}
                      {fuel} {count !== undefined ? `(${count})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
            {selectedFeature && (
              <span className="text-[11px] text-gray-500 italic flex items-center gap-1">
                <Sparkles className="text-[12px] text-amber-500" />
                {availableFuelTypes.length === 1
                  ? `Only ${availableFuelTypes[0]} variants available for this feature`
                  : availableFuelTypes.includes("CNG")
                  ? "Tip: Click CNG or Diesel to filter out Petrol variants"
                  : "Tip: Only fuels available in market for this feature are shown"}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Loading State */}
      {loading && <Spinner message="Finding the best cars with selected features..." />}

      {/* Dynamic Exploration Message */}
      {searchInfo && !loading && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[8px_12px] rounded-[8px] mb-4 flex items-center justify-between animate-slideDown flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <LucideCar className="text-[18px] text-blue-600 flex-shrink-0" />
            <h3 className="m-0 text-[13px] text-[#333] font-medium">
              Exploring cars with <span className="text-blue-600 font-bold">{displaySearchFeature}</span> feature
              under <span className="text-blue-600 font-bold">{searchInfo.category}</span> category
              {isIceMode && searchInfo.fuel_type && searchInfo.fuel_type !== "All" && (
                <span className="ml-2 inline-flex items-center">
                  filtered by <span className="ml-1">{renderFuelBadge(searchInfo.fuel_type)}</span>
                </span>
              )}
            </h3>
          </div>
          {menu4Result && (
            <button
              className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[6px_14px] rounded-[6px] text-[12px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(22,163,74,0.3)] group flex-shrink-0"
              onClick={exportToExcel}
            >
              <FileSpreadsheet className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
              Export to Excel
            </button>
          )}
        </div>
      )}

      {/* Results Tables */}
      {menu4Result && !loading && (
        <div className="flex flex-col gap-6 animate-fadeInUp">
          {/* Table 1: Company-wise Minimum Price Section */}
          <div className="bg-white rounded-[12px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#e0e0e0]">
              <BarChart2 className="text-[18px] text-blue-600" />
              <h3 className="m-0 text-[15px] text-[#333] font-semibold">
                Minimum Price starting for Feature <span className="text-blue-600 font-bold">{displaySearchFeature}</span> (OEM Overview)
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[8px]">
              <table className="w-full border-collapse bg-white rounded-[8px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><LucideCar className="mr-1 text-[10px] inline align-middle" /> Company</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Layers className="mr-1 text-[10px] inline align-middle" /> Model</th>
                    {isIceMode && (
                      <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Fuel className="mr-1 text-[10px] inline align-middle" /> Fuel Type</th>
                    )}
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><ListOrdered className="mr-1 text-[10px] inline align-middle" /> Lowest Variant</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><IndianRupee className="mr-1 text-[10px] inline align-middle" /> Price (Lakh)</th>
                  </tr>
                </thead>
                <tbody>
                  {[...menu4Result.company_min].sort((a, b) => {
                    return extractPriceNum(a.price) - extractPriceNum(b.price);
                  }).map((row, i) => {
                    const isTata = row.company.toLowerCase().includes('tata');
                    return (
                      <tr key={i} className={`md:table-row flex flex-col border border-[#e0e0e0] md:border-0 rounded-[8px] md:rounded-none mb-2 md:mb-0 p-2 md:p-0 transition-all duration-300 hover:bg-[#f0f9ff] ${isTata ? 'bg-[#eff6ff] shadow-[inset_2px_0_0_0_#2563eb]' : ''}`}>
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-bold' : 'text-[#555]'}`} data-label="Company">
                          <span className="flex items-center gap-1">
                            {React.createElement(getOemIcon(row.company, row.model), { className: "text-[12px] flex-shrink-0 text-blue-600" })}
                            {row.company}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-semibold' : 'text-[#555]'}`} data-label="Model">{row.model}</td>
                        {isIceMode && (
                          <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]`} data-label="Fuel Type">{renderFuelBadge(row.fuel_type)}</td>
                        )}
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a]' : 'text-[#555]'}`} data-label="Variant">{row.variant}</td>
                        <td className="md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[#2563eb] text-[12px] font-bold before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]" data-label="Price">{row.price}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Model-wise Minimum Price Section (with Rank column as specified in Plan FR-6 / Section 5.2 C) */}
          <div className="bg-white rounded-[12px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#e0e0e0]">
              <Table2 className="text-[18px] text-blue-600" />
              <h3 className="m-0 text-[15px] text-[#333] font-semibold">
                Model-wise Minimum Price starting for Feature <span className="text-blue-600 font-bold">{displaySearchFeature}</span>
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[8px]">
              <table className="w-full border-collapse bg-white rounded-[8px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[8px_12px] text-center text-white font-semibold text-[11px] uppercase tracking-[0.5px] w-[60px]">Rank</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><LucideCar className="mr-1 text-[10px] inline align-middle" /> Company</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Layers className="mr-1 text-[10px] inline align-middle" /> Model</th>
                    {isIceMode && (
                      <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Fuel className="mr-1 text-[10px] inline align-middle" /> Fuel Type</th>
                    )}
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><ListOrdered className="mr-1 text-[10px] inline align-middle" /> Lowest Variant</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><IndianRupee className="mr-1 text-[10px] inline align-middle" /> Price (Lakh)</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const rows = [...menu4Result.model_min];
                    const companyMinPrice: Record<string, number> = {};
                    rows.forEach(row => {
                      const comp = row.company.toLowerCase();
                      const price = extractPriceNum(row.price);
                      if (!(comp in companyMinPrice) || price < companyMinPrice[comp]) {
                        companyMinPrice[comp] = price;
                      }
                    });
                    rows.sort((a, b) => {
                      const compA = a.company.toLowerCase();
                      const compB = b.company.toLowerCase();
                      if (compA !== compB) return companyMinPrice[compA] - companyMinPrice[compB];
                      return extractPriceNum(a.price) - extractPriceNum(b.price);
                    });
                    return rows;
                  })().map((row, i) => {
                    const isTata = row.company.toLowerCase().includes('tata');
                    return (
                      <tr key={i} className={`md:table-row flex flex-col border border-[#e0e0e0] md:border-0 rounded-[8px] md:rounded-none mb-2 md:mb-0 p-2 md:p-0 transition-all duration-300 hover:bg-[#f0f9ff] ${isTata ? 'bg-[#eff6ff] shadow-[inset_2px_0_0_0_#2563eb]' : ''}`}>
                        <td className="md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] font-bold text-gray-500 md:text-center before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]" data-label="Rank">
                          <span className="inline-block w-5 h-5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold leading-5 text-center">
                            {i + 1}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-bold' : 'text-[#555]'}`} data-label="Company">
                          <span className="flex items-center gap-1">
                            {React.createElement(getOemIcon(row.company, row.model), { className: "text-[12px] flex-shrink-0 text-blue-600" })}
                            {row.company}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-semibold' : 'text-[#555]'}`} data-label="Model">{row.model}</td>
                        {isIceMode && (
                          <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]`} data-label="Fuel Type">{renderFuelBadge(row.fuel_type)}</td>
                        )}
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a]' : 'text-[#555]'}`} data-label="Variant">{row.variant}</td>
                        <td className="md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[#2563eb] text-[12px] font-bold before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]" data-label="Price">{row.price}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* No Results Message */}
      {!loading && menu4Result && menu4Result.company_min.length === 0 && menu4Result.model_min.length === 0 && (
        <div className="flex flex-col justify-center items-center text-center rounded-[10px] p-8 bg-white border border-gray-100 shadow-sm animate-fadeIn">
          <Badge className="text-[32px] mb-2 text-blue-400" />
          <p className="text-[14px] text-gray-700 font-medium">No cars found matching the selected feature and fuel type criteria.</p>
          <p className="text-[12px] text-gray-400 mt-1">Try switching to "All Fuel Types" or exploring a different feature.</p>
        </div>
      )}
    </div>
  );
}

export default MinimumPriceFeature;
