import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../util';
import { SiTata } from "react-icons/si";
import { FaCheckCircle, FaTimesCircle, FaInfoCircle, FaChevronDown, FaChevronUp, FaSearch, FaFilePdf } from "react-icons/fa";
import { MdCategory } from "react-icons/md";
import { BsGrid3X3GapFill } from "react-icons/bs";
import { PiMicrosoftExcelLogoFill } from "react-icons/pi";
import * as XLSX from 'xlsx-js-style';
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

/** Extract boolean "has feature" from SOPData objects or plain boolean/string values */
const getFeatureTruth = (v: SOPData | boolean | string): boolean => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
    return (v as SOPData).hasFeature;
  }
  return !!v;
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
const getFeatureDisplayValue = (v: SOPData | boolean | string): string => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
    const sop = v as SOPData;
    if (!sop.hasFeature) return 'NO';
    if (sop.sopType === 'S') return 'Standard';
    if (sop.sopType === 'P') {
      const price = sop.sopPrice && sop.sopPrice > 0 ? ` + ${formatSOPPrice(sop.sopPrice)}` : '';
      return `Standard${price}`;
    }
    if (sop.sopType === 'O') {
      const price = sop.sopPrice && sop.sopPrice > 0 ? ` + ${formatSOPPrice(sop.sopPrice)}` : '';
      return `Optional${price}`;
    }
    return 'YES';
  }
  if (typeof v === 'string') return v;
  return v ? 'YES' : 'NO';
};

const MarketPositioning = ({ vehicleType = "ICE" }: { vehicleType?: string }) => {
  const [oems, setOems] = useState<string[]>([]);
  const [tataModels, setTataModels] = useState<string[]>([]);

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
    try {
      const [oemRes, tataRes] = await Promise.all([
        axios.post<string[]>(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: vehicleType }),
        axios.post<string[]>(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType }),
      ]);
      setOems(oemRes.data);
      setTataModels(tataRes.data);
    } catch (err: any) {
      setError("Failed to load initial data");
    }
  };

  // --- Rival 1 helpers ---
  const getR1Models = async (oem: string) => {
    if (!oem) return [];
    const res = await axios.post<string[]>(`${BASE_URL}/oem-one-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    return res.data;
  };
  const getR1Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    const res = await axios.post<string[]>(`${BASE_URL}/oem-one-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
    return res.data;
  };

  // --- Rival 2 helpers ---
  const getR2Models = async (oem: string) => {
    if (!oem) return [];
    const res = await axios.post<string[]>(`${BASE_URL}/oem-two-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    return res.data;
  };
  const getR2Variants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    const res = await axios.post<string[]>(`${BASE_URL}/oem-two-variant`, { module: 'market', action: 'variants', oem, model, vehicle_type: vehicleType });
    return res.data;
  };

  const handleTataModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const model = e.target.value;
    setTataModel(model);
    setTataVariant("");
    setTataVariants([]);
    if (!model) return;

    const res = await axios.post<string[]>(`${BASE_URL}/tata-variant`, { module: 'market', action: 'variants', model, vehicle_type: vehicleType });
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

  const exportToExcel = () => {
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
            rowArr.push({ v: getFeatureDisplayValue(v), s: cellStyle });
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
      const tHas = getFeatureTruth(row.values[0]);
      const rHas = getFeatureTruth(row.values[1]);
      if (tHas && !rHas) tataAdvantages.push([row.category, row.feature]);
      if (!tHas && rHas) rivalAdvantages.push([row.category, row.feature]);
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
    const totalFeaturesForSelected = selectedCategories
      .flatMap(cat => categorizedFeatures[cat] || []).length;

    return (
      <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] animate-fadeInUp min-h-[600px]">
        <div className="p-4 border-b border-[#f1f5f9] flex justify-between items-center bg-gradient-to-r from-white to-[#f8fafc] flex-wrap gap-4">
          <h3 className="text-[16px] font-bold text-[#1f2937] flex items-center gap-2 m-0">
            <BsGrid3X3GapFill className="text-blue-600" />
            Comparison Table
          </h3>

          <div className="flex items-center gap-2">
            {/* Dropdown 1: Category Selection */}
            <div className="relative">
              <button
                className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all ${openDropdown === 'category'
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                onClick={() => {
                  toggleDropdown('category');
                  setCatSearch("");
                }}
              >
                {/* <MdCategory className="text-[16px]" /> */}
                <span>Category: {selectedCategories.length === categories.length ? "All" : selectedCategories.length}</span>
                {openDropdown === 'category' ? <FaChevronUp /> : <FaChevronDown />}
              </button>

              {openDropdown === 'category' && (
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
                          setSelectedCategories(categories);
                          const allFeats = result.feature_table.map(f => f.feature);
                          setTempFeatures(allFeats);
                        }}
                      >
                        Select all
                      </button>
                      <button
                        className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          setSelectedCategories([]);
                          setTempFeatures([]);
                        }}
                      >
                        Deselect all
                      </button>
                    </div>
                  </div>
                  <div className="p-2 max-h-[300px] overflow-y-auto">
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
                className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${openDropdown === 'features'
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                onClick={() => {
                  toggleDropdown('features');
                  setFilterSearch("");
                }}
                disabled={selectedCategories.length === 0}
              >
                {/* <BsGrid3X3GapFill className="text-[16px]" /> */}
                <span>Features / Specs : {visibleFeatures.length === totalFeaturesForSelected ? "All" : visibleFeatures.length}</span>
                {openDropdown === 'features' ? <FaChevronUp /> : <FaChevronDown />}
              </button>

              {openDropdown === 'features' && (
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
                          const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                          setTempFeatures(prev => [...new Set([...prev, ...feats])]);
                        }}
                      >
                        Select all
                      </button>
                      <button
                        className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        onClick={() => {
                          const featsToClear = new Set(selectedCategories.flatMap(cat => categorizedFeatures[cat] || []));
                          setTempFeatures(prev => prev.filter(f => !featsToClear.has(f)));
                        }}
                      >
                        Deselect all
                      </button>
                    </div>
                  </div>
                  <div className="p-2 max-h-[300px] overflow-y-auto">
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
                  className="bg-gradient-to-br from-red-600 to-red-700 text-white border-none p-[8px_16px] rounded-lg font-semibold text-[13px] cursor-pointer flex items-center gap-[8px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(220,38,38,0.3)] group"
                >
                  <FaFilePdf className="text-[16px] transition-transform duration-300 group-hover:scale-110" />
                  <span>Battle-Card (PDF)</span>
                </button>
                <button
                  onClick={exportToExcel}
                  className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[8px_16px] rounded-lg font-semibold text-[13px] cursor-pointer flex items-center gap-[8px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(22,163,74,0.3)] group"
                >
                  <PiMicrosoftExcelLogoFill className="text-[16px] transition-transform duration-300 group-hover:scale-110" />
                  <span>Export to Excel</span>
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full border-collapse text-[13px] min-w-[600px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] border-b-2 border-[#e2e8f0]">
                <th className="p-[14px_12px] font-bold text-[#1f2937] text-left text-[12px] uppercase tracking-[0.5px]">Feature</th>
                {scorecard.map((sc, i) => (
                  <th key={i} className="p-[14px_12px] font-bold text-[#1f2937] text-center text-[12px] uppercase tracking-[0.5px]">
                    <div className="flex flex-col items-center">
                      <span className={`inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 ${i === 0 ? 'bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af]' : 'bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569]'}`}>
                        {i === 0 ? 'Tata' : sc.oem}
                      </span>
                      <div className="text-sm font-bold">{sc.model.replace('TATA ', '')}</div>
                      <div className="text-[10px] opacity-70 font-normal">{sc.variant}</div>
                      <div className="text-[13px] text-blue-600 font-bold mt-1">
                        {sc.price_lakh ? `₹ ${sc.price_lakh} Lakhs` : 'Price N/A'}
                      </div>
                      {sc.variant_tag && (
                        <div className="mt-2">
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold uppercase tracking-tight shadow-lg ${sc.variant_tag.toLowerCase().includes('top')
                            ? "bgmi-tag-blue"
                            : "bgmi-tag-blue-static"
                            }`}>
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
              {/* {showFPP && (
                <tr className="animate-fadeIn">
                  <td className="font-semibold p-3 border-b border-[#f1f5f9] text-[#374151]">Features-per-price</td>
                  {scorecard.map((sc, i) => {
                    const maxP = Math.max(...scorecard.map(s => s.price_per_feature || 0), 1);
                    const pct = sc.price_per_feature ? Math.round((sc.price_per_feature / maxP) * 100) : 0;
                    return (
                      <td key={i} className="p-3 border-b border-[#f1f5f9] text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="w-[60px] h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                            <div
                              className={`h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)] ${i === 0 ? 'bg-gradient-to-r from-blue-600 to-blue-700' : 'bg-gradient-to-r from-slate-400 to-slate-600'}`}
                              style={{ width: `${pct}%` }}
                            ></div>
                          </div>
                          <span className="text-[10px] font-semibold text-[#6b7280]">{sc.price_per_feature ? `${sc.price_per_feature} f/L` : 'N/A'}</span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              )}
              <tr className="animate-fadeIn">
                <td className="font-semibold p-3 border-b border-[#f1f5f9] text-[#374151]">
                  Overall score
                  {showWinner && (
                    <span className="ml-2 inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px]">
                      {scorecard[scorecard.map(s => s.overall).indexOf(Math.max(...scorecard.map(s => s.overall)))].variant} wins
                    </span>
                  )}
                </td>
                {scorecard.map((sc, i) => (
                  <td key={i} className="p-3 border-b border-[#f1f5f9] text-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-[60px] h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                        <div
                          className={`h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)] ${i === 0 ? 'bg-gradient-to-r from-blue-600 to-blue-700' : 'bg-gradient-to-r from-slate-400 to-slate-600'}`}
                          style={{ width: `${sc.overall}%` }}
                        ></div>
                      </div>
                      <span className="text-[10px] font-semibold text-[#6b7280] font-bold">{sc.overall}/100</span>
                    </div>
                  </td>
                ))}
              </tr> */}
              {feature_table.reduce((acc: React.ReactNode[], row, idx, arr) => {
                const prevCat = idx > 0 ? arr[idx - 1].category : null;
                const catColor = DIM_COLORS[row.category] || '#475569';
                if (row.category !== prevCat) {
                  acc.push(
                    <tr key={`cat-${idx}`} className="font-extrabold text-[11px] uppercase tracking-[1px] border-l-4" style={{ borderLeftColor: catColor, backgroundColor: `${catColor}10` }}>
                      <td colSpan={scorecard.length + 1} className="p-[6px_16px]">
                        <div className="flex items-center gap-2" style={{ color: catColor }}>
                          <MdCategory className="text-[14px]" />
                          {row.category}
                        </div>
                      </td>
                    </tr>
                  );
                }
                acc.push(
                  <tr key={idx} className="transition-all duration-200 hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white animate-row border-l-2" style={{ borderLeftColor: catColor, backgroundColor: `${catColor}10` }}>
                    <td className="p-[6px_12px] border-b border-[#f1f5f9] font-semibold text-[#374151]">{row.feature}</td>
                    {row.values.map((v, i) => {
                      let cellBgClass = "";
                      if (highlightBenchmark && i > 0) {
                        const tataHas = getFeatureTruth(row.values[0]);
                        const rivalHas = getFeatureTruth(v);
                        if (tataHas && !rivalHas) {
                          cellBgClass = "bg-red-50 shadow-[inset_0_0_0_1px_rgba(239,68,68,0.3)]";
                        } else if (!tataHas && rivalHas) {
                          cellBgClass = "bg-green-50 shadow-[inset_0_0_0_1px_rgba(34,197,94,0.3)]";
                        }
                      }

                      return (
                        <td key={i} className={`p-[6px_12px] border-b border-[#f1f5f9] text-center transition-all duration-300 ${cellBgClass}`}>
                          {showSOP ? (
                            <div className="flex justify-center items-center">
                              {(() => {
                                let hasFeat = false;
                                let sopType = null;
                                let sopPrice = 0;
                                
                                if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
                                  hasFeat = (v as SOPData).hasFeature;
                                  sopType = (v as SOPData).sopType;
                                  sopPrice = (v as SOPData).sopPrice || 0;
                                } else {
                                  hasFeat = !!v;
                                  sopType = 'S'; // fallback if no SOPData
                                }

                                if (!hasFeat) {
                                  return (
                                    <span className="inline-block bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-0.5 rounded shadow-sm border border-gray-200">
                                      Not available
                                    </span>
                                  );
                                }

                                if (sopType === 'S') {
                                  return (
                                    <span className="inline-block bg-[#dcfce7] text-[#166534] text-[10px] font-bold px-2 py-0.5 rounded shadow-sm border border-[#bbf7d0] whitespace-nowrap">
                                      Standard
                                    </span>
                                  );
                                } else if (sopType === 'P') {
                                  const priceStr = sopPrice > 0 ? ` + ${formatSOPPrice(sopPrice)}` : '';
                                  return (
                                    <span className="inline-block bg-[#f3e8ff] text-[#6b21a8] text-[10px] font-bold px-2 py-0.5 rounded shadow-sm border border-[#e9d5ff] whitespace-nowrap">
                                      Standard{priceStr}
                                    </span>
                                  );
                                } else if (sopType === 'O') {
                                  const priceStr = sopPrice > 0 ? ` + ${formatSOPPrice(sopPrice)}` : '';
                                  return (
                                    <span className="inline-block bg-[#e0f2fe] text-[#075985] text-[10px] font-bold px-2 py-0.5 rounded shadow-sm border border-[#bae6fd] whitespace-nowrap">
                                      Optional{priceStr}
                                    </span>
                                  );
                                }
                                
                                return null;
                              })()}
                            </div>
                          ) : (
                            <div className={`inline-flex items-center justify-center p-[6px] rounded-full text-[12px] font-semibold transition-all duration-200 ${(typeof v === 'object' && v !== null && 'hasFeature' in v ? (v as SOPData).hasFeature : !!v) ? "text-[#16a34a]" : "text-[#dc2626]"}`}>
                              {(() => {
                                const isAvail = (typeof v === 'object' && v !== null && 'hasFeature' in v) ? (v as SOPData).hasFeature : !!v;
                                const textVal = (typeof v === 'string') ? v : null;
                                
                                if (textVal) {
                                  return <span className="text-[12px] font-bold text-[#1f2937] px-1">{textVal}</span>;
                                }
                                return isAvail ? (
                                  <FaCheckCircle className="text-[18px] text-[#22c55e]" />
                                ) : (
                                  <FaTimesCircle className="text-[18px] text-[#ef4444]" />
                                );
                              })()}
                            </div>
                          )}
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
      <div className="bg-white rounded-[20px] p-[24px] mb-[30px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <h3 className="text-[18px] font-bold text-[#1f2937] m-0 mb-3">Scorecard breakdown</h3>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5 mb-2">
          {scorecard.map((sc, i) => {
            const pd = priceData[i]?.price_range;
            return (
              <div key={i} className={`bg-[#f8fafc] rounded-[16px] p-[18px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${sc.is_recommended ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white' : 'border-[#e2e8f0]'}`}>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="h-7 mb-2">
                      {sc.is_recommended && (
                        <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px] shadow-sm">
                          ★ Advantage
                        </div>
                      )}
                    </div>
                    <div className="text-[12px] text-[#6b7280] mb-1 truncate">{sc.model.replace('TATA ', 'Tata ')} · {sc.oem}</div>
                    <div className="text-[16px] font-bold text-[#1f2937] mb-1 leading-tight truncate">{sc.variant}</div>
                    {sc.variant_tag && (
                      <div className="mb-2">
                        <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-extrabold uppercase tracking-tight shadow-lg ${sc.variant_tag.toLowerCase().includes('top')
                          ? "bgmi-tag-blue"
                          : "bgmi-tag-blue-static"
                          }`}>
                          {sc.variant_tag}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-[32px] font-extrabold text-[#1f2937]">{sc.overall}</span>
                      <span className="text-[12px] text-[#94a3b8] font-bold">/100</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[18px] font-extrabold text-[#1f2937] mb-1">{sc.price_lakh ? `₹ ${sc.price_lakh} Lakhs` : 'N/A'}</div>
                    <div className="text-[10px] text-[#6b7280] leading-tight font-medium">
                      {sc.feature_count} features
                      {pd && <div className="mt-0.5 opacity-80">₹ {pd.min}–{pd.max} Lakhs</div>}
                    </div>
                    {showFPP && sc.price_per_feature && (
                      <div className="text-[9px] font-bold text-[#2563eb] mt-2 bg-blue-50 px-2 py-0.5 rounded-full inline-block border border-blue-100">FPP: {sc.price_per_feature}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3 mb-4">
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
                        <div key={dim} className="flex items-center gap-3">
                          <span className="text-[10px] font-bold text-[#6b7280] w-[130px] whitespace-nowrap truncate" title={dim}>{dim}</span>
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
                    <span key={idx} className={`text-[9px] p-[4px_10px] rounded-[20px] font-semibold ${idx === 0 ? 'bg-[#e2e8f0] text-[#1f2937] border border-[#cbd5e1]' : 'bg-white text-[#6b7280] border border-[#e2e8f0]'}`}>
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
      <div className="bg-gradient-to-br from-white to-[#f8fafc] rounded-t-[20px] p-[20px_24px] flex items-center justify-between flex-wrap gap-4 shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300">
        <div className="flex items-center gap-4">
          <div className="w-[52px] h-[52px] bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] rounded-[16px] flex items-center justify-center animate-pulse">
            <SiTata className="text-[28px] text-blue-600" />
          </div>
          <div className="market-title-section">
            <h1 className="text-[22px] font-bold text-slate-800 m-0">Smart Model-to-Model Analyzer</h1>
            <p className="text-[12px] text-[#6b7280] m-0 mt-1">TATA Anchored · Cross-OEM · Union-pool scoring · ML-powered</p>
          </div>
        </div>
      </div>


      <div className="bg-white rounded-b-[20px] p-6 shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <div className="grid md:grid-cols-[1fr_auto_1fr_1fr] grid-cols-1 gap-6 items-end mb-2">
          {/* TATA */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] w-fit">TATA — fixed anchor</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Manufacturer</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f1f5f9] cursor-not-allowed transition-all duration-300 focus:outline-none opacity-80" value="TATA" disabled>
                  <option value="TATA">TATA</option>
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={tataModel} onChange={handleTataModelChange} disabled={tataModels.length === 0 || loading}>
                  <option value="">Select Tata model</option>
                  {tataModels.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={tataVariant} onChange={(e) => setTataVariant(e.target.value)} disabled={!tataModel || tataVariants.length === 0 || loading}>
                  <option value="">Select variant</option>
                  {tataVariants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="md:flex hidden justify-center text-[14px] font-bold text-[#94a3b8] pb-2">vs</div>

          {/* RIVAL 1 */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 1</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">OEM</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR1Oem(e.target.value); setR1Model(""); setR1Variant(""); setR1Variants([]);
                  if (e.target.value) setR1Models(await getR1Models(e.target.value)); else setR1Models([]);
                }}>
                  <option value="">Select</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Model} disabled={!r1Oem || r1Models.length === 0 || loading} onChange={async (e) => {
                  setR1Model(e.target.value); setR1Variant("");
                  if (e.target.value) setR1Variants(await getR1Variants(r1Oem, e.target.value)); else setR1Variants([]);
                }}>
                  <option value="">Select</option>
                  {r1Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Variant} disabled={!r1Model || r1Variants.length === 0 || loading} onChange={(e) => setR1Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r1Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* RIVAL 2 */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 2 (optional)</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">OEM</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR2Oem(e.target.value); setR2Model(""); setR2Variant(""); setR2Variants([]);
                  if (e.target.value) setR2Models(await getR2Models(e.target.value)); else setR2Models([]);
                }}>
                  <option value="">— none —</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Model} disabled={!r2Oem || (r2Oem && r2Models.length === 0) || loading} onChange={async (e) => {
                  setR2Model(e.target.value); setR2Variant("");
                  if (e.target.value) setR2Variants(await getR2Variants(r2Oem, e.target.value)); else setR2Variants([]);
                }}>
                  <option value="">Select</option>
                  {r2Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Variant} disabled={!r2Model || (r2Model && r2Variants.length === 0) || loading} onChange={(e) => setR2Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r2Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-5 border-t border-[#e2e8f0] mt-2 md:flex-row flex-col">
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={hideCommon} onChange={(e) => setHideCommon(e.target.checked)} /> Hide common
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showWinner} onChange={(e) => setShowWinner(e.target.checked)} /> Highlight winner
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showFPP} onChange={(e) => setShowFPP(e.target.checked)} /> Show FPP
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showScoreNote} onChange={(e) => setShowScoreNote(e.target.checked)} /> How scores work
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={highlightBenchmark} onChange={(e) => setHighlightBenchmark(e.target.checked)} /> Benchmark Highlights
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showSOP} onChange={(e) => setShowSOP(e.target.checked)} /> JATO S/O/P Analysis
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showDisadvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showAdvantages} onChange={(e) => setShowAdvantages(e.target.checked)} disabled={showDisadvantages} /> Advantages
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showAdvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showDisadvantages} onChange={(e) => setShowDisadvantages(e.target.checked)} disabled={showAdvantages} /> Disadvantages
          </label>

          <button
            onClick={handleCompare}
            disabled={!isReady || loading}
            className="md:ml-auto md:w-fit w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[10px_28px] rounded-[12px] font-semibold text-[14px] cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] disabled:from-[#cbd5e1] disabled:to-[#94a3b8] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            {loading ? 'Comparing...' : 'Compare →'}
          </button>
        </div>
      </div>

      {showScoreNote && (
        <div className="bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-l-4 border-blue-600 rounded-[16px] p-5 mb-2 flex gap-4 animate-slideDown">
          <FaInfoCircle className="text-[20px] text-blue-500 flex-shrink-0 animate-pulse" />
          <p className="m-0 text-[13px] text-[#475569] line-height-[1.5]">
            <strong className="text-[#1f2937]">Union-pool scoring:</strong> each variant is scored against the full set of features across <em>all</em> compared models. A feature absent from a model's listing counts as Not Available.
            <br /><strong className="text-[#1f2937]">Feature weights</strong> come from Lasso regression on price data (features that predict higher price get higher weight), blended with <strong>scarcity</strong>. Near-duplicate feature names are de-duplicated by ML clustering.
          </p>
        </div>
      )}

      {error && (
        <div className="bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] border-l-4 border-red-600 rounded-[16px] p-[14px_20px] mb-2 text-[#b91c1c] text-[14px] font-medium animate-shakeWarning">
          {error}
        </div>
      )}

      {result ? (
        <div className={`mt-2 ${loading ? 'relative opacity-60 pointer-events-none animate-[shimmer_1.5s_infinite]' : ''}`}>
          {renderScorecard()}
          {renderTable()}
        </div>
      ) : (
        <div className="text-center p-[60px_40px] bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-2 border-dashed border-[#cbd5e1] rounded-[20px] transition-all duration-300 hover:border-blue-600 hover:from-[#eff6ff] hover:to-[#dbeafe] group animate-fadeInUp mt-6">
          <div className="w-[80px] h-[80px] bg-gradient-to-br from-[#e2e8f0] to-[#cbd5e1] rounded-full flex items-center justify-center m-[0_auto_20px] transition-all duration-300 group-hover:from-blue-600 group-hover:to-blue-700 group-hover:scale-105">
            <SiTata className="text-[40px] text-[#64748b] transition-all duration-300 group-hover:text-white" />
          </div>
          <h3 className="text-[18px] font-bold text-[#1f2937] m-0 mb-2">Ready to compare</h3>
          <p className="text-[14px] text-[#6b7280] m-0">Select models and variants above, then click <strong className="text-[#1f2937]">Compare →</strong></p>
        </div>
      )}
    </div>
  );
};

export default MarketPositioning;
