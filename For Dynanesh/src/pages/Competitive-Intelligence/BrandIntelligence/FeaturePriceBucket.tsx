import React, { useEffect, useState } from "react";
import axios from "axios";
import XLSX from "xlsx-js-style";
import ExcelJS from "exceljs";
import digitalAiLogo from "../../../assets/Digital-AI.png";
import {
  Search as LucideSearch,
  BarChart2,
  ChevronRight,
  XCircle,
  FileSpreadsheet,
  ChevronUp,
  ChevronDown,
  Settings,
  Star,
  Layers
} from "lucide-react";
import { Spinner } from "../../../components/Spinner";
import { getOemIcon } from "../../../utils/utils";
import { BASE_URL } from './BrandIntelligence';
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
  const [expandedCarKey, setExpandedCarKey] = useState<string | null>(null);
  const [selectedBuckets, setSelectedBuckets] = useState<Record<string, string>>({});
  const [featureSearch, setFeatureSearch] = useState<string>("");
  const [filterType, setFilterType] = useState<'features' | 'specs' | null>(null);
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
    setExpandedCarKey(null);
    setFeatureSearch("");

    axios.post<FeaturesResponse>(`${BASE_URL}/car_feature_comparison`, {
      module: "tab3",
      action: "features",
      vehicle_type: vehicleType,
      segment: selectedSegment
    })
      .then((res) => {
        const sortedData = [...res.data.data].sort((a, b) => {
          const aIsTata = a.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
          const bIsTata = b.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
          if (aIsTata !== bIsTata) return aIsTata - bIsTata;
          return a.car_model.localeCompare(b.car_model);
        });

        setFeaturesData({ ...res.data, data: sortedData });
        const featToCatMap: Record<string, Record<string, string>> = {};
        const initialCats: Record<string, string[]> = {};
        const initialVisible: Record<string, string[]> = {};
        const initialTemp: Record<string, string[]> = {};
        const initialBuckets: Record<string, string> = {};
        sortedData.forEach((car) => {
          const oem = (car.company && car.company[0]) || "unknown";
          const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
          const map: Record<string, string> = {};
          const categorized = car.categorized_features || car.variants?.[0]?.features?.categorized_features;
          if (categorized) {
            const cleanCategorized: Record<string, string[]> = {};
            Object.entries(categorized).forEach(([cat, feats]) => {
              if (cat.toLowerCase() !== "tag" && cat.toLowerCase() !== "tags") {
                cleanCategorized[cat] = feats;
              }
            });
            car.categorized_features = cleanCategorized;
            const allCleanFeatures = Object.values(cleanCategorized).flat();

            initialCats[carKey] = Object.keys(cleanCategorized);
            initialVisible[carKey] = allCleanFeatures;
            initialTemp[carKey] = allCleanFeatures;
            Object.entries(cleanCategorized).forEach(([cat, feats]) => {
              if (Array.isArray(feats)) {
                feats.forEach(f => { map[f] = cat; });
              }
            });
            const validBuckets = Object.entries(car.features_by_price)
              .filter(([, features]) => {
                const filtered = features.filter(f => !f.toLowerCase().startsWith("tag:"));
                return filtered.length > 0;
              });
            if (validBuckets.length > 0) {
              initialBuckets[carKey] = validBuckets[0][0];
            }
          }
          featToCatMap[carKey] = map;
        });
        setFeatureToCategory(featToCatMap);
        setSelectedCategories(initialCats);
        setVisibleFeatures(initialVisible);
        setTempFeatures(initialTemp);
        setSelectedBuckets(initialBuckets);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };
  const fallbackExportToExcel = () => {
    if (!featuresData) return;
    const workbook = XLSX.utils.book_new();
    const rows: any[] = [];
    const merges: any[] = [];
    rows.push([{
      v: `Car Feature Bucket Analysis: ${selectedSegment}`,
      s: {
        font: { bold: true, size: 16, color: { rgb: "1E3A8A" } },
        alignment: { horizontal: "left", vertical: "center" }
      }
    }]);
    rows.push([]);
    const headerStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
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
      font: { sz: 10 },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        top: { style: "thin", color: { rgb: "E2E8F0" } },
        bottom: { style: "thin", color: { rgb: "E2E8F0" } },
        left: { style: "thin", color: { rgb: "E2E8F0" } },
        right: { style: "thin", color: { rgb: "E2E8F0" } }
      }
    };
    const carHeaderStyle = {
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 12 },
      fill: { fgColor: { rgb: "1E3A8A" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } }
      }
    };
    const bucketStyle = {
      ...cellStyle,
      font: { bold: true, color: { rgb: "1E40AF" } },
      fill: { fgColor: { rgb: "EFF6FF" } }
    };
    const tableHeader = ["Price Bucket", "Category", "Feature Name"];
    featuresData.data.forEach((car) => {
      const oem = (car.company && car.company[0]) || "unknown";
      const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
      rows.push([{
        v: `${oem} ${car.car_model}`.toUpperCase(),
        s: carHeaderStyle
      }, { v: "", s: carHeaderStyle }, { v: "", s: carHeaderStyle }]);
      merges.push({ s: { r: rows.length - 1, c: 0 }, e: { r: rows.length - 1, c: 2 } });
      rows.push(tableHeader.map(h => ({ v: h, s: headerStyle })));
      Object.entries(car.features_by_price).forEach(([bucket, features]) => {
        let filteredFeatures = features.filter(f => !f.toLowerCase().startsWith("tag:"));
        if (visibleFeatures[carKey]) {
          const allowed = new Set(visibleFeatures[carKey]);
          filteredFeatures = filteredFeatures.filter(f => allowed.has(f));
        }
        if (filterType === 'features') {
          filteredFeatures = filteredFeatures.filter(f => !f.includes(':'));
        } else if (filterType === 'specs') {
          filteredFeatures = filteredFeatures.filter(f => f.includes(':'));
        }

        if (filteredFeatures.length === 0) return;
        const sorted = [...filteredFeatures].sort((a, b) => {
          const catA = featureToCategory[carKey]?.[a] || "Other";
          const catB = featureToCategory[carKey]?.[b] || "Other";
          if (catA !== catB) return catA.localeCompare(catB);
          return a.localeCompare(b);
        });
        const startRow = rows.length;
        sorted.forEach((f) => {
          rows.push([
            { v: bucket, s: bucketStyle },
            { v: featureToCategory[carKey]?.[f] || "Other", s: cellStyle },
            { v: f, s: { ...cellStyle, alignment: { horizontal: "left", vertical: "center", wrapText: true } } }
          ]);
        });
        if (sorted.length > 1) {
          merges.push({
            s: { r: startRow, c: 0 },
            e: { r: rows.length - 1, c: 0 }
          });
        }
      });
      rows.push([]);
      rows.push([]);
    });
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!merges"] = merges;

    worksheet["!cols"] = [
      { wch: 15 },
      { wch: 30 },
      { wch: 50 }
    ];
    XLSX.utils.book_append_sheet(workbook, worksheet, "Feature Buckets");
    XLSX.writeFile(workbook, `Car_Feature_Bucket_${selectedSegment}.xlsx`);
  };

  const exportToExcel = async () => {
    if (!featuresData || !featuresData.data || featuresData.data.length === 0) return;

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

      const extractBucketStartPrice = (bucketStr: string): number => {
        const match = bucketStr.match(/(\d+(\.\d+)?)/);
        return match ? parseFloat(match[1]) : 0;
      };

      // 1. Calculate max valid buckets across all cars to determine header width
      let maxCarBucketsCount = 5;
      featuresData.data.forEach((car) => {
        const oem = (car.company && car.company[0]) || "Unknown";
        const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
        const count = Object.entries(car.features_by_price || {}).filter(([_, raw]) => {
          let filtered = (raw || []).filter(f => !f.toLowerCase().startsWith("tag:"));
          if (visibleFeatures[carKey]) {
            const allowed = new Set(visibleFeatures[carKey]);
            filtered = filtered.filter(f => allowed.has(f));
          }
          if (filterType === 'features') filtered = filtered.filter(f => !f.includes(':'));
          else if (filterType === 'specs') filtered = filtered.filter(f => f.includes(':'));
          return filtered.length > 0;
        }).length;
        if (count > maxCarBucketsCount) {
          maxCarBucketsCount = count;
        }
      });

      // Total columns for the document header
      const totalCols = Math.max(maxCarBucketsCount + 1, 6);
      const endColLetter = numToColLetter(totalCols);

      const wb = new ExcelJS.Workbook();
      wb.creator = "Tata Motors Digital & AI Labs";
      wb.created = new Date();

      const ws = wb.addWorksheet("Feature Buckets", {
        views: [{ showGridLines: true }]
      });

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };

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
      // Column A for labels, and B:endCol for values
      ws.getRow(4).height = 22;
      styleRange(1, 4, totalCols, 4, 'FFEFF6FF', thinBorder);
      const cellA4 = ws.getCell('A4');
      cellA4.value = "Target Segment:";
      cellA4.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E40AF" } };
      cellA4.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B4:${endColLetter}4`);
      const cellB4 = ws.getCell('B4');
      cellB4.value = `  ${selectedSegment || "Segment"}`;
      cellB4.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
      cellB4.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(5).height = 22;
      styleRange(1, 5, totalCols, 5, 'FFF8FAFC', thinBorder);
      const cellA5 = ws.getCell('A5');
      cellA5.value = "Scope & Mode:";
      cellA5.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA5.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B5:${endColLetter}5`);
      const cellB5 = ws.getCell('B5');
      cellB5.value = `  Scope: Price Bucket Feature Analysis Matrix    |    Mode: ${vehicleType}    |    Vehicles Analyzed: ${featuresData.data.length}`;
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
      cellB6.value = `  Exploring competitive feature distribution across price buckets • Generated on ${nowStr}`;
      cellB6.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: "FF475569" } };
      cellB6.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 7: Spacer ──────────────────────────────────────────────────────
      ws.getRow(7).height = 12;

      // ── Row 8 onwards: Cars (Only Car's Own Active Buckets, with blank row after each car) ──
      let curR = 8;

      // Sort cars with Tata first
      const sortedCars = [...featuresData.data].sort((a, b) => {
        const aIsTata = ((a.company && a.company[0]) || "").toLowerCase().includes('tata') ? 0 : 1;
        const bIsTata = ((b.company && b.company[0]) || "").toLowerCase().includes('tata') ? 0 : 1;
        return aIsTata - bIsTata;
      });

      sortedCars.forEach((car) => {
        const oem = (car.company && car.company[0]) || "Unknown";
        const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
        const isTata = oem.toLowerCase().includes('tata');
        const carTitleText = isTata ? `★ ${oem.toUpperCase()} ${car.car_model.toUpperCase()}` : `${oem.toUpperCase()} ${car.car_model.toUpperCase()}`;

        // Get ONLY the valid buckets that this car actually offers (no "Not Offered" columns!)
        const validCarBuckets = Object.entries(car.features_by_price || {})
          .map(([bucket, rawFeatures]) => {
            let filtered = (rawFeatures || []).filter(f => !f.toLowerCase().startsWith("tag:"));
            if (visibleFeatures[carKey]) {
              const allowed = new Set(visibleFeatures[carKey]);
              filtered = filtered.filter(f => allowed.has(f));
            }
            if (filterType === 'features') {
              filtered = filtered.filter(f => !f.includes(':'));
            } else if (filterType === 'specs') {
              filtered = filtered.filter(f => f.includes(':'));
            }

            const sorted = [...filtered].sort((a, b) => {
              const catA = featureToCategory[carKey]?.[a] || "Other";
              const catB = featureToCategory[carKey]?.[b] || "Other";
              if (catA !== catB) return catA.localeCompare(catB);
              return a.localeCompare(b);
            });

            return { bucket, features: sorted };
          })
          .filter(({ features }) => features.length > 0)
          .sort((a, b) => extractBucketStartPrice(a.bucket) - extractBucketStartPrice(b.bucket));

        // If car has no features matching current filters, skip it
        if (validCarBuckets.length === 0) return;

        // Calculate max rows needed for this car's buckets
        const maxRowsForCar = Math.max(...validCarBuckets.map(b => b.features.length), 1);
        const carCols = Math.max(validCarBuckets.length + 1, totalCols);

        // 1. Car Title Banner
        ws.getRow(curR).height = 24;
        ws.mergeCells(curR, 1, curR, carCols);
        styleRange(1, curR, carCols, curR, isTata ? 'FFEFF6FF' : 'FFF1F5F9', thinBorder);
        const carTitleCell = ws.getCell(curR, 1);
        carTitleCell.value = `  ${carTitleText}`;
        carTitleCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF1E3A8A" } };
        carTitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
        curR++;

        // 2. Bucket Header Row (ONLY this car's own buckets!)
        ws.getRow(curR).height = 28;
        const idxHeader = ws.getCell(curR, 1);
        idxHeader.value = "#";
        idxHeader.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        idxHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FF1E293B" } };
        idxHeader.alignment = { vertical: 'middle', horizontal: 'center' };
        idxHeader.border = thinBorder;

        validCarBuckets.forEach(({ bucket, features }, bIdx) => {
          const col = bIdx + 2;
          const bucketCell = ws.getCell(curR, col);
          bucketCell.value = `${bucket}\n(${features.length} Features)`;
          bucketCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
          bucketCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FF1E40AF" : "FF1E3A8A" } };
          bucketCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
          bucketCell.border = thinBorder;
        });
        curR++;

        // 3. Feature Rows under Buckets
        for (let r = 0; r < maxRowsForCar; r++) {
          const rowNum = curR;
          ws.getRow(rowNum).height = 30;

          // Index Column (#)
          const idxCell = ws.getCell(rowNum, 1);
          idxCell.value = r + 1;
          idxCell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF64748B" } };
          idxCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FFF8FAFC" } };
          idxCell.alignment = { vertical: 'middle', horizontal: 'center' };
          idxCell.border = thinBorder;

          // Feature Cells across this car's buckets
          validCarBuckets.forEach(({ features }, bIdx) => {
            const col = bIdx + 2;
            const cell = ws.getCell(rowNum, col);

            if (r < features.length) {
              const f = features[r];
              const cat = featureToCategory[carKey]?.[f] || "Other";
              const catColor = DIM_COLORS[cat] || '#1F2937';

              cell.value = `${f}\n[${cat}]`;
              cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FF1E293B" } };
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toTintArgb(catColor, 0.92) } };
              cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
              cell.border = thinBorder;
            } else {
              // Empty cell within this bucket's column
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: "FFFFFFFF" } };
              cell.border = thinBorder;
            }
          });

          curR++;
        }

        // 4. Blank row after car is complete
        ws.getRow(curR).height = 16;
        curR++;
      });

      // ── Footer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 20;
      ws.mergeCells(curR, 1, curR, totalCols);
      styleRange(1, curR, totalCols, curR, 'FFF1F5F9', thinBorder);
      const footerCell = ws.getCell(curR, 1);
      footerCell.value = "CONFIDENTIAL — TATA MOTORS DIGITAL & AI LABS • COMPETITIVE BENCHMARKING REPORT • FOR INTERNAL LEADERSHIP REVIEW ONLY";
      footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF64748B" } };
      footerCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Set column widths
      ws.getColumn(1).width = 16;
      for (let c = 2; c <= totalCols; c++) {
        ws.getColumn(c).width = 28;
      }

      // Download file
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const segClean = (selectedSegment || "Segment").replace(/[^a-zA-Z0-9_-]/g, "_");
      a.download = `Tata_Motors_Feature_Price_Bucket_${segClean}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ExcelJS export failed, falling back to XLSX:", err);
      fallbackExportToExcel();
    }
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
    const bucketSum = Object.values(car.features_by_price || {}).reduce(
      (sum, features) => {
        const filtered = (features || []).filter(f => !f.toLowerCase().startsWith("tag:"));
        return sum + filtered.length;
      },
      0
    );

    if (bucketSum > 0) return bucketSum;
    if (car.categorized_features) {
      return Object.values(car.categorized_features).reduce(
        (sum, features) => {
          const filtered = (features || []).filter(f => !f.toLowerCase().startsWith("tag:"));
          return sum + filtered.length;
        },
        0
      );
    }
    return 0;
  };

  const toggleCar = (carKey: string) => {
    if (expandedCarKey === carKey) {
      setExpandedCarKey(null);
      setFeatureSearch("");
    } else {
      setExpandedCarKey(carKey);
      setFeatureSearch("");
    }
  };
  const getFilteredFeatures = (features: string[], carKey: string, getCat: (f: string) => string, applySearch: boolean = true) => {
    let filtered = features.filter(f => !f.toLowerCase().startsWith("tag:"));
    if (visibleFeatures[carKey]) {
      const allowed = new Set(visibleFeatures[carKey]);
      filtered = filtered.filter(f => allowed.has(f));
    }
    if (filterType === 'features') {
      filtered = filtered.filter(f => !f.includes(':'));
    } else if (filterType === 'specs') {
      filtered = filtered.filter(f => f.includes(':'));
    }
    if (applySearch && featureSearch.trim()) {
      filtered = filtered.filter((f) =>
        f.toLowerCase().includes(featureSearch.toLowerCase())
      );
    }
    return [...filtered].sort((a, b) => {
      const catA = getCat(a);
      const catB = getCat(b);
      if (catA !== catB) return catA.localeCompare(catB);
      return a.localeCompare(b);
    });
  };
  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <BarChart2 className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Car Feature Comparison</h2>
      </div>
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[12px] p-3 mb-4 flex gap-2 flex-wrap items-end">
        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <Layers className="text-[14px] text-blue-600" />
            Select Segment
          </label>
          <select
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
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
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[90px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(37,99,235,0.2)] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
          onClick={fetchFeatures}
          disabled={loading}
        >
          <LucideSearch className="text-[14px] transition-transform duration-300 hover:scale-110" />
          Analyze Cars
        </button>
        {featuresData && !loading && (
          <button
            className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[90px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(22,163,74,0.3)] group"
            onClick={exportToExcel}
          >
            <FileSpreadsheet className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
            Export to Excel
          </button>
        )}
      </div>
      {loading && <Spinner message="Analyzing features across price ranges..." />}
      {featuresData && !loading && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            {featuresData.data.map((car) => {
              const oem = (car.company && car.company[0]) || "unknown";
              const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
              const isExpanded = expandedCarKey === carKey;
              const totalFeatures = getTotalFeatures(car);

              const validBuckets = Object.entries(car.features_by_price)
                .map(([bucket, features]) => ({
                  bucket,
                  features,
                  filteredFeatures: getFilteredFeatures(features, carKey, (f) => featureToCategory[carKey]?.[f] || "Other", false)
                }))
                .filter(({ filteredFeatures }) => filteredFeatures.length > 0);

              const activeBucket = (selectedBuckets[carKey] && validBuckets.some(b => b.bucket === selectedBuckets[carKey]))
                ? selectedBuckets[carKey]
                : (validBuckets.length > 0 ? validBuckets[0].bucket : undefined);

              const filteredFeaturesInActiveBucket = activeBucket
                ? getFilteredFeatures(car.features_by_price[activeBucket] || [], carKey, (f) => featureToCategory[carKey]?.[f] || "Other")
                : [];
              return (
                <div
                  key={carKey}
                  className={`bg-white rounded-[10px] transition-all duration-300 hover:-translate-y-[1.5px] hover:shadow-[0_6px_18px_rgba(0,0,0,0.12)] relative ${isExpanded ? "shadow-[0_4px_12px_rgba(37,99,235,0.15)] border border-blue-600 z-10" : "overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.08)]"}`}
                >
                  {/* Header */}
                  <div
                    className={`flex items-center justify-between p-[10px_14px] cursor-pointer select-none transition-all duration-300 gap-2 bg-gradient-to-br from-white to-[#f8fafc] hover:from-[#f0f9ff] hover:to-[#e0f2fe] ${isExpanded ? 'rounded-t-[10px]' : ''}`}
                    onClick={() => {
                      toggleCar(carKey);
                      setOpenDropdown(prev => ({ ...prev, [carKey]: null }));
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`flex items-center justify-center w-6 h-6 rounded-[7px] text-[11px] transition-all duration-300 ${isExpanded ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white rotate-90" : "bg-[#eff6ff] text-blue-600"}`}>
                        <ChevronRight />
                      </span>
                      {React.createElement(getOemIcon(oem, car.car_model), { className: "text-[18px] text-blue-600 flex-shrink-0" })}
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <h3 className="text-[13px] font-bold text-[#1f2937] m-0">{car.car_model}</h3>
                        <span className="text-[10px] text-[#64748b] font-medium">{car.company.join(", ")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isExpanded && (
                        <div className="flex items-center gap-2 mr-2" onClick={(e) => e.stopPropagation()}>
                          {/* Dual Filter Dropdowns */}
                          <div className="flex items-center gap-1.5">
                            <div className="relative">
                              <button
                                className={`flex items-center gap-1 p-[4px_8px] border rounded-[6px] text-[11px] font-medium cursor-pointer transition-all ${openDropdown[carKey] === 'category'
                                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                                  }`}
                                onClick={() => {
                                  toggleDropdown(carKey, 'category');
                                  setCatSearch("");
                                }}
                              >
                                <span>Category: {(selectedCategories[carKey] || []).length === Object.keys(car.categorized_features || {}).length ? "All" : (selectedCategories[carKey] || []).length}</span>
                                {openDropdown[carKey] === 'category' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                              {openDropdown[carKey] === 'category' && (
                                <div className="absolute right-0 top-full mt-1 w-[260px] bg-white rounded-[8px] shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                  <div className="p-2 bg-gray-50 border-b border-gray-200">
                                    <div className="relative mb-2">
                                      <LucideSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]" />
                                      <input
                                        type="text"
                                        placeholder="Search categories..."
                                        className="w-full pl-7 pr-2 py-1 bg-white border border-gray-300 rounded-[4px] text-[11px] outline-none focus:border-blue-500"
                                        value={catSearch}
                                        onChange={(e) => setCatSearch(e.target.value)}
                                      />
                                    </div>
                                    <div className="flex gap-1.5">
                                      <button
                                        className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                        onClick={() => {
                                          const allCats = Object.keys(car.categorized_features || {});
                                          setSelectedCategories(prev => ({ ...prev, [carKey]: allCats }));
                                        }}
                                      >
                                        Select all
                                      </button>
                                      <button
                                        className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                        onClick={() => setSelectedCategories(prev => ({ ...prev, [carKey]: [] }))}
                                      >
                                        Deselect all
                                      </button>
                                    </div>
                                  </div>
                                  <div className="p-1.5 max-h-[200px] overflow-y-auto">
                                    <div className="flex flex-col">
                                      {Object.keys(car.categorized_features || {})
                                        .sort()
                                        .filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase()))
                                        .map(cat => (
                                          <label key={cat} className="flex items-center gap-1.5 p-1.5 rounded-[4px] hover:bg-gray-50 cursor-pointer group">
                                            <input
                                              type="checkbox"
                                              className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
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
                                              className="text-[11px] font-bold transition-colors"
                                              style={{ color: DIM_COLORS[cat] || '#374151' }}
                                            >
                                              {cat}
                                            </span>
                                          </label>
                                        ))}
                                    </div>
                                  </div>
                                  <div className="p-2 bg-gray-50 border-t border-gray-200">
                                    <button
                                      className="w-full py-1.5 bg-blue-600 text-white rounded-[4px] text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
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
                                className={`flex items-center gap-1 p-[4px_8px] border rounded-[6px] text-[11px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${openDropdown[carKey] === 'features'
                                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                                  }`}
                                onClick={() => {
                                  toggleDropdown(carKey, 'features');
                                  setFilterSearch("");
                                }}
                                disabled={(selectedCategories[carKey] || []).length === 0}
                              >
                                <span>Features / Specs : {(!visibleFeatures[carKey] || (visibleFeatures[carKey].length === Object.values(car.categorized_features || {}).flat().length)) ? "All" : visibleFeatures[carKey].length}</span>
                                {openDropdown[carKey] === 'features' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                              {openDropdown[carKey] === 'features' && (
                                <div className="absolute right-0 top-full mt-1 w-[260px] bg-white rounded-[8px] shadow-lg z-[9999] border border-gray-300 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                  <div className="p-2 bg-gray-50 border-b border-gray-200">
                                    <div className="relative mb-2">
                                      <LucideSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]" />
                                      <input
                                        type="text"
                                        placeholder="Search features..."
                                        className="w-full pl-7 pr-2 py-1 bg-white border border-blue-500 rounded-[4px] text-[11px] outline-none focus:border-blue-500"
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                      />
                                    </div>
                                    <div className="flex gap-1.5">
                                      <button
                                        className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                        onClick={() => {
                                          const currentCats = selectedCategories[carKey] || [];
                                          const feats = currentCats.flatMap(cat => car.categorized_features?.[cat] || []);
                                          setTempFeatures(prev => ({ ...prev, [carKey]: [...new Set([...(prev[carKey] || []), ...feats])] }));
                                        }}
                                      >
                                        Select all
                                      </button>
                                      <button
                                        className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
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
                                  <div className="p-1.5 max-h-[200px] overflow-y-auto">
                                    <div className="flex flex-col gap-0.5">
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
                                                  className="text-[9px] font-bold uppercase tracking-wider mt-1.5 mb-0.5 px-1.5 border-l-2 py-0.5"
                                                  style={{ color: DIM_COLORS[item.category] || '#3b82f6', borderColor: DIM_COLORS[item.category] || '#3b82f6', backgroundColor: getCatColor(item.category, 0.05) }}
                                                >
                                                  {item.category}
                                                </div>
                                              )}
                                              <label className="flex items-center gap-1.5 p-1 rounded-[4px] hover:bg-gray-50 cursor-pointer">
                                                <input
                                                  type="checkbox"
                                                  className="w-3 h-3 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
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
                                                <span className="text-[11px] text-gray-700">{item.feature}</span>
                                              </label>
                                            </React.Fragment>
                                          );
                                        })}
                                    </div>
                                  </div>
                                  <div className="p-2 bg-gray-50 border-t border-gray-200 flex flex-col gap-1.5">
                                    <button
                                      className="w-full py-1.5 bg-blue-600 text-white rounded-[4px] text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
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
                          <div className="flex items-center gap-2 bg-blue-50/50 p-[4px_8px] rounded-[6px] border border-blue-100 shadow-sm">
                            <label className={`flex items-center gap-1 text-[9px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'specs' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                              <Star className="w-3 h-3" />
                              <input
                                type="checkbox"
                                checked={filterType === 'features'}
                                onChange={() => setFilterType(filterType === 'features' ? null : 'features')}
                                disabled={filterType === 'specs'}
                                className="w-3 h-3 rounded border-blue-400 text-blue-600 cursor-pointer"
                              />
                              Features
                            </label>
                            <div className="w-[1px] h-2.5 bg-blue-200" />
                            <label className={`flex items-center gap-1 text-[9px] font-bold cursor-pointer transition-all duration-200 ${filterType === 'features' ? 'opacity-30 grayscale cursor-not-allowed' : 'opacity-100 text-blue-800'}`}>
                              <Settings className="w-3 h-3" />
                              <input
                                type="checkbox"
                                checked={filterType === 'specs'}
                                onChange={() => setFilterType(filterType === 'specs' ? null : 'specs')}
                                disabled={filterType === 'features'}
                                className="w-3 h-3 rounded border-blue-400 text-blue-600 cursor-pointer"
                              />
                              Specs
                            </label>
                          </div>
                        </div>
                      )}
                      {/* Total Count Badge */}
                      <div className="flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-[7px] p-[4px_8px] min-w-[32px] transition-transform duration-300 hover:scale-105">
                        <strong className="text-[12px] line-height-[1.1]">{totalFeatures}</strong>
                        <small className="text-[7px] uppercase tracking-[0.5px] opacity-90">total</small>
                      </div>
                    </div>
                  </div>
                  {/* Expanded Content Area */}
                  {isExpanded && (
                    <div className="border-t border-[#e2e8f0] p-[10px_14px_14px] animate-slideDown bg-white rounded-b-[10px]">
                      {/* Price Buckets */}
                      <div className="flex flex-col gap-2 mb-3">
                        <div className="flex gap-1.5 w-full overflow-x-auto pb-1 custom-scrollbar">
                          {validBuckets.length === 0 ? (
                            <div className="flex items-center gap-2 p-2 bg-red-50 text-red-500 rounded-[8px] w-full text-[11px] font-medium border border-red-100">
                              <XCircle className="w-4 h-4 opacity-80" />
                              No features match the selected filters for this car.
                            </div>
                          ) : (
                            validBuckets.map(({ bucket, filteredFeatures }) => {
                              const colors = bucketColors[bucket] || { bg: "#f1f5f9", border: "#94a3b8", text: "#475569" };
                              const isActive = activeBucket === bucket;
                              return (
                                <button
                                  key={bucket}
                                  className="flex items-center gap-1 p-[5px_10px] rounded-[7px] border cursor-pointer text-[10px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] hover:shadow-[0_2px_6px_rgba(0,0,0,0.15)] flex-shrink-0"
                                  onClick={() => {
                                    setSelectedBuckets(prev => ({ ...prev, [carKey]: bucket }));
                                    setFeatureSearch("");
                                  }}
                                  style={isActive ? { background: colors.border, color: "#fff", borderColor: colors.border } : { background: colors.bg, color: colors.text, borderColor: colors.border }}
                                >
                                  <span className="font-bold">{bucket}</span>
                                  <span className={`inline-flex items-center justify-center min-w-[14px] h-4 rounded-[7px] text-[8px] font-bold ${isActive ? 'bg-white/30 text-white' : 'bg-black/10 text-inherit'}`}>{filteredFeatures.length}</span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                      {/* Search Input */}
                      {activeBucket && (filteredFeaturesInActiveBucket.length > 5 || featureSearch.trim().length > 0) && (
                        <div className="flex items-center gap-1.5 bg-white border border-blue-600 shadow-[0_0_0_2px_rgba(37,99,235,0.1)] -translate-y-[0.5px] rounded-[7px] p-[5px_8px] mb-2 transition-all duration-300">
                          <LucideSearch className="text-[#94a3b8] text-[11px] flex-shrink-0" />
                          <input
                            type="text"
                            placeholder="Search features..."
                            value={featureSearch}
                            onChange={(e) => setFeatureSearch(e.target.value)}
                            className="border-none outline-none bg-transparent flex-1 text-[10px] text-[#1f2937] placeholder-[#94a3b8]"
                          />
                          {featureSearch && (
                            <button className="bg-none border-none text-[#94a3b8] cursor-pointer text-[11px] p-0.5 flex transition-all duration-200 rounded-[4px] hover:text-[#ef4444] hover:scale-110" onClick={() => setFeatureSearch("")}>
                              <XCircle />
                            </button>
                          )}
                        </div>
                      )}
                      {/* Features Display */}
                      {activeBucket && (
                        <div className="min-height-[30px]">
                          {filteredFeaturesInActiveBucket.length > 0 ? (
                            <div className="max-h-[250px] overflow-y-auto pr-1 custom-scrollbar">
                              <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-1.5 animate-fadeInUp">
                                {filteredFeaturesInActiveBucket.map((f, j) => {
                                  const cat = (featureToCategory[carKey]?.[f] || "Other");
                                  const catBg = getCatColor(cat, 0.12);
                                  const catBorder = getCatColor(cat, 0.4);
                                  return (
                                    <span
                                      key={j}
                                      className="inline-flex items-center gap-1.5 p-[5px_8px] bg-white border rounded-[8px] text-[10px] font-medium text-[#1f2937] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] cursor-default hover:-translate-y-[1px] hover:scale-[1.01] hover:shadow-[0_2px_6px_rgba(0,0,0,0.1)] hover:border-blue-300 whitespace-nowrap overflow-hidden text-ellipsis group"
                                      style={{ borderColor: (bucketColors[activeBucket] || { border: "#94a3b8" }).border }}
                                      title={`${f} (${cat})`}
                                    >
                                      <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-1">
                                          {f.includes(":") ? (
                                            <Settings className="w-3 h-3 flex-shrink-0 opacity-70" style={{ color: (bucketColors[activeBucket] || { border: "#94a3b8" }).border }} />
                                          ) : (
                                            <Star className="w-3 h-3 flex-shrink-0" style={{ color: (bucketColors[activeBucket] || { border: "#94a3b8" }).border }} />
                                          )}
                                          <span className="flex-1 overflow-hidden text-ellipsis">{f}</span>
                                        </div>
                                        <div
                                          className="mt-0.5 text-[7px] uppercase font-bold px-1 py-0.5 rounded-[4px] self-start"
                                          style={{ backgroundColor: catBg, color: catBorder.replace('0.4', '1'), border: `1px solid ${catBorder}` }}
                                        >
                                          {cat}
                                        </div>
                                      </div>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-[20px_10px] bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] rounded-[8px] text-[#dc2626] animate-fadeIn">
                              <XCircle className="w-5 h-5 mb-1.5 opacity-60" />
                              <p className="m-0 text-[10px] font-semibold">{featureSearch ? `No features matching "${featureSearch}"` : "No features match the current filters"}</p>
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