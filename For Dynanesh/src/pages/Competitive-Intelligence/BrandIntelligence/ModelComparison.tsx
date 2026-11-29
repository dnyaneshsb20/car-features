import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BASE_URL } from './BrandIntelligence';
import { Car, CheckCircle, XCircle, Info, ChevronDown, ChevronUp, Search, FileText, FileSpreadsheet, Grid3x3, LayoutGrid } from "lucide-react";
import * as XLSX from 'xlsx-js-style';
import ExcelJS from 'exceljs';
import digitalAiLogo from '../../../assets/Digital-AI.png';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// const TATA_RIVALS: Record<string, string[]> = {
//   'Punch': ['Exter', 'Kiger', 'Magnite', 'Fronx'],
//   'Nexon': ['Venue', 'Brezza', 'Sonet', '3Xo'],
//   'Harrier': ['Hector Plus', 'Creta', 'Seltos', 'Xuv700'],
//   'Safari': ['Hector Plus', 'Alcazar', 'Xuv700'],
//   'Sierra': ['Creta', 'Kushaq', 'Taigun'],
//   'Altroz': ['Baleno', 'I20'],
//   'Tiago': ['Celerio', 'Swift'],
//   'Tigor': ['Dzire', 'Aura']
// };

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

export interface SOPData {
  hasFeature: boolean;
  rawValue?: string | number | boolean | null;
  sopType?: 'S' | 'O' | 'P' | null;
  sopPrice?: number | null;
  packName?: string | null;
}

export interface FeatureTableRow {
  category: string;
  feature: string;
  values: (SOPData | boolean | string)[];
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

interface PriceRangeData {
  price_range?: {
    min: number;
    max: number;
  }
}

const FALSY_STRINGS = new Set(['no', 'not available', 'false', 'none', '-', 'x', '✖', '', '0', 'null', 'undefined']);

const LOWER_IS_BETTER_KEYWORDS = [
  '0-100', 'turning radius', 'quarter mile', '100-0', '80-0', '60-0', 'braking distance'
];

/** Extract raw display string from cell value */
const getRawValue = (v: any): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && 'rawValue' in v) {
    if (v.rawValue === null || v.rawValue === undefined) return '';
    return String(v.rawValue).trim();
  }
  return String(v).trim();
};

/** Extract boolean "truthiness" from cell value */
const isFeatureTruthy = (v: any): boolean => {
  if (v === null || v === undefined) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v > 0;
  if (typeof v === 'object') {
    if ('hasFeature' in v && typeof v.hasFeature === 'boolean' && !v.hasFeature) {
      return false;
    }
    if ('rawValue' in v) {
      return isFeatureTruthy(v.rawValue);
    }
  }
  const str = String(v).trim().toLowerCase();
  return !FALSY_STRINGS.has(str);
};

/** Backwards-compatible getFeatureTruth */
const getFeatureTruth = (v: SOPData | boolean | string): boolean => {
  return isFeatureTruthy(v);
};

/** Extract numeric value from specification string (e.g. "1497 cc" -> 1497) */
const parseSpecNumber = (valStr: string): number | null => {
  if (!valStr) return null;
  const match = valStr.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match) {
    const num = parseFloat(match[1]);
    return isNaN(num) ? null : num;
  }
  return null;
};

/** Check qualitative tiers (e.g. Transmission, Foldable Seat, Brakes, Steering) */
const getFeatureTier = (featName: string, valStr: string): number | null => {
  const f = featName.toLowerCase();
  const s = valStr.toLowerCase();

  // Transmission Type
  if (f.includes('transmission')) {
    if (['auto', 'amt', 'dct', 'dca', 'cvt', 'at'].some(x => s.includes(x))) return 2;
    if (s.includes('manual')) return 1;
  }

  // Gearbox
  if (f.includes('gearbox')) {
    const isAuto = ['amt', 'dct', 'dca', 'auto', 'cvt', 'at'].some(x => s.includes(x));
    const num = parseSpecNumber(s) || 5;
    return (isAuto ? 2 : 1) * 10 + num;
  }

  // Parking Sensors, Windows, Cup Holders, Outlets, etc.
  if (['sensor', 'window', 'charger', 'cup holder', 'headrest', 'power outlet'].some(k => f.includes(k))) {
    if (s.includes('front & rear') || s.includes('front and rear') || s.includes('all windows')) return 2;
    if (s.includes('front') || s.includes('rear') || s.includes('driver')) return 1;
  }

  // Steering Column (Tilt & Telescopic vs Tilt)
  if (f.includes('steering')) {
    if (s.includes('reach') || s.includes('telescopic')) return 2;
    if (s.includes('height') || s.includes('tilt')) return 1;
  }

  // Brakes (Disc vs Drum)
  if (f.includes('brake')) {
    if (s.includes('disc')) return 2;
    if (s.includes('drum')) return 1;
  }

  // Rear seat folding (60:40 Split vs Bench)
  if (f.includes('fold')) {
    if (s.includes('split')) return 2;
    if (s.includes('bench')) return 1;
  }

  return null;
};

/** Compare two cells for a specific feature: +1 (A wins), -1 (B wins), 0 (tie) */
const compareFeatureCells = (feat: string, cat: string, valA: any, valB: any): number => {
  const sA = getRawValue(valA);
  const sB = getRawValue(valB);

  // 1. Exact string match (case-insensitive) -> Tie
  if (sA.toLowerCase() === sB.toLowerCase()) {
    return 0;
  }

  const tA = isFeatureTruthy(valA);
  const tB = isFeatureTruthy(valB);

  // 2. One is missing/falsy, other is truthy
  if (tA && !tB) return 1;
  if (!tA && tB) return -1;
  if (!tA && !tB) return 0;

  // Both are truthy from here
  const fLower = feat.toLowerCase();

  // 3. Qualitative tiers (Transmission, Gearbox, Brakes, Steering, etc.)
  const tierA = getFeatureTier(feat, sA);
  const tierB = getFeatureTier(feat, sB);
  if (tierA !== null && tierB !== null) {
    if (tierA > tierB) return 1;
    if (tierA < tierB) return -1;
    return 0;
  }

  // 4. Numeric specifications (Displacement, Torque, Power, Boot Space, Ground Clearance, Dimensions, etc.)
  if (!['emission', 'engine type', 'fuel supply', 'battery type', 'suspension'].some(k => fLower.includes(k))) {
    const nA = parseSpecNumber(sA);
    const nB = parseSpecNumber(sB);
    if (nA !== null && nB !== null && nA !== nB) {
      const isLowerBetter = LOWER_IS_BETTER_KEYWORDS.some(k => fLower.includes(k));
      if (isLowerBetter) {
        return nA < nB ? 1 : -1;
      } else {
        return nA > nB ? 1 : -1;
      }
    }
  }

  return 0;
};

/** Evaluate row comparison across TATA (values[0]) and rivals (values.slice(1)) */
const evaluateRowComparison = (row: FeatureTableRow) => {
  const tata = row.values[0];
  const others = row.values.slice(1);
  if (others.length === 0) {
    return { isAdvantage: false, isDisadvantage: false, isCommon: true };
  }

  const cmps = others.map(r => compareFeatureCells(row.feature, row.category, tata, r));
  const isAdvantage = cmps.some(c => c > 0) && cmps.every(c => c >= 0);
  const isDisadvantage = cmps.some(c => c < 0) && cmps.every(c => c <= 0);
  const isCommon = cmps.every(c => c === 0) && others.every(r => getRawValue(r).toLowerCase() === getRawValue(tata).toLowerCase());

  return { isAdvantage, isDisadvantage, isCommon };
};

/** Match row against active checkboxes: hideCommon, showAdvantages, showDisadvantages */
const matchesRowFilters = (
  row: FeatureTableRow,
  hideCommon: boolean,
  showAdvantages: boolean,
  showDisadvantages: boolean
): boolean => {
  if (!hideCommon && !showAdvantages && !showDisadvantages) return true;

  const { isAdvantage, isDisadvantage, isCommon } = evaluateRowComparison(row);

  if (showAdvantages && showDisadvantages) {
    return isAdvantage || isDisadvantage;
  }
  if (showAdvantages) {
    return isAdvantage;
  }
  if (showDisadvantages) {
    return isDisadvantage;
  }
  if (hideCommon) {
    return !isCommon;
  }
  return true;
};

/** Format SOP price into a human-readable string like ₹50k or ₹1.5L */
const formatSOPPrice = (rupees: number): string => {
  if (rupees >= 100000) {
    const lakhs = rupees / 100000;
    return `₹${lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(1)}L`;
  }
  return `₹${(rupees / 1000).toFixed(0)}k`;
};

/** Extract a display string for Excel export from a feature value */
const getFeatureDisplayValue = (v: SOPData | boolean | string, useSOP = false): string => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
    const sop = v as SOPData;
    if (!sop.hasFeature) return useSOP ? 'Not Available' : 'NO';

    // When SOP mode is ON: check sopType FIRST (same priority as table rendering)
    if (useSOP && sop.sopType) {
      const label = sop.sopType === 'S' ? 'Standard' : sop.sopType === 'O' ? 'Optional' : 'Pack';
      const price = sop.sopPrice && sop.sopPrice > 0 ? ` + ${formatSOPPrice(sop.sopPrice)}` : '';
      return `${label}${price}`;
    }

    // When SOP mode is OFF: show rawValue if it's a meaningful non-boolean value (e.g. "7 airbags", "Driver")
    if (sop.rawValue !== null && sop.rawValue !== undefined) {
      const rawStr = String(sop.rawValue).trim();
      if (rawStr !== '' && !['yes', 'no', 'true', 'false'].includes(rawStr.toLowerCase())) {
        return rawStr;
      }
    }
    return sop.hasFeature ? 'YES' : 'NO';
  }
  if (typeof v === 'string') {
    const str = v.trim();
    if (!['yes', 'no', 'true', 'false', ''].includes(str.toLowerCase())) return str;
    if (useSOP) return ['yes', 'true'].includes(str.toLowerCase()) ? 'YES' : 'Not Available';
    return str;
  }
  if (useSOP) return v ? 'YES' : 'Not Available';
  return v ? 'YES' : 'NO';
};

interface MarketPositioningProps {
  vehicleType?: string;
}

export const ModelComparison = ({ vehicleType = "ICE" }: MarketPositioningProps) => {
  const [oems, setOems] = useState<string[]>([]);
  const [tataModels, setTataModels] = useState<string[]>([]);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [tataVariantsLoading, setTataVariantsLoading] = useState<boolean>(false);
  const [r1ModelsLoading, setR1ModelsLoading] = useState<boolean>(false);
  const [r1VariantsLoading, setR1VariantsLoading] = useState<boolean>(false);
  const [r2ModelsLoading, setR2ModelsLoading] = useState<boolean>(false);
  const [r2VariantsLoading, setR2VariantsLoading] = useState<boolean>(false);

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
  const [highlightBenchmark, setHighlightBenchmark] = useState<boolean>(false);
  const [showSOP, setShowSOP] = useState<boolean>(false);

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
    setInitialLoading(true);
    try {
      const [oemRes, tataRes] = await Promise.all([
        axios.post<string[]>(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: vehicleType }),
        axios.post<string[]>(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType }),
      ]);
      setOems(oemRes.data);
      setTataModels(tataRes.data);
    } catch (err: any) {
      setError("Failed to load initial data");
    } finally {
      setInitialLoading(false);
    }
  };

  // --- Rival 1 helpers ---
  const getR1Models = async (oem: string) => {
    if (!oem) return [];
    setR1ModelsLoading(true);
    try {
      const res = await axios.post<string[]>(`${BASE_URL}/oem-one-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
      return res.data;
    } finally {
      setR1ModelsLoading(false);
    }
  };
  const getR1Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    setR1VariantsLoading(true);
    try {
      const res = await axios.post<string[]>(`${BASE_URL}/oem-one-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
      return res.data;
    } finally {
      setR1VariantsLoading(false);
    }
  };

  // --- Rival 2 helpers ---
  const getR2Models = async (oem: string) => {
    if (!oem) return [];
    setR2ModelsLoading(true);
    try {
      const res = await axios.post<string[]>(`${BASE_URL}/oem-two-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
      return res.data;
    } finally {
      setR2ModelsLoading(false);
    }
  };
  const getR2Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    setR2VariantsLoading(true);
    try {
      const res = await axios.post<string[]>(`${BASE_URL}/oem-two-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
      return res.data;
    } finally {
      setR2VariantsLoading(false);
    }
  };

  const handleTataModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const model = e.target.value;
    setTataModel(model);
    setTataVariant("");
    setTataVariants([]);
    if (!model) return;

    setTataVariantsLoading(true);
    try {
      const res = await axios.post<string[]>(`${BASE_URL}/tata-variant`, { module: 'market', action: 'variants', model, vehicle_type: vehicleType });
      setTataVariants(res.data);
    } finally {
      setTataVariantsLoading(false);
    }
  };

  const handleCompare = async () => {
    if (!tataModel || !tataVariant || !r1Model || !r1Variant) return;
    setLoading(true);
    setError("");
    try {
      const body: any = {
        tata_model: tataModel,
        tata_variant: tataVariant,
        rival1_oem: r1Oem,
        rival1_model: r1Model,
        rival1_variant: r1Variant,
        hide_common: false
      };
      if (r2Oem && r2Model && r2Variant) {
        body.rival2_oem = r2Oem;
        body.rival2_model = r2Model;
        body.rival2_variant = r2Variant;
      }

      const res = await axios.post<CompareResult & { price_data?: PriceRangeData[] }>(`${BASE_URL}/smart-model-to-model-analyzer`, { ...body, vehicle_type: vehicleType });
      setResult(res.data);
      setPriceData(res.data.price_data || []);

      // Initialize filter states
      const allFeats = res.data.feature_table.map(f => f.feature);
      const allCats = Array.from(new Set(res.data.feature_table.map(f => f.category)));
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

  const fallbackExportToExcel = () => {
    if (!result) return;

    const workbook = XLSX.utils.book_new();
    const rows: any[] = [];
    const merges: any[] = [];

    // 1. Main Header
    rows.push([`Market Positioning Analysis: ${tataModel} vs Rivals`]);
    rows.push([]); // Blank line

    // Styling constants
    const headerStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "1E40AF" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const cellStyle = {
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    const sectionHeaderStyle = {
      font: { bold: true, size: 12 },
      alignment: { horizontal: "left" }
    };

    const categoryStyle = {
      font: { bold: true },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };

    // --- SECTION A: SCORECARD SUMMARY ---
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

    rows.push([]); // Gap
    rows.push([]);

    // --- SECTION B: DETAILED COMPARISON TABLE ---
    rows.push([{ v: "DETAILED FEATURE COMPARISON", s: sectionHeaderStyle }]);

    const tableHeader = ["Category", "Feature"];
    result.scorecard.forEach(sc => tableHeader.push(`${sc.oem} ${sc.model} ${sc.variant}`));
    rows.push(tableHeader.map(h => ({ v: h, s: headerStyle })));

    // Apply Filters (Same logic as renderTable)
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
      filtered_table = filtered_table.filter(row =>
        matchesRowFilters(row, hideCommon, showAdvantages, showDisadvantages)
      );
    }

    // Prepare feature table data with category grouping
    const catGroups: Record<string, any[]> = {};
    filtered_table.forEach(row => {
      if (!catGroups[row.category]) catGroups[row.category] = [];
      catGroups[row.category].push(row);
    });

    // Add category-grouped rows
    Object.entries(catGroups)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([cat, rowsData]) => {
        const startRow = rows.length;
        rowsData.forEach((rowData) => {
          const rowArr: any[] = [
            { v: cat, s: categoryStyle },
            { v: rowData.feature, s: cellStyle }
          ];
          rowData.values.forEach((v: SOPData | boolean | string) => {
            rowArr.push({ v: getFeatureDisplayValue(v, showSOP), s: cellStyle });
          });
          rows.push(rowArr);
        });

        if (rowsData.length > 1) {
          merges.push({
            s: { r: startRow, c: 0 },
            e: { r: startRow + rowsData.length - 1, c: 0 }
          });
        }
      });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!merges"] = merges;

    // Auto-width for columns
    worksheet["!cols"] = [{ wch: 25 }, { wch: 35 }, ...result.scorecard.map(() => ({ wch: 20 }))];

    // Style A1 separately
    if (worksheet["A1"]) {
      worksheet["A1"].s = { font: { bold: true, size: 16 }, alignment: { horizontal: "left" } };
    }

    XLSX.utils.book_append_sheet(workbook, worksheet, "Analysis");
    XLSX.writeFile(workbook, `Market_Analysis_${tataModel}.xlsx`);
  };

  const exportToExcel = async () => {
    if (!result || !result.scorecard || result.scorecard.length === 0) return;

    try {
      const getCleanHex = (hex: string): string => hex.replace('#', '').toUpperCase();

      const getLightTintHex = (hex: string, tintFactor = 0.9): string => {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        
        const tr = Math.round(r * (1 - tintFactor) + 255 * tintFactor);
        const tg = Math.round(g * (1 - tintFactor) + 255 * tintFactor);
        const tb = Math.round(b * (1 - tintFactor) + 255 * tintFactor);
        
        return [tr, tg, tb].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
      };

      const toArgb = (hex: string): string => 'FF' + getCleanHex(hex);
      const toTintArgb = (hex: string, factor = 0.92): string => 'FF' + getLightTintHex(hex, factor);

      const numToColLetter = (num: number): string => {
        let temp = num;
        let letter = '';
        while (temp > 0) {
          let mod = (temp - 1) % 26;
          letter = String.fromCharCode(65 + mod) + letter;
          temp = Math.floor((temp - mod) / 26);
        }
        return letter;
      };

      const totalCols = Math.max(2 + result.scorecard.length, 6);
      const endColLetter = numToColLetter(totalCols);

      const wb = new ExcelJS.Workbook();
      wb.creator = "Tata Motors Digital & AI Labs";
      wb.created = new Date();

      const ws = wb.addWorksheet("Model Comparison", {
        views: [{ showGridLines: true }]
      });

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };

      // ── Adaptive Column Widths (Accommodating long vehicle & variant names) ─
      ws.getColumn(1).width = 24; // Category / Model
      ws.getColumn(2).width = 38; // Feature / Variant

      for (let c = 3; c <= totalCols; c++) {
        const sc = result.scorecard[c - 3];
        if (sc) {
          const oemModel = `${sc.oem} ${sc.model}`;
          const variant = sc.variant || '';
          const maxLen = Math.max(oemModel.length, variant.length);
          // Optimal width between 28 and 36 based on car & variant length
          const colW = Math.min(36, Math.max(28, Math.ceil(maxLen * 0.72)));
          ws.getColumn(c).width = colW;
        } else {
          ws.getColumn(c).width = 28;
        }
      }

      const styleRange = (
        startCol: number,
        startRow: number,
        endCol: number,
        endRow: number,
        fillColor?: string,
        border?: Partial<ExcelJS.Borders>
      ) => {
        for (let r = startRow; r <= endRow; r++) {
          const row = ws.getRow(r);
          for (let c = startCol; c <= endCol; c++) {
            const cell = row.getCell(c);
            if (fillColor) {
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillColor } };
            }
            if (border) {
              cell.border = border;
            }
          }
        }
      };

      // ── Row 1 & 2: Executive Banner & Logo ──────────────────────────────────
      ws.getRow(1).height = 28;
      ws.getRow(2).height = 26;

      // Merge A1:A2 for Logo Area (Single Column A)
      ws.mergeCells('A1:A2');
      styleRange(1, 1, 1, 2, 'FFFFFFFF', thinBorder);
      const logoBox = ws.getCell('A1');
      logoBox.alignment = { vertical: 'middle', horizontal: 'center' };

      // Embed Digital-AI.png logo
      try {
        const logoRes = await fetch(digitalAiLogo);
        const logoBlob = await logoRes.blob();
        const logoBase64 = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = reader.result as string;
            resolve(res?.includes(',') ? res.split(',')[1] : res);
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(logoBlob);
        });

        if (logoBase64) {
          const imageId = wb.addImage({
            base64: logoBase64,
            extension: 'png',
          });
          // Natural aspect ratio is 1.925 (693x360).
          // Width: 92px, Height: 48px fits nicely inside Column A (width 24).
          ws.addImage(imageId, {
            tl: {
              nativeCol: 0,
              nativeColOff: 350000,
              nativeRow: 0,
              nativeRowOff: 45000,
            } as any,
            ext: { width: 92, height: 48 },
            editAs: 'oneCell'
          });
        } else {
          logoBox.value = "TATA MOTORS";
          logoBox.font = { name: "Calibri", size: 12, bold: true, color: { argb: "FF0F294A" } };
        }
      } catch (e) {
        logoBox.value = "TATA MOTORS";
        logoBox.font = { name: "Calibri", size: 12, bold: true, color: { argb: "FF0F294A" } };
      }

      // Title Banner (B1 to endColLetter 1) - Starting immediately from Column B
      ws.mergeCells(`B1:${endColLetter}1`);
      styleRange(2, 1, totalCols, 1, 'FF0F294A', thinBorder);
      const titleCell = ws.getCell('B1');
      titleCell.value = "  TATA MOTORS — DIGITAL.AI LABS";
      titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // Subtitle Banner (B2 to endColLetter 2) - Starting immediately from Column B
      ws.mergeCells(`B2:${endColLetter}2`);
      styleRange(2, 2, totalCols, 2, 'FF1E3A8A', thinBorder);
      const subtitleCell = ws.getCell('B2');
      subtitleCell.value = "  SPIRO AI SEE RISK SEIZE OPPORTUNITY | BRAND INTELLIGENCE";
      subtitleCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF93C5FD" } };
      subtitleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 3: Spacer ──────────────────────────────────────────────────────
      ws.getRow(3).height = 10;

      // ── Rows 4-6: Context & Exploration Metadata Box ───────────────────────
      const rivalsStr = result.scorecard.slice(1).map(s => `${s.oem} ${s.model}${s.variant ? ` (${s.variant})` : ''}`).join(', ');
      const targetText = `  ${tataModel}${tataVariant ? ` (${tataVariant})` : ''}${rivalsStr ? ` vs ${rivalsStr}` : ''}`;
      const approxTargetLines = Math.ceil(targetText.length / (totalCols * 18)) || 1;

      ws.getRow(4).height = approxTargetLines > 1 ? Math.max(24, approxTargetLines * 18) : 22;
      styleRange(1, 4, totalCols, 4, 'FFEFF6FF', thinBorder);
      const cellA4 = ws.getCell('A4');
      cellA4.value = "Benchmark Target:";
      cellA4.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E40AF" } };
      cellA4.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B4:${endColLetter}4`);
      const cellB4 = ws.getCell('B4');
      cellB4.value = targetText;
      cellB4.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF0F172A" } };
      cellB4.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

      ws.getRow(5).height = 22;
      styleRange(1, 5, totalCols, 5, 'FFF8FAFC', thinBorder);
      const cellA5 = ws.getCell('A5');
      cellA5.value = "Scope & Mode:";
      cellA5.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA5.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B5:${endColLetter}5`);
      const cellB5 = ws.getCell('B5');
      cellB5.value = `  Scope: Head-to-Head Feature Parity & Scorecard    |    Mode: ${vehicleType}    |    Vehicles Analyzed: ${result.scorecard.length}`;
      cellB5.font = { name: "Calibri", size: 10, color: { argb: "FF334155" } };
      cellB5.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(6).height = 22;
      styleRange(1, 6, totalCols, 6, 'FFEFF6FF', thinBorder);
      const cellA6 = ws.getCell('A6');
      cellA6.value = "Report Context:";
      cellA6.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA6.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B6:${endColLetter}6`);
      const cellB6 = ws.getCell('B6');
      const nowStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      cellB6.value = `  Competitive intelligence & feature-by-feature benchmark analysis • Generated on ${nowStr}`;
      cellB6.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: "FF475569" } };
      cellB6.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 7: Spacer ──────────────────────────────────────────────────────
      ws.getRow(7).height = 12;

      // ── SECTION A: SCORECARD SUMMARY (Row 8) ───────────────────────────────
      let curR = 8;
      ws.getRow(curR).height = 24;
      ws.mergeCells(curR, 1, curR, totalCols);
      styleRange(1, curR, totalCols, curR, 'FF1E3A8A', thinBorder);
      const scTitleCell = ws.getCell(curR, 1);
      scTitleCell.value = "  1. PERFORMANCE & VALUE SCORECARD SUMMARY";
      scTitleCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      scTitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      curR++;

      // Scorecard Headers
      ws.getRow(curR).height = 22;
      const scHeaders = ["Model", "Variant", "Overall Score", "Price (₹ Lakh)"];
      scHeaders.forEach((h, idx) => {
        const cell = ws.getCell(curR, idx + 1);
        cell.value = h;
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FF1E293B" } };
        cell.alignment = { vertical: 'middle', horizontal: idx === 0 || idx === 1 ? 'left' : 'center' };
        cell.border = thinBorder;
      });
      curR++;

      // Scorecard Rows
      result.scorecard.forEach((sc, idx) => {
        const isTata = sc.oem.toLowerCase().includes('tata');
        const rowBg = isTata ? "FFEFF6FF" : (idx % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC");
        const r = ws.getRow(curR);
        const isLongVariant = (sc.variant || '').length > 38;
        r.height = isLongVariant ? 28 : 22;

        // Model
        const c1 = r.getCell(1);
        c1.value = isTata ? `★ ${sc.model.toUpperCase()}` : sc.model;
        c1.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
        c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
        c1.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        c1.border = thinBorder;

        // Variant
        const c2 = r.getCell(2);
        c2.value = sc.variant;
        c2.font = { name: "Calibri", size: 9.5, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF334155" } };
        c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
        c2.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        c2.border = thinBorder;

        // Score
        const c3 = r.getCell(3);
        c3.value = sc.overall;
        c3.font = { name: "Calibri", size: 10, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF1E293B" } };
        c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFDBEAFE" : rowBg } };
        c3.alignment = { vertical: 'middle', horizontal: 'center' };
        c3.border = thinBorder;

        // Price
        const c4 = r.getCell(4);
        c4.value = sc.price_lakh ? `₹ ${sc.price_lakh} L` : "N/A";
        c4.font = { name: "Calibri", size: 10, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
        c4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
        c4.alignment = { vertical: 'middle', horizontal: 'right' };
        c4.border = thinBorder;

        curR++;
      });

      // Spacer between Section A and Section B
      ws.getRow(curR).height = 16;
      curR++;

      // ── SECTION B: DETAILED COMPARISON TABLE ────────────────────────────────
      ws.getRow(curR).height = 24;
      ws.mergeCells(curR, 1, curR, totalCols);
      styleRange(1, curR, totalCols, curR, 'FF0F294A', thinBorder);
      const featTitleCell = ws.getCell(curR, 1);
      featTitleCell.value = "  2. DETAILED FEATURE-BY-FEATURE COMPARISON";
      featTitleCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      featTitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      curR++;

      // Table Header Row Height & RichText Formatting (Auto-fits long vehicle & variant names)
      let maxHeaderLines = 2;
      result.scorecard.forEach((sc, idx) => {
        const colW = ws.getColumn(idx + 3).width || 28;
        const oemModel = `${sc.oem} ${sc.model}`;
        const variant = `(${sc.variant || ''})`;
        const l1 = Math.ceil(oemModel.length / (colW - 4)) || 1;
        const l2 = Math.ceil(variant.length / (colW - 4)) || 1;
        const total = l1 + l2;
        if (total > maxHeaderLines) maxHeaderLines = total;
      });

      const headerRowHeight = Math.max(44, maxHeaderLines * 16 + 10);
      ws.getRow(curR).height = headerRowHeight;

      const tableHeaders = ["Category", "Feature", ...result.scorecard.map(sc => `${sc.oem} ${sc.model}\n(${sc.variant})`)];
      tableHeaders.forEach((h, idx) => {
        const cell = ws.getCell(curR, idx + 1);
        const isTataCol = idx >= 2 && result.scorecard[idx - 2]?.oem?.toLowerCase().includes('tata');
        const sc = idx >= 2 ? result.scorecard[idx - 2] : null;

        if (sc) {
          cell.value = {
            richText: [
              {
                text: `${isTataCol ? '★ ' : ''}${sc.oem} ${sc.model}\n`,
                font: { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } }
              },
              {
                text: sc.variant ? `(${sc.variant})` : '',
                font: { name: "Calibri", size: 8.5, color: { argb: isTataCol ? "FFDBEAFE" : "FFE2E8F0" } }
              }
            ]
          };
        } else {
          cell.value = h;
          cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
        }

        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTataCol ? "FF1E40AF" : "FF1E293B" } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = thinBorder;
      });
      curR++;

      // Apply Filters (Preserving 100% of the existing filter logic)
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
        filtered_table = filtered_table.filter(row =>
          matchesRowFilters(row, hideCommon, showAdvantages, showDisadvantages)
        );
      }

      // Prepare feature table data with category grouping
      const catGroups: Record<string, any[]> = {};
      filtered_table.forEach(row => {
        if (!catGroups[row.category]) catGroups[row.category] = [];
        catGroups[row.category].push(row);
      });

      // Render category-grouped rows
      Object.entries(catGroups)
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([cat, rowsData]) => {
          const startRow = curR;
          const catColor = DIM_COLORS[cat] || '#1F2937';

          rowsData.forEach((rowData) => {
            const rowNum = curR;
            ws.getRow(rowNum).height = rowData.feature.length > 38 ? 26 : 22;

            // Col 1: Category
            const c1 = ws.getCell(rowNum, 1);
            c1.value = cat;
            c1.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: toArgb(catColor) } };
            c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toTintArgb(catColor, 0.90) } };
            c1.alignment = { vertical: 'middle', horizontal: 'center' };
            c1.border = thinBorder;

            // Col 2: Feature
            const c2 = ws.getCell(rowNum, 2);
            c2.value = rowData.feature;
            c2.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF1E293B" } };
            c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FFFFFFFF" } };
            c2.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
            c2.border = thinBorder;

            // Col 3..N: Values
            rowData.values.forEach((v: SOPData | boolean | string, vIdx: number) => {
              const displayVal = getFeatureDisplayValue(v, showSOP);
              const cell = ws.getCell(rowNum, vIdx + 3);
              cell.value = displayVal;

              let fontColor = "FF374151";
              let isBold = false;
              let fontSize = 9.5;

              if (displayVal === "YES" || displayVal === "✔") {
                fontColor = "FF16A34A";
                isBold = true;
                fontSize = 10;
              } else if (displayVal === "NO" || displayVal === "Not Available" || displayVal === "✘") {
                fontColor = "FFDC2626";
                isBold = true;
                fontSize = 9.5;
              }

              cell.font = { name: "Calibri", size: fontSize, bold: isBold, color: { argb: fontColor } };
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FFFFFFFF" } };
              cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
              cell.border = thinBorder;
            });

            curR++;
          });

          // Merge category vertically if it has multiple rows
          if (rowsData.length > 1) {
            ws.mergeCells(startRow, 1, curR - 1, 1);
          }
        });

      // Spacer before footer
      ws.getRow(curR).height = 16;
      curR++;

      // ── Footer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 20;
      ws.mergeCells(curR, 1, curR, totalCols);
      styleRange(1, curR, totalCols, curR, 'FFF1F5F9', thinBorder);
      const footerCell = ws.getCell(curR, 1);
      footerCell.value = "CONFIDENTIAL — TATA MOTORS DIGITAL & AI LABS • COMPETITIVE BENCHMARKING REPORT • FOR INTERNAL LEADERSHIP REVIEW ONLY";
      footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF64748B" } };
      footerCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Download file
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Tata_Motors_Model_Comparison_${tataModel || 'Export'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ExcelJS export failed, falling back to XLSX:", err);
      fallbackExportToExcel();
    }
  };

  const generateBattleCardPDF = () => {
    if (!result || result.scorecard.length < 2) {
      alert("Please compare TATA with at least one rival to generate a Battle-Card.");
      return;
    }

    const doc = new jsPDF('p', 'pt', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();

    const tata = result.scorecard[0];
    const rival = result.scorecard[1];

    // Professional Color Palette
    const colors: Record<string, [number, number, number]> = {
      primary: [0, 102, 204],
      secondary: [51, 51, 51],
      accent: [255, 140, 0],
      success: [0, 153, 102],
      danger: [220, 53, 69],
      lightBg: [248, 249, 250],
      white: [255, 255, 255],
      textDark: [33, 37, 41],
      textLight: [108, 117, 126]
    };

    // Header Decoration
    const addHeaderDecoration = () => {
      doc.setFillColor(...colors.primary);
      doc.rect(0, 0, pageWidth, 6, 'F');
      doc.setFillColor(...colors.primary);
      doc.rect(0, 6, pageWidth, 95, 'F');
      doc.setDrawColor(...colors.accent);
      doc.setLineWidth(3);
      doc.line(0, 101, 180, 101);
    };

    // Header Section - NO TRUNCATION
    addHeaderDecoration();

    doc.setTextColor(...colors.white);
    doc.setFontSize(28);
    doc.setFont("helvetica", "bold");
    doc.text("BATTLE CARD", 40, 50);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text("DEALERSHIP COMPETITIVE ANALYSIS", 40, 70);

    // Show full vehicle names - NO DOTS
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");

    // const tataFullName = `${tata.model} ${tata.variant}`;
    // const rivalFullName = `${rival.oem} ${rival.model} ${rival.variant}`;

    // doc.text(tataFullName, 40, 95);

    // doc.setTextColor(...colors.accent);
    // doc.setFontSize(13);
    // doc.text("VS", 280, 95);

    // doc.setTextColor(...colors.white);
    // doc.setFontSize(13);

    // Handle long rival name - use smaller font if needed
    // if (rivalFullName.length > 35) {
    //   doc.setFontSize(11);
    // }
    // doc.text(rivalFullName, 320, 95);

    // Scorecard Section
    let currentY = 125;

    // Section Header
    doc.setFillColor(...colors.lightBg);
    doc.rect(40, currentY, pageWidth - 80, 35, 'F');
    doc.setDrawColor(...colors.primary);
    doc.setLineWidth(2);
    doc.line(40, currentY + 35, pageWidth - 40, currentY + 35);

    doc.setTextColor(...colors.primary);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("PERFORMANCE SCORECARD", 50, currentY + 22);

    currentY += 45;

    // Helper to format price - FIXED: No extra 1 before price
    const formatPrice = (price: any) => {
      if (price === null || price === undefined) return 'N/A';
      // Format as "₹12.64 Lakhs" or "₹1,26,400" - clean without leading 1 issue
      const priceNum = parseFloat(price);
      if (priceNum > 100) {
        // If price is in lakhs already (like 126.40)
        return `Rs. ${priceNum.toFixed(2)} Lakhs`;
      } else if (priceNum > 10 && priceNum < 100) {
        // If price is in lakhs
        return `Rs. ${priceNum.toFixed(2)} Lakhs`;
      } else {
        // If price is in actual rupees
        return `Rs. ${priceNum.toLocaleString('en-IN')}`;
      }
    };

    // Helper to determine winner text
    const getWinnerText = (tataVal: any, rivalVal: any, isPrice = false) => {
      if (isPrice) {
        if (tataVal < rivalVal) return 'TATA';
        if (tataVal > rivalVal) return 'Rival';
        return 'Tie';
      }
      if (tataVal > rivalVal) return 'TATA';
      if (tataVal < rivalVal) return 'Rival';
      return 'Tie';
    };

    // Scorecard Table - FULL TEXT, NO TRUNCATION
    autoTable(doc, {
      startY: currentY,
      head: [['METRIC', `TATA ${tata.model}`, `${rival.oem} ${rival.model}`, 'WINNER']],
      body: [
        [
          'Variant',
          tata.variant,
          rival.variant,
          tata.variant === rival.variant ? 'Tie' : '—'
        ],
        [
          'Price',
          formatPrice(tata.price_lakh),
          formatPrice(rival.price_lakh),
          (tata.price_lakh !== null && rival.price_lakh !== null) ? getWinnerText(tata.price_lakh, rival.price_lakh, true) : '—'
        ],
        [
          'ML Score',
          `${tata.overall}/100`,
          `${rival.overall}/100`,
          getWinnerText(tata.overall, rival.overall, false)
        ],
        [
          'Total Features',
          tata.feature_count.toString(),
          rival.feature_count.toString(),
          getWinnerText(tata.feature_count, rival.feature_count, false)
        ],
      ],
      theme: 'striped',
      headStyles: {
        fillColor: colors.primary,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 10,
        cellPadding: 10
      },
      bodyStyles: { fontSize: 10, textColor: colors.textDark, cellPadding: 8 },
      columnStyles: {
        0: { cellWidth: 90, fontStyle: 'bold', fillColor: colors.lightBg },
        1: { cellWidth: 150, halign: 'center' },  // Increased width for full text
        2: { cellWidth: 150, halign: 'center' },  // Increased width for full text
        3: { cellWidth: 60, halign: 'center', fontStyle: 'bold' }
      },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      margin: { left: 40, right: 40 }
    });

    currentY = (doc as any).lastAutoTable.finalY + 25;

    // Extract Advantages
    const tataAdvantages: string[][] = [];
    const rivalAdvantages: string[][] = [];

    result.feature_table.forEach(row => {
      const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[1]);
      if (cmp > 0) tataAdvantages.push([row.category, row.feature]);
      if (cmp < 0) rivalAdvantages.push([row.category, row.feature]);
    });

    // Function to wrap text and calculate row height
    // @ts-ignore
    const getWrappedText = (text: any, maxWidth: any) => {
      return doc.splitTextToSize(text, maxWidth);
    };

    // TATA Advantages Section - FULL CATEGORY NAMES, NO DOTS
    if (tataAdvantages.length > 0) {
      // Check if we need a new page
      if (currentY > 600) {
        doc.addPage();
        currentY = 40;
      }

      doc.setFillColor(...colors.success);
      doc.roundedRect(40, currentY, pageWidth - 80, 40, 5, 5, 'F');
      doc.setTextColor(...colors.white);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(`COMPETITIVE EDGE (${tataAdvantages.length} Exclusive Features)`, 55, currentY + 25);

      currentY += 50;

      // Prepare body with full text (no truncation)
      const tableBody = tataAdvantages.map(adv => [
        adv[0],  // Full category name
        adv[1]   // Full feature name
      ]);

      autoTable(doc, {
        startY: currentY,
        head: [['CATEGORY', 'EXCLUSIVE FEATURE']],
        body: tableBody,
        theme: 'plain',
        headStyles: {
          fillColor: colors.success,
          textColor: [255, 255, 255],
          fontSize: 10,
          fontStyle: 'bold',
          cellPadding: 8
        },
        bodyStyles: { fontSize: 9, cellPadding: 6 },
        columnStyles: {
          0: { cellWidth: 130, fontStyle: 'bold', textColor: colors.success },  // Wider for full category names
          1: { cellWidth: 'auto' }
        },
        margin: { left: 40, right: 40 },
        alternateRowStyles: { fillColor: [240, 255, 240] }
      });

      currentY = (doc as any).lastAutoTable.finalY + 25;
    }

    // Rival Advantages Section (Objection Handling)
    if (rivalAdvantages.length > 0) {
      // Page Break Check with better spacing
      if (currentY > 550) {
        doc.addPage();
        currentY = 40;
      }

      doc.setFillColor(...colors.danger);
      doc.roundedRect(40, currentY, pageWidth - 80, 40, 5, 5, 'F');
      doc.setTextColor(...colors.white);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(`OBJECTION HANDLER (${rivalAdvantages.length} Features to Counter)`, 55, currentY + 25);

      currentY += 50;

      // Sales Tip Box
      doc.setFillColor(...colors.lightBg);
      doc.roundedRect(40, currentY, pageWidth - 80, 30, 3, 3, 'F');
      doc.setTextColor(...colors.textLight);
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Sales Tip: Acknowledge these gaps and redirect to TATA's strengths", 55, currentY + 20);

      currentY += 45;

      // Prepare body with FULL CATEGORY NAMES (no truncation)
      const tableBody = rivalAdvantages.map(adv => [
        adv[0],  // Full category name
        adv[1],  // Full feature name
        "Redirect to TATA"
      ]);

      autoTable(doc, {
        startY: currentY,
        head: [['CATEGORY', `${rival.oem} EXCLUSIVE FEATURE`, 'COUNTER STRATEGY']],
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: colors.danger,
          textColor: [255, 255, 255],
          fontSize: 9,
          fontStyle: 'bold',
          cellPadding: 8
        },
        bodyStyles: { fontSize: 8, cellPadding: 6 },
        columnStyles: {
          0: { cellWidth: 100 },  // Wider for full category names
          1: { cellWidth: 200 },
          2: { cellWidth: 100, fontStyle: 'italic', textColor: colors.primary }
        },
        margin: { left: 40, right: 40 },
        // @ts-ignore - rowHeight is not in UserOptions but keeping for functionality
        rowHeight: 'auto',  // Auto height for wrapped text
        alternateRowStyles: { fillColor: [255, 245, 245] }
      });

      currentY = (doc as any).lastAutoTable.finalY + 20;
    }

    // Footer with Page Numbers
    const addFooter = () => {
      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);

        // Footer line
        doc.setDrawColor(...colors.primary);
        doc.setLineWidth(1);
        doc.line(40, doc.internal.pageSize.getHeight() - 40, pageWidth - 40, doc.internal.pageSize.getHeight() - 40);

        // Footer text
        doc.setFontSize(8);
        doc.setTextColor(...colors.textLight);
        doc.text("Confidential - For Internal Use Only", 40, doc.internal.pageSize.getHeight() - 25);

        // Page numbers
        doc.text(`Page ${i} of ${pageCount}`, pageWidth - 60, doc.internal.pageSize.getHeight() - 25);
      }
    };

    addFooter();

    // Save PDF with clean date stamp
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    doc.save(`BattleCard_${tata.model}_vs_${rival.model}_${dateStr}.pdf`);
  };

  const renderTable = () => {
    if (!result) return null;
    let { scorecard, feature_table: raw_table } = result;

    // Sort feature table alphabetically by category and feature name
    let feature_table = [...raw_table].sort((a, b) => {
      const catCompare = a.category.localeCompare(b.category);
      if (catCompare !== 0) return catCompare;
      return a.feature.localeCompare(b.feature);
    });

    // Apply Advanced Feature Filter
    if (visibleFeatures && visibleCategories) {
      const allowedFeats = new Set(visibleFeatures);
      const allowedCats = new Set(visibleCategories);
      feature_table = feature_table.filter(row =>
        allowedFeats.has(row.feature) && allowedCats.has(row.category)
      );
    }

    if (hideCommon || showAdvantages || showDisadvantages) {
      feature_table = feature_table.filter(row =>
        matchesRowFilters(row, hideCommon, showAdvantages, showDisadvantages)
      );
    }

    const categories = Array.from(new Set(result.feature_table.map(r => r.category))).sort();
    const categorizedFeatures: Record<string, string[]> = {};
    result.feature_table.forEach(r => {
      if (!categorizedFeatures[r.category]) categorizedFeatures[r.category] = [];
      categorizedFeatures[r.category].push(r.feature);
    });
    const totalFeaturesForSelected = selectedCategories
      .flatMap(cat => categorizedFeatures[cat] || []).length;

    return (
      <div className="bg-white rounded-[8px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] animate-fadeInUp min-h-[400px]">
        <div className="p-4 border-b border-[#f1f5f9] flex justify-between items-center bg-gradient-to-r from-white to-[#f8fafc] flex-wrap gap-4">
          <h3 className="text-[10px] font-bold text-[#1f2937] flex items-center gap-2 m-0">
            <Grid3x3 className="text-blue-600" />
            Comparison Table
          </h3>

          <div className="flex items-center gap-2">
            {/* Dropdown 1: Category Selection */}
            <div className="relative">
              <button
                className={`flex items-center gap-2 p-[4px_10px] border rounded-lg text-[10px] font-medium cursor-pointer transition-all ${openDropdown === 'category'
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                onClick={() => {
                  toggleDropdown('category');
                  setCatSearch("");
                }}
              >
                {/* <LayoutGrid className="text-[10px]" /> */}
                <span>Category: {selectedCategories.length === categories.length ? "All" : selectedCategories.length}</span>
                {openDropdown === 'category' ? <ChevronUp /> : <ChevronDown />}
              </button>

              {openDropdown === 'category' && (
                <div className="absolute right-0 top-full mt-1 w-[300px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 flex flex-col max-h-[300px] overflow-hidden" onClick={(e) => e.stopPropagation()}>
                  <div className="shrink-0 p-2 bg-gray-50 border-b border-gray-200">
                    <div className="relative mb-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                      <input
                        type="text"
                        placeholder="Search categories..."
                        className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded text-[10px] outline-none focus:border-blue-500"
                        value={catSearch}
                        onChange={(e) => setCatSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          setSelectedCategories(categories);
                          const allFeats = result.feature_table.map(f => f.feature);
                          setTempFeatures(allFeats);
                        }}
                      >
                        Select all
                      </button>
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          setSelectedCategories([]);
                          setTempFeatures([]);
                        }}
                      >
                        Deselect all
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto min-h-0 p-2">
                    <div className="flex flex-col">
                      {categories
                        .filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase()))
                        .map(cat => (
                          <label key={cat} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer group">
                            <input
                              type="checkbox"
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              checked={selectedCategories.includes(cat)}
                              onChange={(e) => {
                                const isChecked = e.target.checked;
                                const catFeatures = categorizedFeatures[cat] || [];
                                setSelectedCategories(prev => isChecked ? [...prev, cat] : prev.filter(c => c !== cat));
                                if (!isChecked) {
                                  const featuresToRemove = new Set(catFeatures);
                                  setTempFeatures(prev => prev.filter(f => !featuresToRemove.has(f)));
                                }
                              }}
                            />
                            <span
                              className="text-[10px] font-bold transition-colors"
                              style={{ color: DIM_COLORS[cat] || '#374151' }}
                            >
                              {cat}
                            </span>
                          </label>
                        ))}
                    </div>
                  </div>
                  <div className="shrink-0 p-2 bg-gray-50 border-t border-gray-200">
                    <button
                      className="w-full py-2 bg-blue-600 text-white rounded text-[10px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        const allFeaturesInCats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                        setVisibleFeatures(allFeaturesInCats);
                        setTempFeatures(allFeaturesInCats);
                        setVisibleCategories([...selectedCategories]);
                        toggleDropdown('category');
                      }}
                      disabled={selectedCategories.length === 0}
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Dropdown 2: Features & Specifications Selection */}
            <div className="relative">
              <button
                className={`flex items-center gap-2 p-[4px_10px] border rounded-lg text-[10px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${openDropdown === 'features'
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                onClick={() => {
                  toggleDropdown('features');
                  setFilterSearch("");
                }}
                disabled={selectedCategories.length === 0}
              >
                {/* <Grid3x3 className="text-[10px]" /> */}
                <span>Features / Specs : {visibleFeatures.length === totalFeaturesForSelected ? "All" : visibleFeatures.length}</span>
                {openDropdown === 'features' ? <ChevronUp /> : <ChevronDown />}
              </button>

              {openDropdown === 'features' && (
                <div className="absolute right-0 top-full mt-1 w-[320px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 flex flex-col max-h-[300px] overflow-hidden" onClick={(e) => e.stopPropagation()}>
                  <div className="shrink-0 p-2 bg-gray-50 border-b border-gray-200">
                    <div className="relative mb-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                      <input
                        type="text"
                        placeholder="Search features..."
                        className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded text-[10px] outline-none focus:border-blue-500"
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                          setTempFeatures(prev => [...new Set([...prev, ...feats])]);
                        }}
                      >
                        Select all
                      </button>
                      <button
                        className="flex-1 text-[10px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          const featsToClear = new Set(selectedCategories.flatMap(cat => categorizedFeatures[cat] || []));
                          setTempFeatures(prev => prev.filter(f => !featsToClear.has(f)));
                        }}
                      >
                        Deselect all
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto min-h-0 p-2">
                    <div className="flex flex-col gap-1">
                      {selectedCategories
                        .flatMap(cat => (categorizedFeatures[cat] || []).map(f => ({ feature: f, category: cat })))
                        .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                        .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()))
                        .map((item, idx, arr) => {
                          const showHeader = idx === 0 || item.category !== arr[idx - 1].category;
                          return (
                            <React.Fragment key={idx}>
                              {showHeader && (
                                <div
                                  className="text-[10px] font-bold uppercase tracking-wider mt-2 mb-1 px-2 border-l-2 py-0.5"
                                  style={{
                                    color: DIM_COLORS[item.category] || '#2563eb',
                                    borderColor: DIM_COLORS[item.category] || '#2563eb',
                                    backgroundColor: getCatColor(item.category, 0.05)
                                  }}
                                >
                                  {item.category}
                                </div>
                              )}
                              <label className="flex items-center gap-2 p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  checked={tempFeatures.includes(item.feature)}
                                  onChange={(e) => {
                                    const isChecked = e.target.checked;
                                    setTempFeatures(prev => {
                                      const updated = isChecked ? [...prev, item.feature] : prev.filter(f => f !== item.feature);
                                      return updated;
                                    });
                                  }}
                                />
                                <span className="text-[10px] text-gray-700">{item.feature}</span>
                              </label>
                            </React.Fragment>
                          );
                        })}
                    </div>
                  </div>
                  <div className="shrink-0 p-2 bg-gray-50 border-t border-gray-200 flex flex-col gap-2">
                    <button
                      className="w-full py-2 bg-blue-600 text-white rounded text-[10px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        setVisibleFeatures([...tempFeatures]);
                        setVisibleCategories([...selectedCategories]);
                        toggleDropdown('features');
                      }}
                      disabled={selectedCategories.length === 0 || tempFeatures.length === 0}
                    >
                      Apply Selection
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Export & Battle-Card Buttons */}
            {result && (
              <div className="flex gap-2">
                <button
                  onClick={generateBattleCardPDF}
                  className="bg-gradient-to-br from-red-600 to-red-700 text-white border-none p-[4px_10px] rounded-lg font-semibold text-[10px] cursor-pointer flex items-center gap-[8px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(220,38,38,0.3)] group"
                >
                  <FileText className="text-[10px] transition-transform duration-300 group-hover:scale-110" />
                  <span>Battle-Card (PDF)</span>
                </button>
                <button
                  onClick={exportToExcel}
                  className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[4px_10px] rounded-lg font-semibold text-[10px] cursor-pointer flex items-center gap-[8px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(22,163,74,0.3)] group"
                >
                  <FileSpreadsheet className="text-[10px] transition-transform duration-300 group-hover:scale-110" />
                  <span>Export to Excel</span>
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full border-collapse text-[10px] table-fixed">
            <colgroup>
              <col style={{ width: '220px' }} />
              {scorecard.map((_, i) => (
                <col key={i} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-10">
              <tr className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] border-b-2 border-[#e2e8f0]">
                <th className="p-[14px_12px] font-bold text-[#1f2937] text-left text-[10px] uppercase tracking-[0.5px] align-top">Feature</th>
                {scorecard.map((sc, i) => (
                  <th key={i} className="p-[14px_12px] font-bold text-[#1f2937] text-center text-[10px] uppercase tracking-[0.5px] align-top">
                    <div className="flex flex-col items-center">
                      <span className={`inline-block text-[10px] font-bold p-[4px_12px] rounded-[8px] mb-3 ${i === 0 ? 'bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af]' : 'bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569]'}`}>
                        {i === 0 ? 'Tata' : sc.oem}
                      </span>
                      <div className="text-sm font-bold break-words">{sc.model.replace('TATA ', '')}</div>
                      <div className="text-[10px] opacity-70 font-normal break-words">{sc.variant}</div>
                      <div className="text-[10px] text-blue-600 font-bold mt-1">
                        {sc.price_lakh ? `₹ ${sc.price_lakh} Lakhs` : 'Price N/A'}
                      </div>
                      <div className="h-[24px] mt-2 flex items-center justify-center">
                        {sc.variant_tag && (
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold uppercase tracking-tight shadow-lg ${sc.variant_tag.toLowerCase().includes('top')
                            ? "bgmi-tag-blue"
                            : "bgmi-tag-blue-static"
                            }`}>
                            {sc.variant_tag}
                          </span>
                        )}
                      </div>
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
                      <td colSpan={scorecard.length + 1} className="p-[4px_12px]">
                        <div className="flex items-center gap-2" style={{ color: catColor }}>
                          <LayoutGrid size={14} className="shrink-0" />
                          {row.category}
                        </div>
                      </td>
                    </tr>
                  );
                }
                acc.push(
                  <tr key={idx} className="transition-all duration-200 hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white animate-row border-l-2" style={{ borderLeftColor: catColor, backgroundColor: `${catColor}10` }}>
                    <td className="p-[6px_12px] border-b border-[#f1f5f9] font-semibold text-[#374151] text-[11px] break-words align-middle">{row.feature}</td>
                    {row.values.map((v, i) => {
                      let cellBgClass = "";
                      if (highlightBenchmark && i > 0) {
                        const cmp = compareFeatureCells(row.feature, row.category, row.values[0], v);
                        if (cmp > 0) {
                          cellBgClass = "bg-red-50 shadow-[inset_0_0_0_1px_rgba(239,68,68,0.3)]";
                        } else if (cmp < 0) {
                          cellBgClass = "bg-green-50 shadow-[inset_0_0_0_1px_rgba(34,197,94,0.3)]";
                        }
                      }

                      return (
                        <td key={i} className={`p-[6px_12px] border-b border-[#f1f5f9] text-center transition-all duration-300 break-words align-middle ${cellBgClass}`}>
                          <div className="flex items-center justify-center">
                          {(() => {
                            // 1. Plain string/number that is NOT a boolean word → show as value
                            if (typeof v === "string" || typeof v === "number") {
                              const str = String(v).trim();
                              if (!['yes', 'no', 'true', 'false', ''].includes(str.toLowerCase())) {
                                return <span className="text-[11px] font-bold text-[#1f2937] px-1">{str}</span>;
                              }
                              // boolean-like string
                              const isTrue = ['yes', 'true'].includes(str.toLowerCase());
                              if (!isTrue && showSOP) {
                                return <span className="text-[10px] font-bold text-[#6b7280] px-2 py-0.5 bg-gray-100 rounded-full whitespace-nowrap">Not Available</span>;
                              }
                              return isTrue
                                ? <CheckCircle className="w-4 h-4 text-[#22c55e]" />
                                : <XCircle className="w-4 h-4 text-[#ef4444]" />;
                            }

                            // 2. SOPData object — backend always sends { hasFeature, rawValue, sopType, ... }
                            if (typeof v === "object" && v !== null && "hasFeature" in v) {
                              const sop = v as SOPData;
                              
                              if (showSOP && sop.hasFeature && sop.sopType) {
                                let displayStr = sop.sopType === 'S' ? 'Standard' : (sop.sopType === 'O' ? 'Optional' : 'Pack');
                                if (sop.sopPrice && sop.sopPrice > 0) {
                                  displayStr += ` + ${formatSOPPrice(sop.sopPrice)}`;
                                }
                                return (
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sop.sopType === 'S' ? 'bg-green-100 text-green-700' : sop.sopType === 'O' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                                    {displayStr}
                                  </span>
                                );
                              }

                              // rawValue holds the original cell value (e.g. "4" for No of Cylinders)
                              const raw = sop.rawValue;
                              if (raw !== null && raw !== undefined) {
                                const rawStr = String(raw).trim();
                                if (rawStr !== '' && !['yes', 'no', 'true', 'false'].includes(rawStr.toLowerCase())) {
                                  return <span className="text-[11px] font-bold text-[#1f2937] px-1">{rawStr}</span>;
                                }
                              }
                              if (!sop.hasFeature && showSOP) {
                                return <span className="text-[10px] font-bold text-[#6b7280] px-2 py-0.5 bg-gray-100 rounded-full whitespace-nowrap">Not Available</span>;
                              }
                              return sop.hasFeature
                                ? <CheckCircle className="w-4 h-4 text-[#22c55e]" />
                                : <XCircle className="w-4 h-4 text-[#ef4444]" />;
                            }

                            // 3. Fallback boolean
                            if (!v && showSOP) {
                              return <span className="text-[10px] font-bold text-[#6b7280] px-2 py-0.5 bg-gray-100 rounded-full whitespace-nowrap">Not Available</span>;
                            }
                            return !!v
                              ? <CheckCircle className="w-4 h-4 text-[#22c55e]" />
                              : <XCircle className="w-4 h-4 text-[#ef4444]" />;
                          })()}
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
      <div className="bg-white rounded-[8px] p-[16px] mb-[30px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <h3 className="text-[14px] font-bold text-[#1f2937] m-0 mb-4">Scorecard breakdown</h3>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5 mb-2">
          {scorecard.map((sc, i) => {
            const pd = priceData[i]?.price_range;
            return (
              <div key={i} className={`bg-[#f8fafc] rounded-[8px] p-[18px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${sc.is_recommended ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white' : 'border-[#e2e8f0]'}`}>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="h-7 mb-2">
                      {sc.is_recommended && (
                        <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[8px] shadow-sm">
                          ★ Advantage
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-[#6b7280] mb-1 truncate">{sc.model.replace('TATA ', 'Tata ')} • {sc.oem}</div>
                    <div className="text-[14px] font-bold text-[#1f2937] mb-1 leading-tight truncate">{sc.variant}</div>
                    
                    <div className="h-[20px] mb-2 flex items-center">
                      {sc.variant_tag && (
                        <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-extrabold uppercase tracking-tight shadow-lg ${sc.variant_tag.toLowerCase().includes('top')
                          ? "bgmi-tag-blue"
                          : "bgmi-tag-blue-static"
                          }`}>
                          {sc.variant_tag}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-[32px] font-extrabold text-[#1f2937] leading-none tracking-tight">{sc.overall}</span>
                      <span className="text-[11px] text-[#94a3b8] font-bold">/100</span>
                    </div>
                  </div>
                  <div className="text-right mt-3">
                    <div className="text-[14px] font-extrabold text-[#1f2937] mb-1.5">{sc.price_lakh ? `₹ ${sc.price_lakh} Lakhs` : 'N/A'}</div>
                    <div className="text-[11px] text-[#6b7280] leading-tight font-medium">
                      {sc.feature_count} features
                      {pd && <div className="mt-1 opacity-80 text-[11px]">₹ {pd.min}–{pd.max} Lakhs</div>}
                    </div>
                    {showFPP && sc.price_per_feature && (
                      <div className="text-[10px] font-bold text-[#2563eb] mt-2 bg-blue-50 px-2.5 py-0.5 rounded-full inline-block border border-blue-100">FPP: {sc.price_per_feature}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 mb-4">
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
                          <span className="text-[10px] font-bold text-[#6b7280] w-[170px] whitespace-nowrap truncate" title={dim}>{dim}</span>
                          <div className="flex-1 h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                            <div
                              className="h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]"
                              style={{ width: `${val}%`, backgroundColor: clr }}
                            ></div>
                          </div>
                          <span className="text-[10px] font-semibold text-[#94a3b8] w-[30px] text-right">{val}</span>
                        </div>
                      );
                    })}
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {sc.buyer_tags?.map((tag, idx) => (
                    <span key={idx} className={`text-[9px] p-[4px_10px] rounded-[8px] font-semibold ${idx === 0 ? 'bg-[#e2e8f0] text-[#1f2937] border border-[#cbd5e1]' : 'bg-white text-[#6b7280] border border-[#e2e8f0]'}`}>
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
      {/* Title */}
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <Car className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Model to Model Comparison</h2>
      </div>

      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[12px] p-3 mb-4 shadow-sm border border-gray-100 animate-fadeInUp">
        <div className="flex w-full items-end gap-3 mb-4 flex-wrap lg:flex-nowrap">
          {/* TATA Group */}
          <div className="flex flex-1 items-center gap-2 border-r border-gray-200 pr-3 min-w-[280px]">
            <div className="w-[100px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Tata OEM
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-[#f1f5f9] cursor-not-allowed opacity-80"
                value="TATA"
                disabled
              >
                <option value="TATA">TATA</option>
              </select>
            </div>
            <div className="w-[120px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Model
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={tataModel}
                onChange={handleTataModelChange}
                disabled={initialLoading || loading}
              >
                {initialLoading ? (
                  <option>Loading models...</option>
                ) : tataModels.length === 0 ? (
                  <option>No models available</option>
                ) : (
                  <>
                    <option value="">Choose model</option>
                    {tataModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
            <div className="flex-1 min-w-[120px]">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Variant
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={tataVariant}
                onChange={(e) => setTataVariant(e.target.value)}
                disabled={!tataModel || tataVariantsLoading || loading}
              >
                {tataVariantsLoading ? (
                  <option>Loading variants...</option>
                ) : !tataModel ? (
                  <option value="">Select first the model</option>
                ) : tataVariants.length === 0 ? (
                  <option>No variants available</option>
                ) : (
                  <>
                    <option value="">Choose variant</option>
                    {tataVariants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Rival 1 Group */}
          <div className="flex flex-1 items-center gap-2 border-r border-gray-200 pr-3 min-w-[280px]">
            <div className="w-[100px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                OEM 1
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r1Oem}
                disabled={initialLoading || loading}
                onChange={async (e) => {
                  setR1Oem(e.target.value);
                  setR1Model("");
                  setR1Variant("");
                  setR1Variants([]);
                  if (e.target.value) setR1Models(await getR1Models(e.target.value));
                  else setR1Models([]);
                }}
              >
                {initialLoading ? (
                  <option>Loading OEMs...</option>
                ) : oems.length === 0 ? (
                  <option>No OEMs available</option>
                ) : (
                  <>
                    <option value="">-- Select --</option>
                    {oems.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
            <div className="w-[120px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Model
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r1Model}
                disabled={!r1Oem || r1ModelsLoading || loading}
                onChange={async (e) => {
                  setR1Model(e.target.value);
                  setR1Variant("");
                  if (e.target.value) setR1Variants(await getR1Variants(r1Oem, e.target.value));
                  else setR1Variants([]);
                }}
              >
                {r1ModelsLoading ? (
                  <option>Loading models...</option>
                ) : !r1Oem ? (
                  <option value="">Select first the OEM</option>
                ) : r1Models.length === 0 ? (
                  <option>No models available</option>
                ) : (
                  <>
                    <option value="">Choose model</option>
                    {r1Models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
            <div className="flex-1 min-w-[120px]">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Variant
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r1Variant}
                disabled={!r1Model || r1VariantsLoading || loading}
                onChange={(e) => setR1Variant(e.target.value)}
              >
                {r1VariantsLoading ? (
                  <option>Loading variants...</option>
                ) : !r1Model ? (
                  <option value="">Select first the model</option>
                ) : r1Variants.length === 0 ? (
                  <option>No variants available</option>
                ) : (
                  <>
                    <option value="">Choose variant</option>
                    {r1Variants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Rival 2 Group (Optional) */}
          <div className="flex flex-1 items-center gap-2 min-w-[280px]">
            <div className="w-[100px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                OEM 2 <span className="text-[10px] text-gray-400 font-normal lowercase">(opt)</span>
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r2Oem}
                disabled={initialLoading || loading}
                onChange={async (e) => {
                  setR2Oem(e.target.value);
                  setR2Model("");
                  setR2Variant("");
                  setR2Variants([]);
                  if (e.target.value) setR2Models(await getR2Models(e.target.value));
                  else setR2Models([]);
                }}
              >
                {initialLoading ? (
                  <option>Loading OEMs...</option>
                ) : (
                  <>
                    <option value="">-- None --</option>
                    {oems.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
            <div className="w-[120px] shrink-0">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Model
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r2Model}
                disabled={!r2Oem || r2ModelsLoading || loading}
                onChange={async (e) => {
                  setR2Model(e.target.value);
                  setR2Variant("");
                  if (e.target.value) setR2Variants(await getR2Variants(r2Oem, e.target.value));
                  else setR2Variants([]);
                }}
              >
                {r2ModelsLoading ? (
                  <option>Loading models...</option>
                ) : !r2Oem ? (
                  <option value="">Select first the OEM</option>
                ) : r2Models.length === 0 ? (
                  <option>No models available</option>
                ) : (
                  <>
                    <option value="">-- Select --</option>
                    {r2Models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
            <div className="flex-1 min-w-[120px]">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                Variant
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
                value={r2Variant}
                disabled={!r2Model || r2VariantsLoading || loading}
                onChange={(e) => setR2Variant(e.target.value)}
              >
                {r2VariantsLoading ? (
                  <option>Loading variants...</option>
                ) : !r2Model ? (
                  <option value="">Select first the model</option>
                ) : r2Variants.length === 0 ? (
                  <option>No variants available</option>
                ) : (
                  <>
                    <option value="">Choose variant</option>
                    {r2Variants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#e2e8f0] mt-1 md:flex-row flex-col">
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={hideCommon} onChange={(e) => setHideCommon(e.target.checked)} /> Hide common
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showWinner} onChange={(e) => setShowWinner(e.target.checked)} /> Highlight winner
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showFPP} onChange={(e) => setShowFPP(e.target.checked)} /> Show FPP
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showScoreNote} onChange={(e) => setShowScoreNote(e.target.checked)} /> How scores work
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={highlightBenchmark} onChange={(e) => setHighlightBenchmark(e.target.checked)} /> Benchmark Highlights
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showSOP} onChange={(e) => setShowSOP(e.target.checked)} /> JATO S/O/P Analysis
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showDisadvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showAdvantages} onChange={(e) => setShowAdvantages(e.target.checked)} disabled={showDisadvantages} /> Advantages
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[12px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showAdvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[16px] h-[16px] rounded-[4px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600" checked={showDisadvantages} onChange={(e) => setShowDisadvantages(e.target.checked)} disabled={showAdvantages} /> Disadvantages
          </label>

          <button
            onClick={handleCompare}
            disabled={!isReady || loading}
            className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[90px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(37,99,235,0.2)] disabled:from-[#cbd5e1] disabled:to-[#94a3b8] disabled:cursor-not-allowed disabled:opacity-70 group md:ml-auto"
          >
            <Search className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
            {loading ? 'Comparing...' : 'Compare'}
          </button>
        </div>
      </div>

      {showScoreNote && (
        <div className="bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-l-4 border-blue-600 rounded-[8px] p-5 mb-2 flex gap-4 animate-slideDown">
          <Info className="text-[10px] text-blue-500 flex-shrink-0 animate-pulse" />
          <p className="m-0 text-[10px] text-[#475569] line-height-[1.5]">
            <strong className="text-[#1f2937]">Union-pool scoring:</strong> each variant is scored against the full set of features across <em>all</em> compared models. A feature absent from a model's listing counts as Not Available.
            <br /><strong className="text-[#1f2937]">Feature weights</strong> come from Lasso regression on price data (features that predict higher price get higher weight), blended with <strong>scarcity</strong>. Near-duplicate feature names are de-duplicated by ML clustering.
          </p>
        </div>
      )}

      {error && (
        <div className="bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] border-l-4 border-red-600 rounded-[8px] p-[14px_20px] mb-2 text-[#b91c1c] text-[10px] font-medium animate-shakeWarning">
          {error}
        </div>
      )}

      {result ? (
        <div className={`mt-2 ${loading ? 'relative opacity-60 pointer-events-none animate-[shimmer_1.5s_infinite]' : ''}`}>
          {renderScorecard()}
          {renderTable()}
        </div>
      ) : (
        <div className="text-center p-[40px_20px] bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-2 border-dashed border-[#cbd5e1] rounded-[8px] transition-all duration-300 hover:border-blue-600 hover:from-[#eff6ff] hover:to-[#dbeafe] group animate-fadeInUp mt-6">
          <div className="w-[80px] h-[80px] bg-gradient-to-br from-[#e2e8f0] to-[#cbd5e1] rounded-full flex items-center justify-center m-[0_auto_20px] transition-all duration-300 group-hover:from-blue-600 group-hover:to-blue-700 group-hover:scale-105">
            <Car className="text-[40px] text-[#64748b] transition-all duration-300 group-hover:text-white" />
          </div>
          <h3 className="text-[10px] font-bold text-[#1f2937] m-0 mb-2">Ready to compare</h3>
          <p className="text-[10px] text-[#6b7280] m-0">Select models and variants above, then click <strong className="text-[#1f2937]">Compare</strong></p>
        </div>
      )}
    </div>
  );
};

export default ModelComparison;



