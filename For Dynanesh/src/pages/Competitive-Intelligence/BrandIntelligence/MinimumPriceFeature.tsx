import React, { useEffect, useState } from "react";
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
  FileSpreadsheet
} from "lucide-react";
import { Spinner } from "../../../components/Spinner";
import { getOemIcon } from "../../../utils/utils";

// const BASE_URL: string = "http://127.0.0.1:8000"; // local
const BASE_URL: string = "https://brand-intelligence-db82.onrender.com";
// const BASE_URL: string = "https://groin-corrode-overall.ngrok-free.dev";

interface MinPriceRow {
  company: string;
  model: string;
  variant: string;
  price: string;
}

interface Menu4Result {
  company_min: MinPriceRow[];
  model_min: MinPriceRow[];
}

interface SearchInfo {
  category: string;
  feature: string;
}

function extractPriceNum(priceStr: string | number): number {
  const match = String(priceStr).match(/(\d+\.?\d*)/);
  return match ? parseFloat(match[1]) : Infinity;
}

function MinimumPriceFeature({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [features, setFeatures] = useState<string[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<string>("");
  const [menu4Result, setMenu4Result] = useState<Menu4Result | null>(null);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [featuresLoading, setFeaturesLoading] = useState<boolean>(false);
  const [featureValues, setFeatureValues] = useState<string[]>([]);
  const [selectedFeatureValue, setSelectedFeatureValue] = useState<string>("");
  const [featureValuesLoading, setFeatureValuesLoading] = useState<boolean>(false);
  const [dynamicFeaturesWithValues, setDynamicFeaturesWithValues] = useState<string[]>([]);

  // Fetch categories
  useEffect(() => {
    setCategoriesLoading(true);
    setSelectedCategory("");
    setSelectedFeature("");
    setFeatures([]);
    setMenu4Result(null);
    setSearchInfo(null);
    setFeatureValues([]);
    setSelectedFeatureValue("");
    setDynamicFeaturesWithValues([]);

    axios.post<string[]>(`${BASE_URL}/first-dropdown`, {
      type: "category",
      vehicle_type: vehicleType
    })
      .then(res => {
        setCategories(res.data);
        setCategoriesLoading(false);
      })
      .catch(err => {
        console.error(err);
        setCategoriesLoading(false);
      });
  }, [vehicleType]);

  // Fetch features
  useEffect(() => {
    if (!selectedCategory) {
      setFeatures([]);
      return;
    }

    setFeaturesLoading(true);
    axios.post<{features: string[], features_with_values: string[]}>(`${BASE_URL}/second-dropdown`, {
      type: "category",
      type_name: selectedCategory,
      vehicle_type: vehicleType
    })
      .then(res => {
        setFeatures(res.data.features);
        setDynamicFeaturesWithValues(res.data.features_with_values || []);
        setFeaturesLoading(false);
      })
      .catch(err => {
        console.error(err);
        setFeaturesLoading(false);
      });
  }, [selectedCategory, vehicleType]);

  // Fetch feature values if applicable
  useEffect(() => {
    if (!selectedCategory || !selectedFeature) {
      setFeatureValues([]);
      setSelectedFeatureValue("");
      return;
    }

    if (!dynamicFeaturesWithValues.includes(selectedFeature)) {
      setFeatureValues([]);
      setSelectedFeatureValue("");
      return;
    }

    setFeatureValuesLoading(true);
    axios.post<string[]>(`${BASE_URL}/third-dropdown`, {
      module: "menu4",
      action: "feature_values",
      vehicle_type: vehicleType,
      category: selectedCategory,
      feature: selectedFeature
    })
      .then(res => {
        setFeatureValues(res.data);
        setSelectedFeatureValue("");
        setFeatureValuesLoading(false);
      })
      .catch(err => {
        console.error(err);
        setFeatureValuesLoading(false);
      });
  }, [selectedCategory, selectedFeature, vehicleType, dynamicFeaturesWithValues]);

  function fetchMenu2() {
    if (!selectedCategory || !selectedFeature) {
      alert("Please select both category and feature");
      return;
    }

    if (featureValues.length > 0 && !selectedFeatureValue) {
      alert(`Please select a value for ${selectedFeature}`);
      return;
    }

    setLoading(true);
    setSearchInfo({
      category: selectedCategory,
      feature: selectedFeature + (selectedFeatureValue ? ` (${selectedFeatureValue})` : "")
    });

    axios.post<Menu4Result>(`${BASE_URL}/search_by_feature`, {
      module: "menu4",
      action: "logic",
      vehicle_type: vehicleType,
      category: selectedCategory,
      feature: selectedFeature,
      feature_value: selectedFeatureValue || null
    })
      .then(res => {
        setMenu4Result(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }

  function exportToExcel() {
    if (!menu4Result || !searchInfo) return;

    const wb = XLSX.utils.book_new();
    const allData: any[][] = [];
    const merges: XLSX.Range[] = [];
    const boldCells = new Set<string>();
    let currentRow = 0;

    // Main Header
    allData.push([`Currently exploring cars with ${searchInfo.feature} feature under ${searchInfo.category} category`]);
    boldCells.add(XLSX.utils.encode_cell({ r: 0, c: 0 }));
    allData.push([]);
    currentRow = 2;

    // Table 1: Company-wise Min Price
    allData.push([`Minimum Price starting for Feature ${searchInfo.feature}`.toUpperCase()]);
    boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c: 0 }));
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: 3 } });
    currentRow++;

    const header1 = ["Company", "Model", "Variant", "Price (Lakh)"];
    allData.push(header1);
    header1.forEach((_, c) => boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c })));
    currentRow++;

    [...menu4Result.company_min].sort((a, b) => extractPriceNum(a.price) - extractPriceNum(b.price)).forEach(row => {
      allData.push([row.company, row.model, row.variant, row.price]);
      currentRow++;
    });

    allData.push([]);
    currentRow++;

    // Table 2: Model-wise Min Price
    allData.push([`Model-wise Minimum Price starting for Feature ${searchInfo.feature}`.toUpperCase()]);
    boldCells.add(XLSX.utils.encode_cell({ r: currentRow, c: 0 }));
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: 3 } });
    currentRow++;

    const header2 = ["Company", "Model", "Variant", "Price (Lakh)"];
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
    }).forEach(row => {
      allData.push([row.company, row.model, row.variant, row.price]);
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
    ws['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 25 }, { wch: 15 }];

    XLSX.utils.book_append_sheet(wb, ws, "Min Price Feature");
    XLSX.writeFile(wb, `Min_Price_${searchInfo.feature}.xlsx`);
  }

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <Tag className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Search by Features</h2>
      </div>

      {/* Filter Section */}
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[12px] p-3 mb-4 flex gap-2 flex-wrap items-end">
        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <Layers className="text-[14px] text-blue-600" />
            Select Category
          </label>
          <select
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            disabled={categoriesLoading || loading}
          >
            {categoriesLoading ? (
              <option>Loading categories...</option>
            ) : categories.length === 0 ? (
              <option>No categories available</option>
            ) : (
              <>
                <option value="">Choose a category</option>
                {categories.map((c, i) => (
                  <option key={i} value={c}>{c}</option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <Settings className="text-[14px] text-blue-600" />
            Select Feature
          </label>
          <select
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
            value={selectedFeature}
            onChange={(e) => setSelectedFeature(e.target.value)}
            disabled={!selectedCategory || featuresLoading || loading}
          >
            {featuresLoading ? (
              <option>Loading features...</option>
            ) : (
              <>
                <option value="">
                  {!selectedCategory ? "Please select category first" : "Choose a feature"}
                </option>
                {features.map((f, i) => (
                  <option key={i} value={f}>{f}</option>
                ))}
              </>
            )}
          </select>
        </div>

        {featureValues.length > 0 && (
          <div className="flex-1 min-w-[140px] animate-fadeIn">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
              <Settings className="text-[14px] text-blue-600" />
              Select Value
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
                  <option value="">Choose a value</option>
                  {featureValues.map((v, i) => (
                    <option key={i} value={v}>{v}</option>
                  ))}
                </>
              )}
            </select>
          </div>
        )}

        <button
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[90px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(37,99,235,0.2)] group"
          onClick={fetchMenu2}
          disabled={loading}
        >
          <LucideSearch className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
          Search Cars
        </button>
      </div>

      {/* Loading State */}
      {loading && <Spinner message="Finding the best cars with selected features..." />}

      {/* Dynamic Message */}
      {searchInfo && !loading && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[8px_12px] rounded-[8px] mb-4 flex items-center justify-between animate-slideDown">
          <div className="flex items-center gap-3">
            <LucideCar className="text-[18px] text-blue-600" />
            <h3 className="m-0 text-[13px] text-[#333] font-medium">
              Exploring cars with <span className="text-blue-600 font-bold">{searchInfo.feature}</span> feature
              under <span className="text-blue-600 font-bold">{searchInfo.category}</span> category
            </h3>
          </div>
          {menu4Result && (
            <button
              className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[6px_14px] rounded-[6px] text-[12px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(22,163,74,0.3)] group"
              onClick={exportToExcel}
            >
              <FileSpreadsheet className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
              Export to Excel
            </button>
          )}
        </div>
      )}

      {/* Results */}
      {menu4Result && !loading && (
        <div className="flex flex-col gap-6 animate-fadeInUp">
          {/* Company-wise Minimum Price Section */}
          <div className="bg-white rounded-[12px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#e0e0e0]">
              <BarChart2 className="text-[18px] text-blue-600" />
              <h3 className="m-0 text-[15px] text-[#333] font-semibold">
                Minimum Price starting for Feature <span className="text-blue-600 font-bold">{searchInfo?.feature}</span>
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[8px]">
              <table className="w-full border-collapse bg-white rounded-[8px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><LucideCar className="mr-1 text-[10px] inline align-middle" /> Company</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Layers className="mr-1 text-[10px] inline align-middle" /> Model</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><ListOrdered className="mr-1 text-[10px] inline align-middle" /> Variant</th>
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
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a]' : 'text-[#555]'}`} data-label="Variant">{row.variant}</td>
                        <td className="md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[#2563eb] text-[12px] font-bold before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px]" data-label="Price">{row.price}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Model-wise Minimum Price Section */}
          <div className="bg-white rounded-[12px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#e0e0e0]">
              <Table2 className="text-[18px] text-blue-600" />
              <h3 className="m-0 text-[15px] text-[#333] font-semibold">
                Model-wise Minimum Price starting for Feature <span className="text-blue-600 font-bold">{searchInfo?.feature}</span>
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[8px]">
              <table className="w-full border-collapse bg-white rounded-[8px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><LucideCar className="mr-1 text-[10px] inline align-middle" /> Company</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><Layers className="mr-1 text-[10px] inline align-middle" /> Model</th>
                    <th className="p-[8px_12px] text-left text-white font-semibold text-[11px] uppercase tracking-[0.5px]"><ListOrdered className="mr-1 text-[10px] inline align-middle" /> Variant</th>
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
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-bold' : 'text-[#555]'}`} data-label="Company">
                          <span className="flex items-center gap-1">
                            {React.createElement(getOemIcon(row.company, row.model), { className: "text-[12px] flex-shrink-0 text-blue-600" })}
                            {row.company}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[6px] md:p-[8px_12px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[11px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[8px] ${isTata ? 'text-[#1e3a8a] font-semibold' : 'text-[#555]'}`} data-label="Model">{row.model}</td>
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
        <div className="flex flex-col justify-center items-center text-center rounded-[10px] p-4 animate-fadeIn">
          <Badge className="text-[32px] mb-2 text-blue-400" />
          <p className="text-[13px]">No cars found with the selected feature. Try different criteria!</p>
        </div>
      )}
    </div>
  );
}

export default MinimumPriceFeature;
