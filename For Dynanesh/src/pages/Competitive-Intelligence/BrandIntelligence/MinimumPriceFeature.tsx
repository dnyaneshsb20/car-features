import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import XLSX from "xlsx-js-style";
import ExcelJS from "exceljs";
import digitalAiLogo from "../../../assets/Digital-AI.png";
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
  Fuel
} from "lucide-react";
import { Spinner } from "../../../components/Spinner";
import { getOemIcon } from "../../../utils/utils";
import { BASE_URL } from './BrandIntelligence';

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
    // Default before search: empty (do not show filter until search is executed)
    return [];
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
    setMenu4Result(null);
    setSearchInfo(null);
    setSelectedFuelType("All");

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
    setMenu4Result(null);
    setSearchInfo(null);
    setSelectedFuelType("All");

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
        if (vals.length === 1) {
          // If only 1 value exists, auto-select it and lock the dropdown
          setSelectedFeatureValue(vals[0]);
        } else {
          // If multiple values exist, prompt user to choose one
          setSelectedFeatureValue("");
        }
        setFeatureValuesLoading(false);
      })
      .catch(err => {
        console.error("Error fetching feature values:", err);
        setFeatureValues([]);
        setSelectedFeatureValue("");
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

    if (featureValues.length > 1 && !selectedFeatureValue) {
      alert("Please select a specific value for this feature");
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

  async function exportToExcel() {
    if (!menu4Result || !searchInfo) return;

    const isIce = vehicleType === "ICE";
    const displayFeat = searchInfo.feature + (searchInfo.feature_value ? ` (${searchInfo.feature_value})` : "");
    const sanitizedFeat = displayFeat.replace(/[\/\\?%*:|"<>]/g, '_');
    const endColLetter = isIce ? 'F' : 'E';

    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = "Tata Motors Digital.AI Labs";
      wb.created = new Date();
      wb.modified = new Date();

      const ws = wb.addWorksheet("Feature Min Price Benchmark", {
        views: [{ showGridLines: true }]
      });

      // Set column widths
      ws.columns = isIce
        ? [
            { key: "rank", width: 16 },
            { key: "company", width: 22 },
            { key: "model", width: 24 },
            { key: "fuel", width: 16 },
            { key: "variant", width: 32 },
            { key: "price", width: 20 },
          ]
        : [
            { key: "rank", width: 16 },
            { key: "company", width: 22 },
            { key: "model", width: 24 },
            { key: "variant", width: 32 },
            { key: "price", width: 20 },
          ];

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
        left: { style: "thin", color: { argb: "FFD1D5DB" } },
        right: { style: "thin", color: { argb: "FFD1D5DB" } },
      };

      const getFuelStyle = (fuel: string | undefined) => {
        const f = (fuel || "").toLowerCase().trim();
        if (f.includes("petrol")) {
          return { bg: "FFD1FAE5", text: "FF065F46", label: "Petrol" };
        }
        if (f.includes("diesel")) {
          return { bg: "FFFEF3C7", text: "FF92400E", label: "Diesel" };
        }
        if (f.includes("cng")) {
          return { bg: "FFE0F2FE", text: "FF0369A1", label: "CNG" };
        }
        if (f.includes("electric") || f.includes("ev")) {
          return { bg: "FFEDE9FE", text: "FF5B21B6", label: "Electric" };
        }
        if (f.includes("hybrid")) {
          return { bg: "FFCCFBF1", text: "FF115E59", label: "Hybrid" };
        }
        return { bg: "FFF1F5F9", text: "FF475569", label: fuel || "—" };
      };

      const styleMergedRange = (
        startCol: string,
        startRow: number,
        endCol: string,
        endRow: number,
        fillColor?: string,
        border?: Partial<ExcelJS.Borders>
      ) => {
        const startC = startCol.charCodeAt(0) - 64;
        const endC = endCol.charCodeAt(0) - 64;
        for (let r = startRow; r <= endRow; r++) {
          for (let c = startC; c <= endC; c++) {
            const cell = ws.getRow(r).getCell(c);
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
      styleMergedRange('A', 1, 'A', 2, 'FFFFFFFF', thinBorder);
      const logoBox = ws.getCell('A1');
      logoBox.alignment = { vertical: 'middle', horizontal: 'center' };

      // Try to embed Digital-AI.png logo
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
          // Width: 88px, Height: 46px fits nicely inside Column A (width 16).
          ws.addImage(imageId, {
            tl: {
              nativeCol: 0,
              nativeColOff: 150000,
              nativeRow: 0,
              nativeRowOff: 45000,
            } as any,
            ext: { width: 88, height: 46 },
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
      styleMergedRange('B', 1, endColLetter, 1, 'FF0F294A', thinBorder);
      const titleCell = ws.getCell('B1');
      titleCell.value = "  TATA MOTORS — DIGITAL.AI LABS";
      titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // Subtitle Banner (B2 to endColLetter 2) - Starting immediately from Column B
      ws.mergeCells(`B2:${endColLetter}2`);
      styleMergedRange('B', 2, endColLetter, 2, 'FF1E3A8A', thinBorder);
      const subtitleCell = ws.getCell('B2');
      subtitleCell.value = "  SPIRO AI SEE RISK SEIZE OPPORTUNITY | BRAND INTELLIGENCE";
      subtitleCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF93C5FD" } };
      subtitleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 3: Spacer ──────────────────────────────────────────────────────
      ws.getRow(3).height = 10;

      // ── Rows 4-6: Context & Exploration Metadata Box ───────────────────────
      // Column A for labels, and B:endCol for values
      ws.getRow(4).height = 22;
      styleMergedRange('A', 4, endColLetter, 4, 'FFEFF6FF', thinBorder);
      const cellA4 = ws.getCell('A4');
      cellA4.value = "Target Feature:";
      cellA4.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E40AF" } };
      cellA4.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B4:${endColLetter}4`);
      const cellB4 = ws.getCell('B4');
      cellB4.value = `  ${displayFeat}`;
      cellB4.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
      cellB4.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(5).height = 22;
      styleMergedRange('A', 5, endColLetter, 5, 'FFF8FAFC', thinBorder);
      const cellA5 = ws.getCell('A5');
      cellA5.value = "Scope & Filter:";
      cellA5.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA5.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B5:${endColLetter}5`);
      const cellB5 = ws.getCell('B5');
      const fuelScope = isIce && searchInfo.fuel_type && searchInfo.fuel_type !== "All"
        ? searchInfo.fuel_type
        : (isIce ? "All Available Fuels" : "Electric (EV)");
      cellB5.value = `  Category: ${searchInfo.category}    |    Mode: ${vehicleType}    |    Fuel Filter: ${fuelScope}`;
      cellB5.font = { name: "Calibri", size: 10, color: { argb: "FF334155" } };
      cellB5.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(6).height = 22;
      styleMergedRange('A', 6, endColLetter, 6, 'FFEFF6FF', thinBorder);
      const cellA6 = ws.getCell('A6');
      cellA6.value = "Report Context:";
      cellA6.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA6.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B6:${endColLetter}6`);
      const cellB6 = ws.getCell('B6');
      const nowStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      cellB6.value = `  Currently exploring cars offering "${displayFeat}" under ${searchInfo.category} category • Generated on ${nowStr}`;
      cellB6.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: "FF475569" } };
      cellB6.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 7: Spacer ──────────────────────────────────────────────────────
      ws.getRow(7).height = 12;

      // ── Table 1: Company-wise Min Price ────────────────────────────────────
      let curR = 8;
      ws.getRow(curR).height = 24;
      ws.mergeCells(`A${curR}:${endColLetter}${curR}`);
      styleMergedRange('A', curR, endColLetter, curR, 'FF1E3A8A', thinBorder);
      const t1Title = ws.getCell(`A${curR}`);
      t1Title.value = `  1. OEM BENCHMARK — MINIMUM PRICE BY COMPANY (${displayFeat.toUpperCase()})`;
      t1Title.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      t1Title.alignment = { vertical: 'middle', horizontal: 'left' };
      curR++;

      // Table 1 Header
      ws.getRow(curR).height = 22;
      const t1Headers = isIce
        ? ["#", "Company", "Model", "Fuel Type", "Lowest Variant", "Price (₹ Lakh)"]
        : ["#", "Company", "Model", "Lowest Variant", "Price (₹ Lakh)"];

      t1Headers.forEach((h, colIdx) => {
        const c = ws.getRow(curR).getCell(colIdx + 1);
        c.value = h;
        c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FF1E293B" } };
        c.alignment = { vertical: 'middle', horizontal: 'center' };
        c.border = thinBorder;
      });
      curR++;

      // Table 1 Rows
      const companyMinRows = [...menu4Result.company_min].sort((a, b) => extractPriceNum(a.price) - extractPriceNum(b.price));
      companyMinRows.forEach((row, idx) => {
        const isTata = row.company.toLowerCase().includes('tata');
        const rowBg = isTata ? "FFEFF6FF" : (idx % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC");
        const r = ws.getRow(curR);
        r.height = 21;

        if (isIce) {
          const fuelStyle = getFuelStyle(row.fuel_type || "Petrol");

          // Col 1: #
          const c1 = r.getCell(1);
          c1.value = idx + 1;
          c1.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF475569" } };
          c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c1.alignment = { vertical: 'middle', horizontal: 'center' };
          c1.border = thinBorder;

          // Col 2: Company
          const c2 = r.getCell(2);
          c2.value = isTata ? `★ ${row.company.toUpperCase()}` : row.company;
          c2.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c2.alignment = { vertical: 'middle', horizontal: 'left' };
          c2.border = thinBorder;

          // Col 3: Model
          const c3 = r.getCell(3);
          c3.value = row.model;
          c3.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF334155" } };
          c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c3.alignment = { vertical: 'middle', horizontal: 'left' };
          c3.border = thinBorder;

          // Col 4: Fuel Type (Dedicated Fuel Color!)
          const c4 = r.getCell(4);
          c4.value = fuelStyle.label;
          c4.font = { name: "Calibri", size: 10, bold: true, color: { argb: fuelStyle.text } };
          c4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fuelStyle.bg } };
          c4.alignment = { vertical: 'middle', horizontal: 'center' };
          c4.border = thinBorder;

          // Col 5: Variant
          const c5 = r.getCell(5);
          c5.value = row.variant;
          c5.font = { name: "Calibri", size: 9.5, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF475569" } };
          c5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c5.alignment = { vertical: 'middle', horizontal: 'left' };
          c5.border = thinBorder;

          // Col 6: Price
          const c6 = r.getCell(6);
          c6.value = row.price;
          c6.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c6.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFDBEAFE" : rowBg } };
          c6.alignment = { vertical: 'middle', horizontal: 'right' };
          c6.border = thinBorder;
        } else {
          // EV Mode
          const c1 = r.getCell(1);
          c1.value = idx + 1;
          c1.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF475569" } };
          c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c1.alignment = { vertical: 'middle', horizontal: 'center' };
          c1.border = thinBorder;

          const c2 = r.getCell(2);
          c2.value = isTata ? `★ ${row.company.toUpperCase()}` : row.company;
          c2.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c2.alignment = { vertical: 'middle', horizontal: 'left' };
          c2.border = thinBorder;

          const c3 = r.getCell(3);
          c3.value = row.model;
          c3.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF334155" } };
          c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c3.alignment = { vertical: 'middle', horizontal: 'left' };
          c3.border = thinBorder;

          const c4 = r.getCell(4);
          c4.value = row.variant;
          c4.font = { name: "Calibri", size: 9.5, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF475569" } };
          c4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c4.alignment = { vertical: 'middle', horizontal: 'left' };
          c4.border = thinBorder;

          const c5 = r.getCell(5);
          c5.value = row.price;
          c5.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFDBEAFE" : rowBg } };
          c5.alignment = { vertical: 'middle', horizontal: 'right' };
          c5.border = thinBorder;
        }

        curR++;
      });

      // ── Spacer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 14;
      curR++;

      // ── Table 2: Model-wise Min Price ──────────────────────────────────────
      ws.getRow(curR).height = 24;
      ws.mergeCells(`A${curR}:${endColLetter}${curR}`);
      styleMergedRange('A', curR, endColLetter, curR, 'FF0F172A', thinBorder);
      const t2Title = ws.getCell(`A${curR}`);
      t2Title.value = `  2. MARKET-WIDE MODEL RANKING — LOWEST TO HIGHEST STARTING PRICE`;
      t2Title.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      t2Title.alignment = { vertical: 'middle', horizontal: 'left' };
      curR++;

      // Table 2 Header
      ws.getRow(curR).height = 22;
      const t2Headers = isIce
        ? ["Rank", "Company", "Model", "Fuel Type", "Lowest Variant", "Starting Price (₹ Lakh)"]
        : ["Rank", "Company", "Model", "Lowest Variant", "Starting Price (₹ Lakh)"];

      t2Headers.forEach((h, colIdx) => {
        const c = ws.getRow(curR).getCell(colIdx + 1);
        c.value = h;
        c.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FF334155" } };
        c.alignment = { vertical: 'middle', horizontal: 'center' };
        c.border = thinBorder;
      });
      curR++;

      // Table 2 Rows (Sorted by OEM group + lowest price)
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
      });

      rows2.forEach((row, idx) => {
        const isTata = row.company.toLowerCase().includes('tata');
        const rowBg = isTata ? "FFEFF6FF" : (idx % 2 === 0 ? "FFFFFFFF" : "FFF8FAFC");
        const r = ws.getRow(curR);
        r.height = 21;

        // Rank styling with top-3 podium tints
        const rankBg = idx === 0 ? "FFFEF08A" : idx === 1 ? "FFE2E8F0" : idx === 2 ? "FFFFEDD5" : rowBg;
        const rankColor = idx === 0 ? "FF854D0E" : idx === 1 ? "FF334155" : idx === 2 ? "FF9A3412" : (isTata ? "FF1E40AF" : "FF475569");

        if (isIce) {
          const fuelStyle = getFuelStyle(row.fuel_type || "Petrol");

          // Col 1: Rank
          const c1 = r.getCell(1);
          c1.value = idx + 1;
          c1.font = { name: "Calibri", size: 10, bold: true, color: { argb: rankColor } };
          c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rankBg } };
          c1.alignment = { vertical: 'middle', horizontal: 'center' };
          c1.border = thinBorder;

          // Col 2: Company
          const c2 = r.getCell(2);
          c2.value = isTata ? `★ ${row.company.toUpperCase()}` : row.company;
          c2.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c2.alignment = { vertical: 'middle', horizontal: 'left' };
          c2.border = thinBorder;

          // Col 3: Model
          const c3 = r.getCell(3);
          c3.value = row.model;
          c3.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF334155" } };
          c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c3.alignment = { vertical: 'middle', horizontal: 'left' };
          c3.border = thinBorder;

          // Col 4: Fuel Type (Dedicated Fuel Color!)
          const c4 = r.getCell(4);
          c4.value = fuelStyle.label;
          c4.font = { name: "Calibri", size: 10, bold: true, color: { argb: fuelStyle.text } };
          c4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fuelStyle.bg } };
          c4.alignment = { vertical: 'middle', horizontal: 'center' };
          c4.border = thinBorder;

          // Col 5: Variant
          const c5 = r.getCell(5);
          c5.value = row.variant;
          c5.font = { name: "Calibri", size: 9.5, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF475569" } };
          c5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c5.alignment = { vertical: 'middle', horizontal: 'left' };
          c5.border = thinBorder;

          // Col 6: Price
          const c6 = r.getCell(6);
          c6.value = row.price;
          c6.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c6.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFDBEAFE" : rowBg } };
          c6.alignment = { vertical: 'middle', horizontal: 'right' };
          c6.border = thinBorder;
        } else {
          // EV Mode
          const c1 = r.getCell(1);
          c1.value = idx + 1;
          c1.font = { name: "Calibri", size: 10, bold: true, color: { argb: rankColor } };
          c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rankBg } };
          c1.alignment = { vertical: 'middle', horizontal: 'center' };
          c1.border = thinBorder;

          const c2 = r.getCell(2);
          c2.value = isTata ? `★ ${row.company.toUpperCase()}` : row.company;
          c2.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c2.alignment = { vertical: 'middle', horizontal: 'left' };
          c2.border = thinBorder;

          const c3 = r.getCell(3);
          c3.value = row.model;
          c3.font = { name: "Calibri", size: 10, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF334155" } };
          c3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c3.alignment = { vertical: 'middle', horizontal: 'left' };
          c3.border = thinBorder;

          const c4 = r.getCell(4);
          c4.value = row.variant;
          c4.font = { name: "Calibri", size: 9.5, bold: isTata, color: { argb: isTata ? "FF1E3A8A" : "FF475569" } };
          c4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
          c4.alignment = { vertical: 'middle', horizontal: 'left' };
          c4.border = thinBorder;

          const c5 = r.getCell(5);
          c5.value = row.price;
          c5.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF0F172A" } };
          c5.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFDBEAFE" : rowBg } };
          c5.alignment = { vertical: 'middle', horizontal: 'right' };
          c5.border = thinBorder;
        }

        curR++;
      });

      // ── Spacer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 14;
      curR++;

      // ── Footer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 20;
      ws.mergeCells(`A${curR}:${endColLetter}${curR}`);
      styleMergedRange('A', curR, endColLetter, curR, 'FFF1F5F9', thinBorder);
      const footerCell = ws.getCell(`A${curR}`);
      footerCell.value = "CONFIDENTIAL — TATA MOTORS DIGITAL & AI LABS • COMPETITIVE BENCHMARKING REPORT • FOR INTERNAL LEADERSHIP REVIEW ONLY";
      footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF64748B" } };
      footerCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Write and download buffer
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fuelSuffix = isIce && selectedFuelType && selectedFuelType !== "All" ? `_${selectedFuelType}` : "";
      a.download = `Tata_Motors_Min_Price_${sanitizedFeat}${fuelSuffix}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ExcelJS export error, falling back to XLSX:", err);
      fallbackExportToExcel();
    }
  }

  function fallbackExportToExcel() {
    if (!menu4Result || !searchInfo) return;

    const wb = XLSX.utils.book_new();
    const allData: any[][] = [];
    const merges: XLSX.Range[] = [];
    const cellStyles: Record<string, any> = {};
    let currentRow = 0;

    const isIce = vehicleType === "ICE";
    const displayFeat = searchInfo.feature + (searchInfo.feature_value ? ` (${searchInfo.feature_value})` : "");
    const sanitizedFeat = displayFeat.replace(/[\/\\?%*:|"<>]/g, '_');
    const maxCols = isIce ? 6 : 5;

    // Header 1: TATA MOTORS DIGITAL & AI LABS
    allData.push(["TATA MOTORS — DIGITAL & AI LABS"]);
    merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: maxCols - 1 } });
    cellStyles[XLSX.utils.encode_cell({ r: 0, c: 0 })] = {
      font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "0F294A" } },
      alignment: { vertical: 'middle', horizontal: 'center' }
    };
    currentRow++;

    // Header 2: Subtitle
    allData.push(["COMPETITIVE BENCHMARKING | MINIMUM PRICE FEATURE INTELLIGENCE"]);
    merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: maxCols - 1 } });
    cellStyles[XLSX.utils.encode_cell({ r: 1, c: 0 })] = {
      font: { bold: true, sz: 10, color: { rgb: "93C5FD" } },
      fill: { fgColor: { rgb: "1E3A8A" } },
      alignment: { vertical: 'middle', horizontal: 'center' }
    };
    currentRow++;

    // Spacer
    allData.push([]);
    currentRow++;

    // Context Row
    allData.push([`Target Feature: ${displayFeat} | Category: ${searchInfo.category} | Fuel Filter: ${selectedFuelType || 'All'}`]);
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: maxCols - 1 } });
    cellStyles[XLSX.utils.encode_cell({ r: currentRow, c: 0 })] = {
      font: { bold: true, sz: 10, color: { rgb: "1E40AF" } },
      fill: { fgColor: { rgb: "EFF6FF" } },
      alignment: { vertical: 'middle', horizontal: 'left' }
    };
    currentRow++;

    // Spacer
    allData.push([]);
    currentRow++;

    // Table 1 Title
    allData.push([`1. OEM BENCHMARK — MINIMUM PRICE BY COMPANY (${displayFeat.toUpperCase()})`]);
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: maxCols - 1 } });
    cellStyles[XLSX.utils.encode_cell({ r: currentRow, c: 0 })] = {
      font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "1E3A8A" } },
      alignment: { vertical: 'middle', horizontal: 'left' }
    };
    currentRow++;

    const header = isIce
      ? ["#", "Company", "Model", "Fuel Type", "Lowest Variant", "Price (₹ Lakh)"]
      : ["#", "Company", "Model", "Lowest Variant", "Price (₹ Lakh)"];
    allData.push(header);
    header.forEach((_, c) => {
      cellStyles[XLSX.utils.encode_cell({ r: currentRow, c })] = {
        font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "1E293B" } },
        alignment: { vertical: 'middle', horizontal: 'center' }
      };
    });
    currentRow++;

    [...menu4Result.company_min].sort((a, b) => extractPriceNum(a.price) - extractPriceNum(b.price)).forEach((row, idx) => {
      const isTata = row.company.toLowerCase().includes('tata');
      const rowBg = isTata ? "EFF6FF" : (idx % 2 === 0 ? "FFFFFF" : "F8FAFC");
      const rIdx = currentRow;

      if (isIce) {
        allData.push([idx + 1, isTata ? `★ ${row.company.toUpperCase()}` : row.company, row.model, row.fuel_type || "Petrol", row.variant, row.price]);
        
        // Fuel color styling
        const fuel = (row.fuel_type || "Petrol").toLowerCase();
        let fBg = "F1F5F9";
        let fColor = "475569";
        if (fuel.includes("petrol")) { fBg = "D1FAE5"; fColor = "065F46"; }
        else if (fuel.includes("diesel")) { fBg = "FEF3C7"; fColor = "92400E"; }
        else if (fuel.includes("cng")) { fBg = "E0F2FE"; fColor = "0369A1"; }

        cellStyles[XLSX.utils.encode_cell({ r: rIdx, c: 3 })] = {
          font: { bold: true, sz: 10, color: { rgb: fColor } },
          fill: { fgColor: { rgb: fBg } },
          alignment: { vertical: 'middle', horizontal: 'center' }
        };
      } else {
        allData.push([idx + 1, isTata ? `★ ${row.company.toUpperCase()}` : row.company, row.model, row.variant, row.price]);
      }

      // Tata highlight
      if (isTata) {
        for (let col = 0; col < maxCols; col++) {
          if (isIce && col === 3) continue; // Keep fuel badge color
          cellStyles[XLSX.utils.encode_cell({ r: rIdx, c: col })] = {
            font: { bold: true, sz: 10, color: { rgb: "1E40AF" } },
            fill: { fgColor: { rgb: "EFF6FF" } },
            alignment: { vertical: 'middle', horizontal: col === 0 ? 'center' : (col === maxCols - 1 ? 'right' : 'left') }
          };
        }
      }
      currentRow++;
    });

    allData.push([]);
    currentRow++;

    // Table 2 Title
    allData.push([`2. MARKET-WIDE MODEL RANKING — LOWEST TO HIGHEST PRICE`]);
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: maxCols - 1 } });
    cellStyles[XLSX.utils.encode_cell({ r: currentRow, c: 0 })] = {
      font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "0F172A" } },
      alignment: { vertical: 'middle', horizontal: 'left' }
    };
    currentRow++;

    const header2 = isIce
      ? ["Rank", "Company", "Model", "Fuel Type", "Lowest Variant", "Starting Price (₹ Lakh)"]
      : ["Rank", "Company", "Model", "Lowest Variant", "Starting Price (₹ Lakh)"];
    allData.push(header2);
    header2.forEach((_, c) => {
      cellStyles[XLSX.utils.encode_cell({ r: currentRow, c })] = {
        font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "334155" } },
        alignment: { vertical: 'middle', horizontal: 'center' }
      };
    });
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
      const isTata = row.company.toLowerCase().includes('tata');
      const rIdx = currentRow;

      if (isIce) {
        allData.push([idx + 1, isTata ? `★ ${row.company.toUpperCase()}` : row.company, row.model, row.fuel_type || "Petrol", row.variant, row.price]);
        
        // Fuel color styling
        const fuel = (row.fuel_type || "Petrol").toLowerCase();
        let fBg = "F1F5F9";
        let fColor = "475569";
        if (fuel.includes("petrol")) { fBg = "D1FAE5"; fColor = "065F46"; }
        else if (fuel.includes("diesel")) { fBg = "FEF3C7"; fColor = "92400E"; }
        else if (fuel.includes("cng")) { fBg = "E0F2FE"; fColor = "0369A1"; }

        cellStyles[XLSX.utils.encode_cell({ r: rIdx, c: 3 })] = {
          font: { bold: true, sz: 10, color: { rgb: fColor } },
          fill: { fgColor: { rgb: fBg } },
          alignment: { vertical: 'middle', horizontal: 'center' }
        };
      } else {
        allData.push([idx + 1, isTata ? `★ ${row.company.toUpperCase()}` : row.company, row.model, row.variant, row.price]);
      }

      if (isTata) {
        for (let col = 0; col < maxCols; col++) {
          if (isIce && col === 3) continue;
          cellStyles[XLSX.utils.encode_cell({ r: rIdx, c: col })] = {
            font: { bold: true, sz: 10, color: { rgb: "1E40AF" } },
            fill: { fgColor: { rgb: "EFF6FF" } },
            alignment: { vertical: 'middle', horizontal: col === 0 ? 'center' : (col === maxCols - 1 ? 'right' : 'left') }
          };
        }
      }
      currentRow++;
    });

    const ws = XLSX.utils.aoa_to_sheet(allData);
    const borderStyle = { style: 'thin', color: { rgb: "D1D5DB" } };

    for (const cellId in ws) {
      if (cellId[0] === '!') continue;
      const cell = ws[cellId];
      const customStyle = cellStyles[cellId] || {};
      cell.s = {
        font: { sz: 10, ...customStyle.font },
        alignment: { vertical: 'middle', horizontal: 'center', wrapText: true, ...customStyle.alignment },
        ...(customStyle.fill ? { fill: customStyle.fill } : {}),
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
      ? [{ wch: 9 }, { wch: 22 }, { wch: 24 }, { wch: 16 }, { wch: 32 }, { wch: 20 }]
      : [{ wch: 9 }, { wch: 22 }, { wch: 24 }, { wch: 32 }, { wch: 20 }];

    XLSX.utils.book_append_sheet(wb, ws, "Min Price Feature");
    const fuelSuffix = isIce && selectedFuelType && selectedFuelType !== "All" ? `_${selectedFuelType}` : "";
    XLSX.writeFile(wb, `Tata_Motors_Min_Price_${sanitizedFeat}${fuelSuffix}.xlsx`);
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

          {/* Feature Value Dropdown (if feature has values) */}
          {featureValues.length > 0 && (
            <div className="flex-1 min-w-[160px] animate-fadeIn">
              <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
                <Settings className="text-[14px] text-blue-600" />
                Select Value
              </label>
              <select
                className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-70"
                value={selectedFeatureValue}
                onChange={(e) => setSelectedFeatureValue(e.target.value)}
                disabled={featureValues.length === 1 || featureValuesLoading || loading}
              >
                {featureValuesLoading ? (
                  <option>Loading values...</option>
                ) : featureValues.length === 1 ? (
                  <option value={featureValues[0]}>{featureValues[0]}</option>
                ) : (
                  <>
                    <option value="" disabled>-- Select a Value --</option>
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

        {/* Fuel Type Filters (ICE Mode Only - Shown ONLY AFTER search when results are ready) */}
        {isIceMode && menu4Result && searchInfo && !loading && availableFuelTypes.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-100 pt-2 flex-wrap gap-2 animate-fadeIn">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] font-semibold text-gray-600 flex items-center gap-1">
                <Fuel className="text-[14px] text-blue-600" />
                Fuel Type Filter:
              </span>
              <div className="inline-flex rounded-lg bg-gray-100 p-0.5 border border-gray-200 flex-wrap">
                {/* "All Fuel Types" button (only shown if there are multiple fuel types available to choose from) */}
                {availableFuelTypes.length > 1 && (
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
                )}

                {/* Only render buttons for fuel types that actually exist for this feature! */}
                {(["Petrol", "Diesel", "CNG"] as const).filter(f => availableFuelTypes.includes(f)).map(fuel => {
                  const isSelected = selectedFuelType === fuel || (availableFuelTypes.length === 1 && selectedFuelType === "All");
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
