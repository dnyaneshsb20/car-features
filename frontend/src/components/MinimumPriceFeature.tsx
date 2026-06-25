import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaSearch, FaCar, FaChartLine, FaTags, FaRupeeSign } from "react-icons/fa";
import { MdCategory, MdBuild, MdTableChart } from "react-icons/md";
import { GiGearStickPattern } from "react-icons/gi";
import { AiOutlineFieldNumber } from "react-icons/ai";
import { SiTata, SiRenault, SiNissan, SiToyota, SiKia, SiMahindra, SiSkoda, SiVolkswagen, SiJeep, SiHonda, SiHyundai, SiMg, SiSuzuki, SiCitroen } from "react-icons/si";
import { PiMicrosoftExcelLogoFill } from "react-icons/pi";
import * as XLSX from 'xlsx-js-style';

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
import BASE_URL from "../util";
import Loader from "./Loader";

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
        setDynamicFeaturesWithValues(res.data.features_with_values);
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
  }, [selectedCategory, selectedFeature, vehicleType]);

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

    for (let cellId in ws) {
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
      <div className="flex items-center gap-3 mb-[30px] pb-[15px] border-b-3 border-blue-600">
        <FaTags className="text-[32px] text-blue-600" />
        <h2 className="text-[28px] text-[#333] font-bold m-0">Search by Features</h2>
      </div>

      {/* Filter Section */}
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[20px] p-[25px] mb-[30px] flex gap-5 flex-wrap items-end shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)]">
        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdCategory className="text-[18px] text-blue-600" />
            Select Category
          </label>
          <select
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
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

        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdBuild className="text-[18px] text-blue-600" />
            Select Feature
          </label>
          <select
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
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
          <div className="flex-1 min-w-[200px] animate-fadeIn">
            <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
              <MdBuild className="text-[18px] text-blue-600" />
              Select Value
            </label>
            <select
              className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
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
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[12px_28px] rounded-[12px] text-[15px] font-semibold cursor-pointer flex items-center gap-[10px] transition-all duration-300 min-w-[150px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] group"
          onClick={fetchMenu2}
          disabled={loading}
        >
          <FaSearch className="text-[18px] transition-transform duration-300 group-hover:scale-110" />
          Search Cars
        </button>


      </div>

      {/* Loading State */}
      {loading && <Loader message="Finding the best cars with selected features..." />}

      {/* Dynamic Message */}
      {searchInfo && !loading && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[15px_20px] rounded-[12px] mb-[30px] flex items-center justify-between animate-slideDown">
          <div className="flex items-center gap-3">
            <FaCar className="text-[28px] text-blue-600" />
            <h3 className="m-0 text-[18px] text-[#333] font-medium">
              Exploring cars with <span className="text-blue-600 font-bold">{searchInfo.feature}</span> feature
              under <span className="text-blue-600 font-bold">{searchInfo.category}</span> category
            </h3>
          </div>

          {menu4Result && (
            <button
              className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[10px_24px] rounded-[10px] text-[14px] font-semibold cursor-pointer flex items-center gap-[8px] transition-all duration-300 min-w-[140px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(22,163,74,0.3)] group"
              onClick={exportToExcel}
            >
              <PiMicrosoftExcelLogoFill className="text-[18px] transition-transform duration-300 group-hover:scale-110" />
              Export to Excel
            </button>
          )}

        </div>
      )}

      {/* Results */}
      {menu4Result && !loading && (
        <div className="flex flex-col gap-[40px] animate-fadeInUp">
          {/* Company-wise Minimum Price Section */}
          <div className="bg-white rounded-[20px] p-[25px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-3 mb-[25px] pb-[15px] border-b-2 border-[#e0e0e0]">
              <FaChartLine className="text-[28px] text-blue-600" />
              <h3 className="m-0 text-[22px] text-[#333] font-semibold">
                Minimum Price starting for Feature <span className="text-blue-600 font-bold">{searchInfo?.feature}</span>
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[12px]">
              <table className="w-full border-collapse bg-white rounded-[12px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><FaCar className="mr-2 text-[14px] inline align-middle" /> Company</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><GiGearStickPattern className="mr-2 text-[14px] inline align-middle" /> Model</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><AiOutlineFieldNumber className="mr-2 text-[14px] inline align-middle" /> Variant</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><FaRupeeSign className="mr-2 text-[14px] inline align-middle" /> Price (Lakh)</th>
                  </tr>
                </thead>
                <tbody>
                  {[...menu4Result.company_min].sort((a, b) => {
                    return extractPriceNum(a.price) - extractPriceNum(b.price);
                  }).map((row, i) => {
                    const isTata = row.company.toLowerCase().includes('tata');
                    return (
                      <tr key={i} className={`md:table-row flex flex-col border border-[#e0e0e0] md:border-0 rounded-[12px] md:rounded-none mb-4 md:mb-0 p-3 md:p-0 transition-all duration-300 hover:bg-[#f0f9ff] ${isTata ? 'bg-[#eff6ff] shadow-[inset_4px_0_0_0_#2563eb]' : ''}`}>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a] font-bold' : 'text-[#555]'}`} data-label="Company">
                          <span className="flex items-center gap-2">
                            {React.createElement(getOemIcon(row.company, row.model), { className: "text-[18px] flex-shrink-0 text-blue-600" })}
                            {row.company}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a] font-semibold' : 'text-[#555]'}`} data-label="Model">{row.model}</td>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a]' : 'text-[#555]'}`} data-label="Variant">{row.variant}</td>
                        <td className="md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[#2563eb] text-[16px] font-bold before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px]" data-label="Price">{row.price}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Model-wise Minimum Price Section */}
          <div className="bg-white rounded-[20px] p-[25px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)]">
            <div className="flex items-center gap-3 mb-[25px] pb-[15px] border-b-2 border-[#e0e0e0]">
              <MdTableChart className="text-[28px] text-blue-600" />
              <h3 className="m-0 text-[22px] text-[#333] font-semibold">
                Model-wise Minimum Price starting for Feature <span className="text-blue-600 font-bold">{searchInfo?.feature}</span>
              </h3>
            </div>

            <div className="overflow-x-auto rounded-[12px]">
              <table className="w-full border-collapse bg-white rounded-[12px] overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] md:table-row hidden">
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><FaCar className="mr-2 text-[14px] inline align-middle" /> Company</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><GiGearStickPattern className="mr-2 text-[14px] inline align-middle" /> Model</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><AiOutlineFieldNumber className="mr-2 text-[14px] inline align-middle" /> Variant</th>
                    <th className="p-[15px_20px] text-left text-white font-semibold text-[15px] uppercase tracking-[0.5px]"><FaRupeeSign className="mr-2 text-[14px] inline align-middle" /> Price (Lakh)</th>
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
                      <tr key={i} className={`md:table-row flex flex-col border border-[#e0e0e0] md:border-0 rounded-[12px] md:rounded-none mb-4 md:mb-0 p-3 md:p-0 transition-all duration-300 hover:bg-[#f0f9ff] ${isTata ? 'bg-[#eff6ff] shadow-[inset_4px_0_0_0_#2563eb]' : ''}`}>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a] font-bold' : 'text-[#555]'}`} data-label="Company">
                          <span className="flex items-center gap-2">
                            {React.createElement(getOemIcon(row.company, row.model), { className: "text-[18px] flex-shrink-0 text-blue-600" })}
                            {row.company}
                          </span>
                        </td>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a] font-semibold' : 'text-[#555]'}`} data-label="Model">{row.model}</td>
                        <td className={`md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[14px] before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px] ${isTata ? 'text-[#1e3a8a]' : 'text-[#555]'}`} data-label="Variant">{row.variant}</td>
                        <td className="md:table-cell flex justify-between items-center p-[10px] md:p-[12px_20px] border-b border-[#f0f0f0] md:border-b-[#f0f0f0] last:border-b-0 text-[#2563eb] text-[16px] font-bold before:content-[attr(data-label)] md:before:content-none before:font-bold before:text-[#333] before:mr-[15px]" data-label="Price">{row.price}</td>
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
        <div className="flex flex-col justify-center items-center text-center rounded-[20px] p-10 animate-fadeIn">
          <SiTata className="text-[64px] mb-5 text-blue-400" />
          <p className="text-[18px]">No cars found with the selected feature. Try different criteria!</p>
        </div>
      )}
    </div>
  );
}

export default MinimumPriceFeature;
