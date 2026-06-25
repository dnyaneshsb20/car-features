import React, { useState, useEffect } from 'react';
import axios from 'axios';
import XLSX from 'xlsx-js-style';
import {
  Badge,
  CheckCircle,
  MinusCircle,
  Info,
  Search,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Layers,
  FileSpreadsheet
} from "lucide-react";
const BASE_URL: string = "http://127.0.0.1:8000";
// const BASE_URL: string = "https://groin-corrode-overall.ngrok-free.dev";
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
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};
interface ScorecardItem {
  model: string;
  variant: string;
  oem: string;
  price_lakh: number;
  feature_count: number;
  price_per_feature?: number;
  overall: number;
  category_scores: Record<string, number>;
  buyer_tags: string[];
  is_recommended?: boolean;
  variant_tag?: string;
}
interface FeatureTableRow {
  category: string;
  feature: string;
  values: (boolean | string)[];
  winner_index: number | null;
}
interface Recommendation {
  reason: string;
}
interface CompareResult {
  scorecard: ScorecardItem[];
  feature_table: FeatureTableRow[];
  recommendation: Recommendation;
}
interface MlInfo {
  enabled: boolean;
  scoring?: string;
  lasso_r2?: number;
  buyer_segments?: number;
}
interface PriceRangeData {
  price_range?: {
    min: number;
    max: number;
  }
}

/** Extract boolean "has feature" from SOPData objects or plain boolean/string values */
const getFeatureTruth = (v: any): boolean => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
    return v.hasFeature;
  }
  return !!v;
};
const ModelComparison = ({ vehicleType = "ICE" }: { vehicleType?: string }) => {
  const [oems, setOems] = useState<string[]>([]);
  const [tataModels, setTataModels] = useState<string[]>([]);
  const [mlInfo, setMlInfo] = useState<MlInfo | null>(null);
  const [showMlPanel, setShowMlPanel] = useState<boolean>(false);
  const [tataModel, setTataModel] = useState<string>("");
  const [tataVariants, setTataVariants] = useState<string[]>([]);
  const [tataVariant, setTataVariant] = useState<string>("");
  const [r1Oem, setR1Oem] = useState<string>("");
  const [r1Models, setR1Models] = useState<string[]>([]);
  const [r1Model, setR1Model] = useState<string>("");
  const [r1Variants, setR1Variants] = useState<string[]>([]);
  const [r1Variant, setR1Variant] = useState<string>("");
  const [r2Oem, setR2Oem] = useState<string>("");
  const [r2Models, setR2Models] = useState<string[]>([]);
  const [r2Model, setR2Model] = useState<string>("");
  const [r2Variants, setR2Variants] = useState<string[]>([]);
  const [r2Variant, setR2Variant] = useState<string>("");
  const [hideCommon, setHideCommon] = useState<boolean>(false);
  const [showWinner, setShowWinner] = useState<boolean>(true);
  const [showFPP, setShowFPP] = useState<boolean>(true);
  const [showScoreNote, setShowScoreNote] = useState<boolean>(false);
  const [showAdvantages, setShowAdvantages] = useState<boolean>(false);
  const [showDisadvantages, setShowDisadvantages] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [priceData, setPriceData] = useState<(PriceRangeData | undefined)[]>([]);
  const [openDropdown, setOpenDropdown] = useState<'category' | 'features' | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<string[]>([]);
  const [visibleFeatures, setVisibleFeatures] = useState<string[]>([]);
  const [tempFeatures, setTempFeatures] = useState<string[]>([]);
  const [catSearch, setCatSearch] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const toggleDropdown = (type: 'category' | 'features') => {
    setOpenDropdown(prev => prev === type ? null : type);
  };
  useEffect(() => {
    setTataModel("");
    setTataVariant("");
    setTataVariants([]);
    setR1Oem("");
    setR1Model("");
    setR1Variant("");
    setR2Oem("");
    setR2Model("");
    setR2Variant("");
    setResult(null);
    fetchInitialData();
  }, [vehicleType]);
  const fetchInitialData = async () => {
    try {
      const [oemRes, tataRes, mlRes] = await Promise.all([
        axios.post(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: vehicleType }),
        axios.post(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType }),
        axios.post(`${BASE_URL}/ml-info-fetch`, { module: 'market', action: 'ml_info', vehicle_type: vehicleType }).catch(() => ({ data: { enabled: false } }))
      ]);
      setOems(oemRes.data);
      setTataModels(tataRes.data);
      setMlInfo(mlRes.data);
    } catch (err: any) {
      setError("Failed to load initial data");
    }
  };
  const getR1Models = async (oem: string) => {
    if (!oem) return [];
    const res = await axios.post(`${BASE_URL}/oem-one-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    return res.data;
  };
  const getR1Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    const res = await axios.post(`${BASE_URL}/oem-one-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
    return res.data;
  };
  const getR2Models = async (oem: string) => {
    if (!oem) return [];
    const res = await axios.post(`${BASE_URL}/oem-two-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    return res.data;
  };
  const getR2Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    const res = await axios.post(`${BASE_URL}/oem-two-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
    return res.data;
  };
  const handleTataModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const model = e.target.value;
    setTataModel(model);
    setTataVariant("");
    setTataVariants([]);
    if (!model) return;
    const res = await axios.post(`${BASE_URL}/tata-variant`, { module: 'market', action: 'variants', model, vehicle_type: vehicleType });
    setTataVariants(res.data);
  };
  const handleCompare = async () => {
    if (!tataModel || !tataVariant || !r1Model || !r1Variant) return;
    setLoading(true);
    setError("");
    try {
      const body: any = {
        tata_model: tataModel,
        tata_variant: tataVariant,
        rival1_model: r1Model,
        rival1_variant: r1Variant,
        hide_common: false
      };
      if (r2Oem && r2Model && r2Variant) {
        body.rival2_model = r2Model;
        body.rival2_variant = r2Variant;
      }
      const res = await axios.post(`${BASE_URL}/smart-model-to-model-analyzer`, { ...body, vehicle_type: vehicleType });
      setResult(res.data);
      setPriceData(res.data.price_data || []);
      const allFeats = res.data.feature_table.map((f: any) => f.feature);
      const allCats = Array.from(new Set(res.data.feature_table.map((f: any) => f.category))) as string[];
      setVisibleFeatures(allFeats);
      setTempFeatures(allFeats);
      setVisibleCategories(allCats);
      setSelectedCategories(allCats);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Comparison failed");
    } finally {
      setLoading(false);
    }
  };
  const isReady = tataModel && tataVariant && r1Model && r1Variant;
  const exportToExcel = () => {
    if (!result) return;
    const workbook = XLSX.utils.book_new();
    const rows: any[] = [];
    const merges: any[] = [];
    rows.push([{ v: `Market Positioning Analysis: ${tataModel} vs Rivals`, s: { font: { bold: true, size: 16 }, alignment: { horizontal: "left" } } }]);
    rows.push([]);
    const headerStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
      fill: { fgColor: { rgb: "1E40AF" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: { top: { style: "thin", color: { rgb: "000000" } }, bottom: { style: "thin", color: { rgb: "000000" } }, left: { style: "thin", color: { rgb: "000000" } }, right: { style: "thin", color: { rgb: "000000" } } }
    };
    const cellStyle = {
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: { top: { style: "thin", color: { rgb: "E2E8F0" } }, bottom: { style: "thin", color: { rgb: "E2E8F0" } }, left: { style: "thin", color: { rgb: "E2E8F0" } }, right: { style: "thin", color: { rgb: "E2E8F0" } } }
    };
    const sectionHeaderStyle = { font: { bold: true, size: 12 }, alignment: { horizontal: "left" } };
    const categoryStyle = { ...cellStyle, font: { bold: true } };
    rows.push([{ v: "SCORECARD SUMMARY", s: sectionHeaderStyle }]);
    const scorecardHeader = ["Model", "Variant", "Overall Score", "Price (Lakh)"];
    rows.push(scorecardHeader.map(h => ({ v: h, s: headerStyle })));
    result.scorecard.forEach(sc => {
      rows.push([
        { v: sc.model, s: cellStyle },
        { v: sc.variant, s: cellStyle },
        { v: sc.overall, s: cellStyle },
        { v: sc.price_lakh || "N/A", s: cellStyle }
      ]);
    });
    rows.push([]);
    rows.push([]);
    rows.push([{ v: "DETAILED FEATURE COMPARISON", s: sectionHeaderStyle }]);

    const tableHeader = ["Category", "Feature"];
    result.scorecard.forEach(sc => tableHeader.push(`${sc.oem} ${sc.model} ${sc.variant}`));
    rows.push(tableHeader.map(h => ({ v: h, s: headerStyle })));
    let filtered_table = [...result.feature_table].sort((a, b) => {
      const catCompare = a.category.localeCompare(b.category);
      if (catCompare !== 0) return catCompare;
      return a.feature.localeCompare(b.feature);
    });
    if (visibleFeatures && visibleCategories) {
      const allowedFeats = new Set(visibleFeatures);
      const allowedCats = new Set(visibleCategories);
      filtered_table = filtered_table.filter(row =>
        allowedFeats.has(row.feature) && allowedCats.has(row.category)
      );
    }
    if (hideCommon || showAdvantages || showDisadvantages) {
      filtered_table = filtered_table.filter(row => {
        const tataHas = getFeatureTruth(row.values[0]);
        const others = row.values.slice(1);
        const allOthersHave = others.length > 0 && others.every(v => getFeatureTruth(v));
        const allOthersLack = others.length > 0 && others.every(v => !getFeatureTruth(v));
        const allSame = row.values.every(v => getFeatureTruth(v) === getFeatureTruth(row.values[0]));
        if (showAdvantages && showDisadvantages) return !allSame;
        if (showAdvantages) return tataHas && allOthersLack;
        if (showDisadvantages) return !tataHas && allOthersHave;
        if (hideCommon) return !allSame;
        return true;
      });
    }
    const catGroups: Record<string, any[]> = {};
    filtered_table.forEach(row => {
      if (!catGroups[row.category]) catGroups[row.category] = [];
      catGroups[row.category].push(row);
    });
    Object.entries(catGroups)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([cat, rowsData]) => {
        const startRow = rows.length;
        rowsData.forEach((rowData) => {
          const rowArr: any[] = [
            { v: cat, s: categoryStyle },
            { v: rowData.feature, s: cellStyle }
          ];
          rowData.values.forEach((v: any) => {
            rowArr.push({ v: typeof v === 'string' ? v : (getFeatureTruth(v) ? "YES" : "NO"), s: cellStyle });
          });
          rows.push(rowArr);
        });
        if (rowsData.length > 1) {
          merges.push({ s: { r: startRow, c: 0 }, e: { r: startRow + rowsData.length - 1, c: 0 } });
        }
      });
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!merges"] = merges;
    worksheet["!cols"] = [{ wch: 25 }, { wch: 35 }, ...result.scorecard.map(() => ({ wch: 20 }))];

    if (worksheet["A1"]) {
      worksheet["A1"].s = { font: { bold: true, size: 16 }, alignment: { horizontal: "left" } };
    }
    XLSX.utils.book_append_sheet(workbook, worksheet, "Analysis");
    XLSX.writeFile(workbook, `Market_Analysis_${tataModel}.xlsx`);
  };
  const renderTable = () => {
    if (!result) return null;
    let { scorecard, feature_table: raw_table } = result;
    let feature_table = [...raw_table].sort((a, b) => {
      const catCompare = a.category.localeCompare(b.category);
      if (catCompare !== 0) return catCompare;
      return a.feature.localeCompare(b.feature);
    });
    if (visibleFeatures && visibleCategories) {
      const allowedFeats = new Set(visibleFeatures);
      const allowedCats = new Set(visibleCategories);
      feature_table = feature_table.filter(row => allowedFeats.has(row.feature) && allowedCats.has(row.category));
    }
    if (hideCommon || showAdvantages || showDisadvantages) {
      feature_table = feature_table.filter(row => {
        const tataHas = getFeatureTruth(row.values[0]);
        const others = row.values.slice(1);
        const allOthersHave = others.length > 0 && others.every(v => getFeatureTruth(v));
        const allOthersLack = others.length > 0 && others.every(v => !getFeatureTruth(v));
        const allSame = row.values.every(v => getFeatureTruth(v) === getFeatureTruth(row.values[0]));
        if (showAdvantages && showDisadvantages) return !allSame;
        if (showAdvantages) return tataHas && allOthersLack;
        if (showDisadvantages) return !tataHas && allOthersHave;
        if (hideCommon) return !allSame;
        return true;
      });
    }
    const categories = Array.from(new Set(result.feature_table.map(r => r.category))).sort();
    const categorizedFeatures: Record<string, string[]> = {};
    result.feature_table.forEach(r => {
      if (!categorizedFeatures[r.category]) categorizedFeatures[r.category] = [];
      categorizedFeatures[r.category].push(r.feature);
    });
    const totalFeaturesForSelected = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []).length;
    return (
      <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] animate-fadeInUp min-h-[500px]">
        <div className="p-3 border-b border-[#f1f5f9] flex justify-between items-center bg-gradient-to-r from-white to-[#f8fafc] flex-wrap gap-4">
          <h3 className="text-[14px] font-bold text-[#1f2937] flex items-center gap-2 m-0">
            <LayoutGrid className="w-4 h-4 text-blue-600" />
            Comparison Table
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <button
                className={`flex items-center gap-1.5 p-[6px_12px] border rounded-[8px] text-[12px] font-medium cursor-pointer transition-all ${openDropdown === 'category' ? "bg-blue-600 border-blue-600 text-white shadow-sm" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}
                onClick={() => { toggleDropdown('category'); setCatSearch(""); }}
              >
                <span>Category: {selectedCategories.length === categories.length ? "All" : selectedCategories.length}</span>
                {openDropdown === 'category' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {openDropdown === 'category' && (
                <div className="absolute right-0 top-full mt-1 w-[280px] bg-white rounded-[8px] shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                  <div className="p-2 bg-gray-50 border-b border-gray-200">
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3" />
                      <input
                        type="text"
                        placeholder="Search categories..."
                        className="w-full pl-8 pr-2 py-1.5 bg-white border border-gray-300 rounded-[6px] text-[12px] outline-none focus:border-blue-500"
                        value={catSearch}
                        onChange={(e) => setCatSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded-[6px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => { setSelectedCategories(categories); setTempFeatures(result!.feature_table.map(f => f.feature)); }}
                      >Select all</button>
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded-[6px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => { setSelectedCategories([]); setTempFeatures([]); }}
                      >Deselect all</button>
                    </div>
                  </div>
                  <div className="p-1.5 max-h-[250px] overflow-y-auto">
                    <div className="flex flex-col">
                      {categories.filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase())).map(cat => (
                        <label key={cat} className="flex items-center gap-2 p-1.5 rounded-[6px] hover:bg-gray-50 cursor-pointer group">
                          <input
                            type="checkbox"
                            className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            checked={selectedCategories.includes(cat)}
                            onChange={(e) => {
                              const isChecked = e.target.checked;
                              setSelectedCategories(prev => isChecked ? [...prev, cat] : prev.filter(c => c !== cat));
                              if (!isChecked) {
                                const feats = new Set(categorizedFeatures[cat] || []);
                                setTempFeatures(prev => prev.filter(f => !feats.has(f)));
                              }
                            }}
                          />
                          <span className="text-[12px] font-bold transition-colors" style={{ color: DIM_COLORS[cat] || '#374151' }}>{cat}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50 border-t border-gray-200">
                    <button
                      className="w-full py-1.5 bg-blue-600 text-white rounded-[6px] text-[12px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                        setVisibleFeatures(feats); setTempFeatures(feats); setVisibleCategories([...selectedCategories]); toggleDropdown('category');
                      }}
                      disabled={selectedCategories.length === 0}
                    >Done</button>
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                className={`flex items-center gap-1.5 p-[6px_12px] border rounded-[8px] text-[12px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${openDropdown === 'features' ? "bg-blue-600 border-blue-600 text-white shadow-sm" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}
                onClick={() => { toggleDropdown('features'); setFilterSearch(""); }}
                disabled={selectedCategories.length === 0}
              >
                <span>Features: {visibleFeatures.length === totalFeaturesForSelected ? "All" : visibleFeatures.length}</span>
                {openDropdown === 'features' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {openDropdown === 'features' && (
                <div className="absolute right-0 top-full mt-1 w-[300px] bg-white rounded-[8px] shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                  <div className="p-2 bg-gray-50 border-b border-gray-200">
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3" />
                      <input
                        type="text"
                        placeholder="Search features..."
                        className="w-full pl-8 pr-2 py-1.5 bg-white border border-blue-500 rounded-[6px] text-[12px] outline-none focus:border-blue-500"
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded-[6px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                          setTempFeatures(prev => [...new Set([...prev, ...feats])]);
                        }}
                      >Select all</button>
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded-[6px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          const featsToClear = new Set(selectedCategories.flatMap(cat => categorizedFeatures[cat] || []));
                          setTempFeatures(prev => prev.filter(f => !featsToClear.has(f)));
                        }}
                      >Deselect all</button>
                    </div>
                  </div>
                  <div className="p-1.5 max-h-[250px] overflow-y-auto">
                    <div className="flex flex-col gap-0.5">
                      {selectedCategories.flatMap(cat => (categorizedFeatures[cat] || []).map(f => ({ feature: f, category: cat })))
                        .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                        .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()))
                        .map((item, idx, arr) => {
                          const showHeader = idx === 0 || item.category !== arr[idx - 1].category;
                          return (
                            <React.Fragment key={idx}>
                              {showHeader && (
                                <div className="text-[9px] font-bold uppercase tracking-wider mt-1.5 mb-0.5 px-1.5 border-l-2 py-0.5" style={{ color: DIM_COLORS[item.category] || '#2563eb', borderColor: DIM_COLORS[item.category] || '#2563eb', backgroundColor: getCatColor(item.category, 0.05) }}>
                                  {item.category}
                                </div>
                              )}
                              <label className="flex items-center gap-1.5 p-1 rounded-[4px] hover:bg-gray-50 cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="w-3 h-3 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  checked={tempFeatures.includes(item.feature)}
                                  onChange={(e) => {
                                    const isChecked = e.target.checked;
                                    setTempFeatures(prev => isChecked ? [...prev, item.feature] : prev.filter(f => f !== item.feature));
                                  }}
                                />
                                <span className="text-[11px] text-gray-700">{item.feature}</span>
                              </label>
                            </React.Fragment>
                          );
                        })}
                    </div>
                  </div>
                  <div className="p-2 bg-gray-50 border-t border-gray-200">
                    <button
                      className="w-full py-1.5 bg-blue-600 text-white rounded-[6px] text-[12px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => { setVisibleFeatures([...tempFeatures]); setVisibleCategories([...selectedCategories]); toggleDropdown('features'); }}
                      disabled={selectedCategories.length === 0 || tempFeatures.length === 0}
                    >Apply</button>
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={exportToExcel}
              className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[6px_12px] rounded-[8px] font-semibold text-[12px] cursor-pointer flex items-center gap-[6px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(22,163,74,0.3)] group"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-110" />
              <span>Export</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="w-full border-collapse text-[12px] min-w-[600px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] border-b-2 border-[#e2e8f0]">
                <th className="p-[12px_10px] font-bold text-[#1f2937] text-left text-[11px] uppercase tracking-[0.5px]">Feature</th>
                {scorecard.map((sc, i) => (
                  <th key={i} className="p-[12px_10px] font-bold text-[#1f2937] text-center text-[11px] uppercase tracking-[0.5px]">
                    <div className="flex flex-col items-center">
                      <span className={`inline-block text-[9px] font-bold p-[3px_10px] rounded-[20px] mb-2 ${i === 0 ? 'bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af]' : 'bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569]'}`}>
                        {i === 0 ? 'Tata' : sc.oem}
                      </span>
                      <div className="text-[13px] font-bold leading-tight">{sc.model.replace('TATA ', '')}</div>
                      <div className="text-[9px] opacity-70 font-normal mb-1">{sc.variant}</div>
                      {sc.variant_tag && (
                        <div className="mt-1">
                          <span className="text-[8px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-sm bgmi-tag-blue">
                            {sc.variant_tag}
                          </span>
                        </div>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {feature_table.reduce((acc: React.ReactNode[], row, idx, arr) => {
                const prevCat = idx > 0 ? arr[idx - 1].category : null;
                const catColor = DIM_COLORS[row.category] || '#475569';
                if (row.category !== prevCat) {
                  acc.push(
                    <tr key={`cat-${idx}`} className="font-extrabold text-[10px] uppercase tracking-[1px] border-l-4" style={{ borderLeftColor: catColor, backgroundColor: `${catColor}10` }}>
                      <td colSpan={scorecard.length + 1} className="p-[6px_12px]">
                        <div className="flex items-center gap-2" style={{ color: catColor }}>
                          <Layers className="w-3.5 h-3.5" />
                          {row.category}
                        </div>
                      </td>
                    </tr>
                  );
                }
                acc.push(
                  <tr key={idx} className="transition-all duration-200 hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white animate-row border-l-2" style={{ borderLeftColor: catColor, backgroundColor: `${catColor}10` }}>
                    <td className="p-[8px_10px] border-b border-[#f1f5f9] font-medium text-[#374151]">{row.feature}</td>
                    {row.values.map((v, i) => {
                      const isAvail = getFeatureTruth(v);
                      return (
                        <td key={i} className="p-[8px_10px] border-b border-[#f1f5f9] text-center">
                          <div className={`inline-flex items-center justify-center p-[4px] rounded-full text-[11px] font-semibold transition-all duration-200 ${isAvail ? "text-[#16a34a]" : "text-[#dc2626]"}`}>
                            {typeof v === 'string' ? (
                              <span className="text-[11px] font-bold text-[#1f2937] px-1">{v}</span>
                            ) : isAvail ? (
                              <CheckCircle className="w-4 h-4 text-[#22c55e]" />
                            ) : (
                              <MinusCircle className="w-4 h-4 text-[#ef4444]" />
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
                return acc;
              }, [])}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  const renderScorecard = () => {
    if (!result) return null;
    const { scorecard } = result;
    return (
      <div className="bg-white rounded-[20px] p-[20px] mb-[20px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <h3 className="text-[16px] font-bold text-[#1f2937] m-0 mb-3">Scorecard breakdown</h3>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4 mb-4">
          {scorecard.map((sc, i) => {
            const pd = priceData[i]?.price_range;
            return (
              <div key={i} className={`bg-[#f8fafc] rounded-[14px] p-[16px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${sc.is_recommended ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white' : 'border-[#e2e8f0]'}`}>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="h-6 mb-1">
                      {sc.is_recommended && (
                        <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[9px] font-bold p-[3px_8px] rounded-[20px] shadow-sm">★ Advantage</div>
                      )}
                    </div>
                    <div className="text-[11px] text-[#6b7280] mb-0.5 truncate">{sc.model.replace('TATA ', 'Tata ')} · {sc.oem}</div>
                    <div className="text-[14px] font-bold text-[#1f2937] mb-1 leading-tight truncate">{sc.variant}</div>
                    {sc.variant_tag && (
                      <div className="mb-2">
                        <span className="text-[8px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-sm bgmi-tag-blue">
                          {sc.variant_tag}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-[28px] font-extrabold text-[#1f2937]">{sc.overall}</span>
                      <span className="text-[11px] text-[#94a3b8] font-bold">/100</span>
                    </div>
                  </div>
                  <div className="text-right pl-2 mt-6">
                    <div className="text-[16px] font-extrabold text-[#1f2937] mb-1">{sc.price_lakh ? `₹${sc.price_lakh}L` : 'N/A'}</div>
                    <div className="text-[9px] text-[#6b7280] leading-tight font-medium">
                      {sc.feature_count} feats
                      {pd && <div className="mt-0.5 opacity-80">₹{pd.min}–{pd.max}L</div>}
                    </div>
                    {showFPP && sc.price_per_feature && (
                      <div className="text-[8px] font-bold text-[#2563eb] mt-1.5 bg-blue-50 px-1.5 py-0.5 rounded-[4px] inline-block border border-blue-100">FPP: {sc.price_per_feature}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2 mb-3">
                  {Object.keys(sc.category_scores)
                    .filter(dim => dim !== 'Charging' || vehicleType === 'EV')
                    .sort((a, b) => {
                      const aInDim = a in DIM_COLORS;
                      const bInDim = b in DIM_COLORS;
                      if (aInDim && !bInDim) return -1;
                      if (!aInDim && bInDim) return 1;
                      return a.localeCompare(b);
                    })
                    .map((dim) => {
                      const clr = DIM_COLORS[dim] || '#64748b';
                      const val = sc.category_scores[dim] ?? 0;
                      return (
                        <div key={dim} className="flex items-center gap-2">
                          <span className="text-[9px] font-bold text-[#6b7280] w-[110px] whitespace-nowrap truncate" title={dim}>{dim}</span>
                          <div className="flex-1 h-1 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                            <div className="h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]" style={{ width: `${val}%`, backgroundColor: clr }}></div>
                          </div>
                          <span className="text-[9px] font-semibold text-[#94a3b8] w-[25px] text-right">{val}</span>
                        </div>
                      );
                    })}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {sc.buyer_tags?.map((tag, idx) => (
                    <span key={idx} className={`text-[8px] p-[3px_8px] rounded-[16px] font-semibold ${idx === 0 ? 'bg-[#e2e8f0] text-[#1f2937] border border-[#cbd5e1]' : 'bg-white text-[#6b7280] border border-[#e2e8f0]'}`}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-t-[12px] p-[10px_14px] flex items-center justify-between flex-wrap gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.08)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.12)] transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="w-[36px] h-[36px] bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] rounded-[10px] flex items-center justify-center animate-pulse">
            <Badge className="w-5 h-5 text-blue-600" />
          </div>
          <div className="market-title-section">
            <h1 className="text-[16px] font-bold text-slate-800 m-0">Smart Model-to-Model Analyzer</h1>
            <p className="text-[11px] text-[#6b7280] m-0 mt-0.5">TATA anchored · Cross-OEM · Union-pool scoring · ML-powered</p>
          </div>
        </div>
        <button
          onClick={() => setShowMlPanel(!showMlPanel)}
          className="flex items-center gap-1.5 bg-gradient-to-br from-[#faf5ff] to-[#f3e8ff] border border-[#e9d5ff] p-[4px_10px] rounded-[20px] cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_2px_6px_rgba(147,51,234,0.15)]"
        >
          <div className="w-1.5 h-1.5 bg-[#9333ea] rounded-full animate-pulse"></div>
          <span className="text-[10px] font-semibold text-[#6b21a5]">{mlInfo?.enabled ? 'ML powered' : 'Rule-based'}</span>
        </button>
      </div>
      {showMlPanel && mlInfo && (
        <div className="bg-gradient-to-br from-[#faf5ff] to-[#f3e8ff] border-l-4 border-[#9333ea] border-r border-b rounded-b-[10px] p-[10px_14px] animate-slideDown">
          <h4 className="text-[11px] font-bold text-[#6b21a5] m-0 mb-2 tracking-[0.5px]">ML Engine details</h4>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[2px] p-[6px_8px] rounded-[8px] border border-[rgba(147,51,234,0.1)]">
              <div className="text-[8px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-0.5">Scoring</div>
              <div className="text-[10px] font-bold text-[#4c1d95]">{mlInfo.scoring || "Lasso + scarcity"}</div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[2px] p-[6px_8px] rounded-[8px] border border-[rgba(147,51,234,0.1)]">
              <div className="text-[8px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-0.5">Hard-coded weights</div>
              <div className="text-[10px] font-bold text-[#4c1d95]">0 <CheckCircle className="inline text-green-500 ml-1 w-3 h-3" /></div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[2px] p-[6px_8px] rounded-[8px] border border-[rgba(147,51,234,0.1)]">
              <div className="text-[8px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-0.5">Lasso R²</div>
              <div className="text-[10px] font-bold text-[#4c1d95]">{mlInfo.lasso_r2}</div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[2px] p-[6px_8px] rounded-[8px] border border-[rgba(147,51,234,0.1)]">
              <div className="text-[8px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-0.5">Buyer segments</div>
              <div className="text-[10px] font-bold text-[#4c1d95]">{mlInfo.buyer_segments}</div>
            </div>
          </div>
        </div>
      )}
      <div className="bg-white rounded-b-[12px] p-4 shadow-[0_2px_8px_rgba(0,0,0,0.08)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <div className="grid md:grid-cols-[1fr_auto_1fr_1fr] grid-cols-1 gap-4 items-end mb-3">
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-2 bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] w-fit">TATA — fixed anchor</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Manufacturer</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f1f5f9] cursor-not-allowed opacity-80" value="TATA" disabled>
                  <option value="TATA">TATA</option>
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Model</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={tataModel} onChange={handleTataModelChange} disabled={tataModels.length === 0 || loading}>
                  <option value="">Select model</option>
                  {tataModels.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Variant</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={tataVariant} onChange={(e) => setTataVariant(e.target.value)} disabled={!tataModel || tataVariants.length === 0 || loading}>
                  <option value="">Select variant</option>
                  {tataVariants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="md:flex hidden justify-center text-[12px] font-bold text-[#94a3b8] pb-1.5">vs</div>
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-2 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 1</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(90px,1fr))] gap-2">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">OEM</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r1Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR1Oem(e.target.value); setR1Model(""); setR1Variant(""); setR1Variants([]);
                  if (e.target.value) setR1Models(await getR1Models(e.target.value)); else setR1Models([]);
                }}>
                  <option value="">Select</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Model</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r1Model} disabled={!r1Oem || r1Models.length === 0 || loading} onChange={async (e) => {
                  setR1Model(e.target.value); setR1Variant("");
                  if (e.target.value) setR1Variants(await getR1Variants(r1Oem, e.target.value)); else setR1Variants([]);
                }}>
                  <option value="">Select</option>
                  {r1Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Variant</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r1Variant} disabled={!r1Model || r1Variants.length === 0 || loading} onChange={(e) => setR1Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r1Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-2 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 2 (optional)</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(90px,1fr))] gap-2">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">OEM</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r2Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR2Oem(e.target.value); setR2Model(""); setR2Variant(""); setR2Variants([]);
                  if (e.target.value) setR2Models(await getR2Models(e.target.value)); else setR2Models([]);
                }}>
                  <option value="">— none —</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Model</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r2Model} disabled={!r2Oem || (r2Oem && r2Models.length === 0) || loading} onChange={async (e) => {
                  setR2Model(e.target.value); setR2Variant("");
                  if (e.target.value) setR2Variants(await getR2Variants(r2Oem, e.target.value)); else setR2Variants([]);
                }}>
                  <option value="">Select</option>
                  {r2Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1">Variant</label>
                <select className="w-full p-1.5 text-[11px] border-2 border-[#e2e8f0] rounded-[8px] bg-[#f8fafc] cursor-pointer focus:border-blue-600 disabled:opacity-60" value={r2Variant} disabled={!r2Model || (r2Model && r2Variants.length === 0) || loading} onChange={(e) => setR2Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r2Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#e2e8f0] mt-1 md:flex-row flex-col">
          <label className="flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600">
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={hideCommon} onChange={(e) => setHideCommon(e.target.checked)} /> Hide common
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600">
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={showWinner} onChange={(e) => setShowWinner(e.target.checked)} /> Highlight winner
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600">
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={showFPP} onChange={(e) => setShowFPP(e.target.checked)} /> Show FPP
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600">
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={showScoreNote} onChange={(e) => setShowScoreNote(e.target.checked)} /> How scores work
          </label>
          <label className={`flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600 ${showDisadvantages ? 'opacity-50' : ''}`}>
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={showAdvantages} onChange={(e) => setShowAdvantages(e.target.checked)} disabled={showDisadvantages} /> Advantages
          </label>
          <label className={`flex items-center gap-1.5 cursor-pointer text-[12px] text-[#4b5563] hover:text-blue-600 ${showAdvantages ? 'opacity-50' : ''}`}>
            <input type="checkbox" className="w-4 h-4 rounded border-2 cursor-pointer accent-blue-600" checked={showDisadvantages} onChange={(e) => setShowDisadvantages(e.target.checked)} disabled={showAdvantages} /> Disadvantages
          </label>
          <button
            onClick={handleCompare}
            disabled={!isReady || loading}
            className="md:ml-auto md:w-fit w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[8px_20px] rounded-[8px] font-semibold text-[13px] cursor-pointer hover:shadow-md disabled:from-[#cbd5e1] disabled:to-[#94a3b8] disabled:cursor-not-allowed"
          >
            {loading ? 'Comparing...' : 'Compare →'}
          </button>
        </div>
      </div>
      {showScoreNote && (
        <div className="bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-l-4 border-blue-600 rounded-[12px] p-4 mb-4 flex gap-3 animate-slideDown mt-3">
          <Info className="w-5 h-5 text-blue-500 flex-shrink-0 animate-pulse" />
          <p className="m-0 text-[12px] text-[#475569] leading-[1.5]">
            <strong className="text-[#1f2937]">Union-pool scoring:</strong> each variant is scored against the full set of features across <em>all</em> compared models. A feature absent from a model's listing counts as Not Available.
            <br /><strong className="text-[#1f2937]">Feature weights</strong> come from Lasso regression on price data (features that predict higher price get higher weight), blended with <strong>scarcity</strong>. Near-duplicate feature names are de-duplicated by ML clustering.
          </p>
        </div>
      )}
      {error && (
        <div className="bg-red-50 border-l-4 border-red-600 rounded-[8px] p-3 mb-4 text-[#b91c1c] text-[13px] font-medium mt-3">
          {error}
        </div>
      )}
      {result ? (
        <div className={`mt-4 ${loading ? 'opacity-60 pointer-events-none' : ''}`}>
          {renderScorecard()}
          {renderTable()}
        </div>
      ) : (
        <div className="text-center p-[40px_30px] bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-2 border-dashed border-[#cbd5e1] rounded-[16px] hover:border-blue-600 group mt-6 transition-all duration-300">
          <div className="w-[60px] h-[60px] bg-[#e2e8f0] rounded-full flex items-center justify-center m-[0_auto_15px] group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
            <LayoutGrid className="w-8 h-8 text-[#64748b] group-hover:text-white" />
          </div>
          <h3 className="text-[16px] font-bold text-[#1f2937] m-0 mb-1.5">Ready to compare</h3>
          <p className="text-[12px] text-[#6b7280] m-0">Select models and variants above, then click <strong className="text-[#1f2937]">Compare →</strong></p>
        </div>
      )}
    </div>
  );
};
export default ModelComparison;