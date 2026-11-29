import React, { useEffect, useState } from "react";
import axios from "axios";
import XLSX from "xlsx-js-style";
import ExcelJS from "exceljs";
import digitalAiLogo from "../../../assets/Digital-AI.png";
import {
  Search,
  CheckCircle,
  XCircle,
  BarChart2,
  ChevronDown,
  ChevronUp,
  Layers,
  IndianRupee,
  Badge,
  FileSpreadsheet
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

interface FeatureList {
  available: string[];
  not_available: string[];
  values?: Record<string, string>;
  categorized_features: Record<string, string[]>;
}

interface Variant {
  variant: string;
  price: number;
  fuel_type?: string;
  transmission?: string;
  features: FeatureList;
}

interface CarData {
  car: string;
  oem: string;
  variants: Variant[];
  categorized_features?: Record<string, string[]>;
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
  const [cars, setCars] = useState<CarData[]>([]);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [dynamicRanges, setDynamicRanges] = useState<PriceRange[]>([]);
  const [featureMap, setFeatureMap] = useState<Record<string, string[]>>({});
  const [featureToCategory, setFeatureToCategory] = useState<Record<string, Record<string, string>>>({});
  const [visibleFeatures, setVisibleFeatures] = useState<Record<string, string[]>>({});
  const [tempFeatures, setTempFeatures] = useState<Record<string, string[]>>({});
  const [selectedCategories, setSelectedCategories] = useState<Record<string, string[]>>({});
  const [tempCategories, setTempCategories] = useState<Record<string, string[]>>({});
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [catSearch, setCatSearch] = useState<string>("");
  const [segmentsLoading, setSegmentsLoading] = useState<boolean>(true);
  const [rangesLoading, setRangesLoading] = useState<boolean>(false);
  const [openDropdown, setOpenDropdown] = useState<Record<string, 'category' | 'features' | null>>({});
  const [selectedFuel, setSelectedFuel] = useState<Record<string, string>>({});
  const [selectedTransmission, setSelectedTransmission] = useState<Record<string, string>>({});

  const handleFuelChange = (carKey: string, newFuel: string, carVariants: Variant[]) => {
    setSelectedFuel(prev => ({ ...prev, [carKey]: newFuel }));

    if (!newFuel) {
      setSelectedTransmission(prev => ({ ...prev, [carKey]: "" }));
      return;
    }

    const validTrans = Array.from(
      new Set(
        carVariants
          .filter(v => (v.fuel_type || v.features?.values?.["Fuel Type"]) === newFuel)
          .map(v => v.transmission || v.features?.values?.["Transmission Type"])
          .filter((t): t is string => Boolean(t))
      )
    );

    if (validTrans.length === 1) {
      setSelectedTransmission(prev => ({ ...prev, [carKey]: validTrans[0] }));
    } else {
      setSelectedTransmission(prev => {
        const cur = prev[carKey] || "";
        return validTrans.includes(cur) ? prev : { ...prev, [carKey]: "" };
      });
    }
  };

  const handleTransmissionChange = (carKey: string, newTrans: string, carVariants: Variant[]) => {
    setSelectedTransmission(prev => ({ ...prev, [carKey]: newTrans }));

    if (!newTrans) {
      setSelectedFuel(prev => ({ ...prev, [carKey]: "" }));
      return;
    }

    const validFuels = Array.from(
      new Set(
        carVariants
          .filter(v => (v.transmission || v.features?.values?.["Transmission Type"]) === newTrans)
          .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
          .filter((f): f is string => Boolean(f))
      )
    );

    if (validFuels.length === 1) {
      setSelectedFuel(prev => ({ ...prev, [carKey]: validFuels[0] }));
    } else {
      setSelectedFuel(prev => {
        const cur = prev[carKey] || "";
        return validFuels.includes(cur) ? prev : { ...prev, [carKey]: "" };
      });
    }
  };

  useEffect(() => {
    setSegmentsLoading(true);
    setSelectedSegment("");
    setSelectedRange("");
    setCars([]);
    setSearchInfo(null);
    setDynamicRanges([]);
    setSelectedFuel({});
    setSelectedTransmission({});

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
    setOpenDropdown({});
    setSelectedCategories({});
    setTempCategories({});
    setSelectedFuel({});
    setSelectedTransmission({});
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

    axios.post<CarData[]>(`${BASE_URL}/search_by_segment_price`, {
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
        const temp: Record<string, string[]> = {};
        const cats: Record<string, string[]> = {};

        res.data.forEach((car) => {
          const key = car.car + "_" + car.oem;

          const categorized: Record<string, string[]> = {};
          car.variants.forEach(v => {
            Object.entries(v.features.categorized_features || {}).forEach(([cat, feats]) => {
              if (!categorized[cat]) categorized[cat] = [];
              feats.forEach(f => {
                if (!categorized[cat].includes(f)) {
                  categorized[cat].push(f);
                }
              });
            });
          });
          car.categorized_features = categorized;
          const sortedAllFeatures: string[] = [];
          const seen = new Set<string>();

          Object.keys(categorized)
            .sort((a, b) => a.localeCompare(b))
            .forEach(cat => {
              if (cat.toLowerCase() === "price" || cat.toLowerCase() === "tag") return;

              const catFeatures = [...categorized[cat]].sort((a, b) => a.localeCompare(b));
              catFeatures.forEach(f => {
                if (!seen.has(f)) {
                  sortedAllFeatures.push(f);
                  seen.add(f);
                }
              });
            });

          const allFeaturesRaw = [
            ...new Set(
              car.variants.flatMap(v => [
                ...v.features.available,
                ...v.features.not_available
              ])
            )
          ];

          allFeaturesRaw.sort((a, b) => a.localeCompare(b)).forEach(f => {
            if (!seen.has(f) && f.toLowerCase() !== "tag") {
              sortedAllFeatures.push(f);
              seen.add(f);
            }
          });

          const featToCat: Record<string, string> = {};
          Object.entries(categorized).forEach(([cat, feats]) => {
            feats.forEach(f => { featToCat[f] = cat; });
          });

          map[key] = sortedAllFeatures;
          temp[key] = [...sortedAllFeatures];
          cats[key] = Object.keys(categorized).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag');
          setFeatureToCategory(prev => ({ ...prev, [key]: featToCat }));
        });

        setFeatureMap(map);
        setVisibleFeatures({});
        setTempFeatures(temp);
        setSelectedCategories(cats);
        setTempCategories(cats);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  const toggleDropdown = (key: string, type: 'category' | 'features') => {
    setOpenDropdown(prev => ({
      ...prev,
      [key]: prev[key] === type ? null : type
    }));
  };

  const fallbackExportToExcel = () => {
    if (cars.length === 0) return;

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

    const wb = XLSX.utils.book_new();
    const allData: any[][] = [];
    const merges: XLSX.Range[] = [];
    const cellStyles: Record<string, any> = {};

    if (searchInfo) {
      allData.push([`Currently showing ${searchInfo.segment} in ${searchInfo.range}`]);
      const headerCellId = XLSX.utils.encode_cell({ r: 0, c: 0 });
      cellStyles[headerCellId] = {
        font: { bold: true, sz: 12, color: { rgb: "1E3A8A" } },
        alignment: { vertical: 'middle', horizontal: 'left' }
      };
      allData.push([]);
    }

    let currentRow = searchInfo ? 2 : 0;

    [...cars].sort((a, b) => {
      const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
      const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
      return aIsTata - bIsTata;
    }).forEach((car) => {
      const key = car.car + "_" + car.oem;
      const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);

      let filteredFeatures = allFeaturesRaw.filter(f => !f.toLowerCase().startsWith("tag:"));

      const getFeatureCategoryInternal = (feature: string) => {
        const selectedCats = selectedCategories[key] || [];
        if (selectedCats.length > 0) {
          for (const cat of selectedCats) {
            if ((car.categorized_features![cat] || []).includes(feature)) {
              return cat;
            }
          }
        }
        return featureToCategory[key]?.[feature] || "Other";
      };

      const allFeatures = [...filteredFeatures].sort((a, b) => {
        const catA = getFeatureCategoryInternal(a);
        const catB = getFeatureCategoryInternal(b);
        if (catA !== catB) return catA.localeCompare(catB);
        return a.localeCompare(b);
      });

      allData.push([`${car.oem} ${car.car}`.toUpperCase()]);
      const titleCellId = XLSX.utils.encode_cell({ r: currentRow, c: 0 });
      cellStyles[titleCellId] = {
        font: { bold: true, sz: 12, color: { rgb: "1E3A8A" } },
        alignment: { vertical: 'middle', horizontal: 'left' }
      };
      currentRow++;

      const categoryRow: any[] = ["Variant"];
      const featureRow: any[] = [""];

      const varHeaderId = XLSX.utils.encode_cell({ r: currentRow, c: 0 });
      cellStyles[varHeaderId] = {
        font: { bold: true, sz: 10, color: { rgb: "374151" } },
        alignment: { vertical: 'middle', horizontal: 'center' }
      };
      const emptyHeaderId = XLSX.utils.encode_cell({ r: currentRow + 1, c: 0 });
      cellStyles[emptyHeaderId] = {
        alignment: { vertical: 'middle', horizontal: 'center' }
      };

      let currentCol = 1;
      const categoryGroups: { name: string; start: number; end: number }[] = [];
      let lastCat = "";

      allFeatures.forEach((feature) => {
        const cat = getFeatureCategoryInternal(feature);
        const catColor = DIM_COLORS[cat] || '#1F2937';
        featureRow.push(feature);

        const featCellId = XLSX.utils.encode_cell({ r: currentRow + 1, c: currentCol });
        cellStyles[featCellId] = {
          font: { bold: true, sz: 9, color: { rgb: getCleanHex(catColor) } },
          fill: { fgColor: { rgb: getLightTintHex(catColor, 0.82) } },
          alignment: { vertical: 'middle', horizontal: 'center', wrapText: true }
        };

        if (cat !== lastCat) {
          categoryGroups.push({ name: cat, start: currentCol, end: currentCol });
          categoryRow.push(cat);
          lastCat = cat;
        } else {
          categoryRow.push("");
          categoryGroups[categoryGroups.length - 1].end = currentCol;
        }

        const catCellId = XLSX.utils.encode_cell({ r: currentRow, c: currentCol });
        cellStyles[catCellId] = {
          font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
          fill: { fgColor: { rgb: getCleanHex(catColor) } },
          alignment: { vertical: 'middle', horizontal: 'center' }
        };

        currentCol++;
      });

      allData.push(categoryRow);
      allData.push(featureRow);

      categoryGroups.forEach(group => {
        if (group.start !== group.end) {
          merges.push({
            s: { r: currentRow, c: group.start },
            e: { r: currentRow, c: group.end }
          });
        }
      });
      currentRow += 2;

      const allCarFuels = Array.from(
        new Set(
          car.variants
            .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
            .filter((f): f is string => Boolean(f))
        )
      ).sort();

      const allCarTransmissions = Array.from(
        new Set(
          car.variants
            .map(v => v.transmission || v.features?.values?.["Transmission Type"])
            .filter((t): t is string => Boolean(t))
        )
      ).sort();

      const rawFuel = selectedFuel[key] || "";
      const rawTrans = selectedTransmission[key] || "";
      const effectiveFuel = allCarFuels.length === 1 ? allCarFuels[0] : rawFuel;
      const effectiveTrans = allCarTransmissions.length === 1 ? allCarTransmissions[0] : rawTrans;

      const availableTransmissions = Array.from(
        new Set(
          (effectiveFuel
            ? car.variants.filter(v => (v.fuel_type || v.features?.values?.["Fuel Type"]) === effectiveFuel)
            : car.variants
          )
            .map(v => v.transmission || v.features?.values?.["Transmission Type"])
            .filter((t): t is string => Boolean(t))
        )
      ).sort();

      const availableFuels = Array.from(
        new Set(
          (effectiveTrans
            ? car.variants.filter(v => (v.transmission || v.features?.values?.["Transmission Type"]) === effectiveTrans)
            : car.variants
          )
            .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
            .filter((f): f is string => Boolean(f))
        )
      ).sort();

      const activeTrans = availableTransmissions.length === 1
        ? availableTransmissions[0]
        : (availableTransmissions.includes(effectiveTrans) ? effectiveTrans : "");

      const activeFuel = availableFuels.length === 1
        ? availableFuels[0]
        : (availableFuels.includes(effectiveFuel) ? effectiveFuel : "");

      const filteredVariants = car.variants.filter(v => {
        const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
        const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
        if (activeFuel && vFuel !== activeFuel) return false;
        if (activeTrans && vTrans !== activeTrans) return false;
        return true;
      });

      const sortedVariants = [...filteredVariants].sort((a, b) => a.price - b.price);
      sortedVariants.forEach(v => {
        const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
        const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
        const fuelTransStr = [vFuel, vTrans].filter(Boolean).join(" • ");
        const variantInfo = `${v.variant}\n(₹ ${v.price} L)${fuelTransStr ? `\n[${fuelTransStr}]` : ""}${v.features.values?.["Tag"] ? `\n[${v.features.values["Tag"]}]` : ""}`;
        const rowData: any[] = [variantInfo];

        const varCellId = XLSX.utils.encode_cell({ r: currentRow, c: 0 });
        cellStyles[varCellId] = {
          font: { bold: true, sz: 10 },
          alignment: { vertical: 'middle', horizontal: 'center', wrapText: true }
        };

        let tempColIdx = 1;
        allFeatures.forEach(feature => {
          const isAvailable = v.features.available.includes(feature);
          const val = v.features.values?.[feature];
          const displayVal = val ? val : (isAvailable ? "✔" : "✘");
          rowData.push(displayVal);

          const cat = getFeatureCategoryInternal(feature);
          const catColor = DIM_COLORS[cat] || '#1F2937';
          const valCellId = XLSX.utils.encode_cell({ r: currentRow, c: tempColIdx });

          let fontColor = "374151";
          let isValueBold = false;

          if (displayVal === "✔") {
            fontColor = "16A34A";
            isValueBold = true;
          } else if (displayVal === "✘") {
            fontColor = "DC2626";
            isValueBold = true;
          }

          cellStyles[valCellId] = {
            font: { bold: isValueBold, sz: 10, color: { rgb: fontColor } },
            fill: { fgColor: { rgb: getLightTintHex(catColor, 0.94) } },
            alignment: { vertical: 'middle', horizontal: 'center' }
          };

          tempColIdx++;
        });

        allData.push(rowData);
        currentRow++;
      });

      allData.push([]);
      currentRow++;
    });

    const ws = XLSX.utils.aoa_to_sheet(allData);
    const borderStyle = { style: 'thin', color: { rgb: "D1D5DB" } };
    
    for (let cellId in ws) {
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
    const maxCols = Math.max(...allData.map(row => row.length));
    ws['!cols'] = [{ wch: 30 }, ...Array(maxCols - 1).fill({ wch: 15 })];

    XLSX.utils.book_append_sheet(wb, ws, "Car Comparison");
    XLSX.writeFile(wb, `Car_Comparison_${selectedSegment || 'Export'}.xlsx`);
  };

  const exportToExcel = async () => {
    if (cars.length === 0) return;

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
      const toTintArgb = (hex: string, factor = 0.9): string => 'FF' + getLightTintHex(hex, factor);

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

      const wb = new ExcelJS.Workbook();
      wb.creator = "Tata Motors Digital.AI Labs";
      wb.created = new Date();

      const ws = wb.addWorksheet("Car Comparison", {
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

      // Calculate max columns across all cars
      let maxCols = 6;
      cars.forEach((car) => {
        const key = car.car + "_" + car.oem;
        const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);
        const filteredFeatures = allFeaturesRaw.filter(f => !f.toLowerCase().startsWith("tag:"));
        const colsForThisCar = filteredFeatures.length + 1;
        if (colsForThisCar > maxCols) {
          maxCols = colsForThisCar;
        }
      });

      const endColLetter = numToColLetter(maxCols);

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
          // Width: 92px, Height: 48px fits nicely inside Column A (width 28).
          ws.addImage(imageId, {
            tl: {
              nativeCol: 0,
              nativeColOff: 400000,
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
      styleRange(2, 1, maxCols, 1, 'FF0F294A', thinBorder);
      const titleCell = ws.getCell('B1');
      titleCell.value = "  TATA MOTORS — DIGITAL.AI LABS";
      titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // Subtitle Banner (B2 to endColLetter 2) - Starting immediately from Column B
      ws.mergeCells(`B2:${endColLetter}2`);
      styleRange(2, 2, maxCols, 2, 'FF1E3A8A', thinBorder);
      const subtitleCell = ws.getCell('B2');
      subtitleCell.value = "  SPIRO AI SEE RISK SEIZE OPPORTUNITY | BRAND INTELLIGENCE";
      subtitleCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF93C5FD" } };
      subtitleCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 3: Spacer ──────────────────────────────────────────────────────
      ws.getRow(3).height = 10;

      // ── Rows 4-6: Context & Exploration Metadata Box ───────────────────────
      // Column A for labels, and B:endCol for values
      ws.getRow(4).height = 22;
      styleRange(1, 4, maxCols, 4, 'FFEFF6FF', thinBorder);
      const cellA4 = ws.getCell('A4');
      cellA4.value = "Target Segment:";
      cellA4.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1E40AF" } };
      cellA4.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B4:${endColLetter}4`);
      const cellB4 = ws.getCell('B4');
      const segText = searchInfo ? `${searchInfo.segment} (${searchInfo.range})` : (selectedSegment || "All Segments");
      cellB4.value = `  ${segText}`;
      cellB4.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
      cellB4.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(5).height = 22;
      styleRange(1, 5, maxCols, 5, 'FFF8FAFC', thinBorder);
      const cellA5 = ws.getCell('A5');
      cellA5.value = "Scope & Mode:";
      cellA5.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA5.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B5:${endColLetter}5`);
      const cellB5 = ws.getCell('B5');
      cellB5.value = `  Scope: Segment Feature Parity Matrix    |    Mode: ${vehicleType}    |    Vehicles Analyzed: ${cars.length}`;
      cellB5.font = { name: "Calibri", size: 10, color: { argb: "FF334155" } };
      cellB5.alignment = { vertical: 'middle', horizontal: 'left' };

      ws.getRow(6).height = 22;
      styleRange(1, 6, maxCols, 6, 'FFEFF6FF', thinBorder);
      const cellA6 = ws.getCell('A6');
      cellA6.value = "Report Context:";
      cellA6.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF334155" } };
      cellA6.alignment = { vertical: 'middle', horizontal: 'center' };

      ws.mergeCells(`B6:${endColLetter}6`);
      const cellB6 = ws.getCell('B6');
      const nowStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      cellB6.value = `  Currently exploring competitive feature parity across models in segment • Generated on ${nowStr}`;
      cellB6.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: "FF475569" } };
      cellB6.alignment = { vertical: 'middle', horizontal: 'left' };

      // ── Row 7: Spacer ──────────────────────────────────────────────────────
      ws.getRow(7).height = 12;

      // ── Row 8 onwards: Car Matrix Comparison Tables ─────────────────────────
      let curR = 8;

      const sortedCars = [...cars].sort((a, b) => {
        const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
        const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
        return aIsTata - bIsTata;
      });

      sortedCars.forEach((car) => {
        const key = car.car + "_" + car.oem;
        const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);
        let filteredFeatures = allFeaturesRaw.filter(f => !f.toLowerCase().startsWith("tag:"));

        const getFeatureCategoryInternal = (feature: string) => {
          const selectedCats = selectedCategories[key] || [];
          if (selectedCats.length > 0) {
            for (const cat of selectedCats) {
              if ((car.categorized_features![cat] || []).includes(feature)) {
                return cat;
              }
            }
          }
          return featureToCategory[key]?.[feature] || "Other";
        };

        const allFeatures = [...filteredFeatures].sort((a, b) => {
          const catA = getFeatureCategoryInternal(a);
          const catB = getFeatureCategoryInternal(b);
          if (catA !== catB) return catA.localeCompare(catB);
          return a.localeCompare(b);
        });

        const isTata = car.oem.toLowerCase().includes('tata');
        const carTitleText = isTata ? `★ ${car.oem.toUpperCase()} ${car.car.toUpperCase()}` : `${car.oem.toUpperCase()} ${car.car.toUpperCase()}`;

        // Car Title Bar
        ws.getRow(curR).height = 24;
        ws.mergeCells(curR, 1, curR, maxCols);
        styleRange(1, curR, maxCols, curR, isTata ? 'FFEFF6FF' : 'FFF1F5F9', thinBorder);
        const carTitleCell = ws.getCell(curR, 1);
        carTitleCell.value = `  ${carTitleText}`;
        carTitleCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF1E3A8A" } };
        carTitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
        curR++;

        // Header Rows: Category Row (curR) & Feature Row (curR + 1)
        ws.getRow(curR).height = 22;
        ws.getRow(curR + 1).height = 30;

        // "Variant" Cell (merged across curR and curR + 1)
        ws.mergeCells(curR, 1, curR + 1, 1);
        styleRange(1, curR, 1, curR + 1, 'FFF1F5F9', thinBorder);
        const varHeaderCell = ws.getCell(curR, 1);
        varHeaderCell.value = "Variant";
        varHeaderCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF374151" } };
        varHeaderCell.alignment = { vertical: 'middle', horizontal: 'center' };

        // Category Groups for merging category headers horizontally
        const categoryGroups: { name: string; start: number; end: number; color: string }[] = [];
        let lastCat = "";

        allFeatures.forEach((feature, fIdx) => {
          const col = fIdx + 2;
          const cat = getFeatureCategoryInternal(feature);
          const catColor = DIM_COLORS[cat] || '#1F2937';

          // Category cell
          const catCell = ws.getCell(curR, col);
          catCell.value = cat;
          catCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
          catCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toArgb(catColor) } };
          catCell.alignment = { vertical: 'middle', horizontal: 'center' };
          catCell.border = thinBorder;

          if (cat !== lastCat) {
            categoryGroups.push({ name: cat, start: col, end: col, color: catColor });
            lastCat = cat;
          } else {
            categoryGroups[categoryGroups.length - 1].end = col;
          }

          // Feature cell
          const featCell = ws.getCell(curR + 1, col);
          featCell.value = feature;
          featCell.font = { name: "Calibri", size: 9, bold: true, color: { argb: toArgb(catColor) } };
          featCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toTintArgb(catColor, 0.82) } };
          featCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
          featCell.border = thinBorder;
        });

        // Fill remaining empty columns if this car has fewer features than maxCols
        for (let col = allFeatures.length + 2; col <= maxCols; col++) {
          const emptyCat = ws.getCell(curR, col);
          emptyCat.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          emptyCat.border = thinBorder;

          const emptyFeat = ws.getCell(curR + 1, col);
          emptyFeat.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          emptyFeat.border = thinBorder;
        }

        // Merge contiguous category headers
        categoryGroups.forEach(group => {
          if (group.start !== group.end) {
            ws.mergeCells(curR, group.start, curR, group.end);
            styleRange(group.start, curR, group.end, curR, toArgb(group.color), thinBorder);
            const mCatCell = ws.getCell(curR, group.start);
            mCatCell.value = group.name;
            mCatCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
            mCatCell.alignment = { vertical: 'middle', horizontal: 'center' };
          }
        });

        curR += 2;

        // Variant Rows
        const allCarFuels = Array.from(
          new Set(
            car.variants
              .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
              .filter((f): f is string => Boolean(f))
          )
        ).sort();

        const allCarTransmissions = Array.from(
          new Set(
            car.variants
              .map(v => v.transmission || v.features?.values?.["Transmission Type"])
              .filter((t): t is string => Boolean(t))
          )
        ).sort();

        const rawFuel = selectedFuel[key] || "";
        const rawTrans = selectedTransmission[key] || "";
        const effectiveFuel = allCarFuels.length === 1 ? allCarFuels[0] : rawFuel;
        const effectiveTrans = allCarTransmissions.length === 1 ? allCarTransmissions[0] : rawTrans;

        const availableTransmissions = Array.from(
          new Set(
            (effectiveFuel
              ? car.variants.filter(v => (v.fuel_type || v.features?.values?.["Fuel Type"]) === effectiveFuel)
              : car.variants
            )
              .map(v => v.transmission || v.features?.values?.["Transmission Type"])
              .filter((t): t is string => Boolean(t))
          )
        ).sort();

        const availableFuels = Array.from(
          new Set(
            (effectiveTrans
              ? car.variants.filter(v => (v.transmission || v.features?.values?.["Transmission Type"]) === effectiveTrans)
              : car.variants
            )
              .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
              .filter((f): f is string => Boolean(f))
          )
        ).sort();

        const activeTrans = availableTransmissions.length === 1
          ? availableTransmissions[0]
          : (availableTransmissions.includes(effectiveTrans) ? effectiveTrans : "");

        const activeFuel = availableFuels.length === 1
          ? availableFuels[0]
          : (availableFuels.includes(effectiveFuel) ? effectiveFuel : "");

        const filteredVariants = car.variants.filter(v => {
          const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
          const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
          if (activeFuel && vFuel !== activeFuel) return false;
          if (activeTrans && vTrans !== activeTrans) return false;
          return true;
        });

        const sortedVariants = [...filteredVariants].sort((a, b) => a.price - b.price);

        sortedVariants.forEach(v => {
          const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
          const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
          const fuelTransStr = [vFuel, vTrans].filter(Boolean).join(" • ");
          const variantInfo = `${v.variant}\n(₹ ${v.price} L)${fuelTransStr ? `\n[${fuelTransStr}]` : ""}${v.features.values?.["Tag"] ? `\n[${v.features.values["Tag"]}]` : ""}`;

          const vRow = ws.getRow(curR);
          vRow.height = 36;

          // Variant Info Cell (Col 1)
          const c1 = vRow.getCell(1);
          c1.value = variantInfo;
          c1.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: isTata ? "FF1E40AF" : "FF1E293B" } };
          c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTata ? "FFEFF6FF" : "FFF8FAFC" } };
          c1.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
          c1.border = thinBorder;

          // Feature Values
          allFeatures.forEach((feature, fIdx) => {
            const col = fIdx + 2;
            const isAvailable = v.features.available.includes(feature);
            const val = v.features.values?.[feature];
            const displayVal = val ? val : (isAvailable ? "✔" : "✘");

            const cat = getFeatureCategoryInternal(feature);
            const catColor = DIM_COLORS[cat] || '#1F2937';

            let fontColor = "FF374151";
            let isValueBold = false;
            let fontSize = 9.5;

            if (displayVal === "✔") {
              fontColor = "FF16A34A";
              isValueBold = true;
              fontSize = 11;
            } else if (displayVal === "✘") {
              fontColor = "FFDC2626";
              isValueBold = true;
              fontSize = 10;
            }

            const fc = vRow.getCell(col);
            fc.value = displayVal;
            fc.font = { name: "Calibri", size: fontSize, bold: isValueBold, color: { argb: fontColor } };
            fc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: toTintArgb(catColor, 0.94) } };
            fc.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            fc.border = thinBorder;
          });

          // Empty cells if this car has fewer features
          for (let col = allFeatures.length + 2; col <= maxCols; col++) {
            const emptyCell = vRow.getCell(col);
            emptyCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
            emptyCell.border = thinBorder;
          }

          curR++;
        });

        // Spacer between cars
        ws.getRow(curR).height = 14;
        curR++;
      });

      // ── Footer ─────────────────────────────────────────────────────────────
      ws.getRow(curR).height = 20;
      ws.mergeCells(curR, 1, curR, maxCols);
      styleRange(1, curR, maxCols, curR, 'FFF1F5F9', thinBorder);
      const footerCell = ws.getCell(curR, 1);
      footerCell.value = "CONFIDENTIAL — TATA MOTORS DIGITAL & AI LABS • COMPETITIVE BENCHMARKING REPORT • FOR INTERNAL LEADERSHIP REVIEW ONLY";
      footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF64748B" } };
      footerCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Set column widths
      ws.getColumn(1).width = 28;
      for (let c = 2; c <= maxCols; c++) {
        ws.getColumn(c).width = 16;
      }

      // Download file
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const segClean = (searchInfo?.segment || selectedSegment || "Segment").replace(/[^a-zA-Z0-9_-]/g, "_");
      a.download = `Tata_Motors_PricePoint_${segClean}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ExcelJS export failed, falling back to XLSX:", err);
      fallbackExportToExcel();
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <BarChart2 className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Search by Segment & Price</h2>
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
                <option value="">Choose a segment</option>
                {segments.map((seg, i) => (
                  <option key={i} value={seg}>{seg}</option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[140px]">
          <label className="flex items-center gap-1 text-[12px] font-semibold text-[#555] mb-1 uppercase tracking-[0.5px]">
            <IndianRupee className="text-[14px] text-blue-600" />
            Select Price Range
          </label>
          <select
            className="w-full p-[7px_10px] text-[13px] border border-[#e0e0e0] rounded-[8px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_2px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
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
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[7px_18px] rounded-[8px] text-[13px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 min-w-[90px] justify-center hover:-translate-y-[1px] hover:shadow-[0_2px_8px_rgba(37,99,235,0.2)] group"
          onClick={fetchCars}
          disabled={loading}
        >
          <Search className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
          Search Cars
        </button>
      </div>

      {loading && <Spinner message="Finding the perfect cars for you..." />}

      {!loading && cars.length > 0 && searchInfo && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[8px_12px] rounded-[8px] mb-4 flex items-center justify-between animate-slideDown">
          <div className="flex items-center gap-3">
            <BarChart2 className="text-[18px] text-blue-600" />
            <h3 className="m-0 text-[13px] text-[#333] font-medium">
              Currently showing <span className="text-blue-600 font-bold">{searchInfo.segment}</span> in <span className="text-blue-600 font-bold">{searchInfo.range}</span>
            </h3>
          </div>
          
          <button
            className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[6px_14px] rounded-[6px] text-[11px] font-semibold cursor-pointer flex items-center gap-2 transition-all duration-300 justify-center hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(22,163,74,0.3)] group"
            onClick={exportToExcel}
          >
            <FileSpreadsheet className="text-[14px] transition-transform duration-300 group-hover:scale-110" />
            Export to Excel
          </button>
        </div>
      )}

      {!loading && searchInfo && cars.length === 0 && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-[8px] mb-4 flex items-center gap-3 animate-fadeIn">
          <BarChart2 className="text-[20px] text-amber-600" />
          <p className="text-[13px] text-amber-800 font-medium m-0">
            No vehicles found for <strong className="font-semibold text-amber-900">{searchInfo.segment}</strong> in <strong className="font-semibold text-amber-900">{searchInfo.range}</strong>.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {[...cars].sort((a, b) => {
          const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
          const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
          return aIsTata - bIsTata;
        }).map((car, carIndex) => {
          const key = car.car + "_" + car.oem;
          const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);
          const totalFeaturesForSelected = new Set(
            (selectedCategories[key] || [])
              .filter(cat => cat.toLowerCase() !== "price")
              .flatMap(cat => car.categorized_features![cat] || [])
          ).size;

          const allCarFuels = Array.from(
            new Set(
              car.variants
                .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
                .filter((f): f is string => Boolean(f))
            )
          ).sort();

          const allCarTransmissions = Array.from(
            new Set(
              car.variants
                .map(v => v.transmission || v.features?.values?.["Transmission Type"])
                .filter((t): t is string => Boolean(t))
            )
          ).sort();

          const rawFuel = selectedFuel[key] || "";
          const rawTrans = selectedTransmission[key] || "";

          const effectiveFuel = allCarFuels.length === 1 ? allCarFuels[0] : rawFuel;
          const effectiveTrans = allCarTransmissions.length === 1 ? allCarTransmissions[0] : rawTrans;

          const availableTransmissions = Array.from(
            new Set(
              (effectiveFuel
                ? car.variants.filter(v => (v.fuel_type || v.features?.values?.["Fuel Type"]) === effectiveFuel)
                : car.variants
              )
                .map(v => v.transmission || v.features?.values?.["Transmission Type"])
                .filter((t): t is string => Boolean(t))
            )
          ).sort();

          const availableFuels = Array.from(
            new Set(
              (effectiveTrans
                ? car.variants.filter(v => (v.transmission || v.features?.values?.["Transmission Type"]) === effectiveTrans)
                : car.variants
              )
                .map(v => v.fuel_type || v.features?.values?.["Fuel Type"])
                .filter((f): f is string => Boolean(f))
            )
          ).sort();

          const activeTrans = availableTransmissions.length === 1
            ? availableTransmissions[0]
            : (availableTransmissions.includes(effectiveTrans) ? effectiveTrans : "");

          const activeFuel = availableFuels.length === 1
            ? availableFuels[0]
            : (availableFuels.includes(effectiveFuel) ? effectiveFuel : "");

          const isFuelDisabled = allCarFuels.length <= 1 || (effectiveTrans !== "" && availableFuels.length <= 1);
          const isTransDisabled = allCarTransmissions.length <= 1 || (effectiveFuel !== "" && availableTransmissions.length <= 1);

          const filteredVariants = car.variants.filter(v => {
            const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
            const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
            if (activeFuel && vFuel !== activeFuel) return false;
            if (activeTrans && vTrans !== activeTrans) return false;
            return true;
          });

          const getFeatureCategory = (feature: string) => {
            const selectedCats = selectedCategories[key] || [];
            if (selectedCats.length > 0) {
              for (const cat of selectedCats) {
                if ((car.categorized_features![cat] || []).includes(feature)) {
                  return cat;
                }
              }
            }
            return featureToCategory[key]?.[feature] || "Other";
          };

          const allFeatures = [...allFeaturesRaw].sort((a, b) => {
            const catA = getFeatureCategory(a);
            const catB = getFeatureCategory(b);
            if (catA !== catB) return catA.localeCompare(catB);
            return a.localeCompare(b);
          });

          const currentOpen = openDropdown[key] || null;

          const categoryGroups: { name: string; count: number }[] = [];
          let currentCat = "";
          let currentCount = 0;

          allFeatures.forEach((feature) => {
            const cat = getFeatureCategory(feature);
            if (cat !== currentCat) {
              if (currentCat !== "") {
                categoryGroups.push({ name: currentCat, count: currentCount });
              }
              currentCat = cat;
              currentCount = 1;
            } else {
              currentCount++;
            }
          });
          if (currentCat !== "") {
            categoryGroups.push({ name: currentCat, count: currentCount });
          }

          const getCatColor = (cat: string, opacity = 0.08) => {
            const hex = DIM_COLORS[cat] || '#1f2937';
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${opacity})`;
          };

          return (
            <div key={key} className="mb-6 animate-fadeInUp" style={{ animationDelay: `${carIndex * 0.1}s` }}>
              <div className="flex justify-between items-center bg-gradient-to-br from-white to-[#f8fafc] p-3 rounded-t-[10px] border-b-2 border-blue-600 shadow-[0_1px_4px_rgba(0,0,0,0.04)] transition-all duration-300">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-blue-700 rounded-[8px] flex items-center justify-center animate-pulse">
                    {React.createElement(getOemIcon(car.oem), { className: "text-[18px] text-white" })}
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="m-0 text-[15px] font-bold flex items-baseline gap-1">
                      <span className="text-blue-600 font-extrabold">{car.oem}</span>
                      <span className="text-[#1f2937] font-semibold">{car.car}</span>
                    </h2>
                    <div className="flex gap-2">
                      <span className="flex items-center gap-1 p-[2px_6px] bg-[#f1f5f9] rounded-[12px] text-[11px] font-medium text-[#475569]">
                        {filteredVariants.length} Variants
                      </span>
                      <span className="flex items-center gap-1 p-[2px_6px] bg-[#f1f5f9] rounded-[12px] text-[11px] font-medium text-[#475569]">
                        {allFeatures.length} Features
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2">
                    {/* Fuel Filter Dropdown */}
                    <div className="relative">
                      <select
                        className="p-[6px_10px] border border-[#e2e8f0] rounded-[6px] text-[11px] font-medium bg-white text-gray-700 cursor-pointer hover:bg-gray-50 focus:outline-none focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:hover:bg-gray-100 transition-all"
                        value={isFuelDisabled ? (activeFuel || allCarFuels[0] || "") : activeFuel}
                        disabled={isFuelDisabled}
                        onChange={(e) => handleFuelChange(key, e.target.value, car.variants)}
                      >
                        {isFuelDisabled ? (
                          <option value={activeFuel || allCarFuels[0] || ""}>
                            {`Fuel: ${activeFuel || allCarFuels[0] || "N/A"}`}
                          </option>
                        ) : (
                          <>
                            <option value="">Fuel: All</option>
                            {availableFuels.map((f) => (
                              <option key={f} value={f}>
                                Fuel: {f}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>

                    {/* Transmission Filter Dropdown */}
                    <div className="relative">
                      <select
                        className="p-[6px_10px] border border-[#e2e8f0] rounded-[6px] text-[11px] font-medium bg-white text-gray-700 cursor-pointer hover:bg-gray-50 focus:outline-none focus:border-blue-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:hover:bg-gray-100 transition-all"
                        value={isTransDisabled ? (activeTrans || allCarTransmissions[0] || "") : activeTrans}
                        disabled={isTransDisabled}
                        onChange={(e) => handleTransmissionChange(key, e.target.value, car.variants)}
                      >
                        {isTransDisabled ? (
                          <option value={activeTrans || allCarTransmissions[0] || ""}>
                            {`Transmission: ${activeTrans || allCarTransmissions[0] || "N/A"}`}
                          </option>
                        ) : (
                          <>
                            <option value="">Transmission: All</option>
                            {availableTransmissions.map((t) => (
                              <option key={t} value={t}>
                                Transmission: {t}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>

                    <div className="relative">
                      <button
                        className={`flex items-center gap-1 p-[6px_10px] border rounded-[6px] text-[11px] font-medium cursor-pointer transition-all ${currentOpen === 'category'
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-[#e2e8f0] text-gray-700 hover:bg-gray-50"
                          }`}
                        onClick={() => {
                          if (currentOpen !== 'category') {
                            setTempCategories(prev => ({...prev, [key]: selectedCategories[key] || []}));
                          }
                          toggleDropdown(key, 'category');
                          setCatSearch("");
                        }}
                      >
                        <span>Category: {(selectedCategories[key] || []).length === Object.keys(car.categorized_features! || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag').length ? "All" : (selectedCategories[key] || []).length}</span>
                        {currentOpen === 'category' ? <ChevronUp className="text-[12px]" /> : <ChevronDown className="text-[12px]" />}
                      </button>

                      {currentOpen === 'category' && (
                        <div className="absolute right-0 top-full mt-1 w-[220px] bg-white rounded-[8px] shadow-lg z-[9999] border border-[#e2e8f0] overflow-hidden">
                          <div className="p-2 bg-gray-50 border-b border-[#e2e8f0]">
                            <div className="relative mb-2">
                              <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]" />
                              <input
                                type="text"
                                placeholder="Search..."
                                className="w-full pl-6 pr-2 py-1 bg-white border border-[#e2e8f0] rounded-[4px] text-[11px] outline-none focus:border-blue-500"
                                value={catSearch}
                                onChange={(e) => setCatSearch(e.target.value)}
                              />
                            </div>
                            <div className="flex gap-1">
                              <button
                                className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-[#e2e8f0] bg-white text-gray-700 hover:bg-gray-50"
                                onClick={() => {
                                  const allCats = Object.keys(car.categorized_features! || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag');
                                  setTempCategories(prev => ({ ...prev, [key]: allCats }));
                                }}
                              >
                                Select all
                              </button>
                              <button
                                className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-[#e2e8f0] bg-white text-gray-700 hover:bg-gray-50"
                                onClick={() => setTempCategories(prev => ({ ...prev, [key]: [] }))}
                              >
                                Deselect all
                              </button>
                            </div>
                          </div>
                          <div className="p-1 max-h-[200px] overflow-y-auto">
                            <div className="flex flex-col">
                              {Object.keys(car.categorized_features! || {})
                                .filter(cat => cat.toLowerCase() !== 'price' && cat.toLowerCase() !== 'tag')
                                .sort()
                                .filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase()))
                                .map(cat => (
                                  <label key={cat} className="flex items-center gap-2 p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      className="w-3 h-3 rounded border-[#e2e8f0] text-blue-600 focus:ring-blue-500"
                                      checked={(tempCategories[key] || []).includes(cat)}
                                      onChange={(e) => {
                                        const isChecked = e.target.checked;
                                        setTempCategories(prev => {
                                          const current = prev[key] || [];
                                          return { ...prev, [key]: isChecked ? [...current, cat] : current.filter(c => c !== cat) };
                                        });
                                        if (!isChecked) {
                                          const featuresToRemove = new Set(car.categorized_features![cat] || []);
                                          setTempFeatures(prev => ({
                                            ...prev,
                                            [key]: (prev[key] || []).filter(f => !featuresToRemove.has(f))
                                          }));
                                        }
                                      }}
                                    />
                                    <span className="text-[11px] font-bold" style={{ color: DIM_COLORS[cat] || '#374151' }}>
                                      {cat}
                                    </span>
                                  </label>
                                ))}
                            </div>
                          </div>
                          <div className="p-2 bg-gray-50 border-t border-[#e2e8f0]">
                            <button
                              className="w-full py-1.5 bg-blue-600 text-white rounded-[4px] text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50"
                              onClick={() => {
                                const currentCats = tempCategories[key] || [];
                                const allFeaturesInCats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                                setSelectedCategories(prev => ({ ...prev, [key]: currentCats }));
                                setVisibleFeatures(prev => ({ ...prev, [key]: allFeaturesInCats }));
                                setTempFeatures(prev => ({ ...prev, [key]: allFeaturesInCats }));
                                toggleDropdown(key, 'category');
                              }}
                              disabled={(tempCategories[key] || []).length === 0}
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <button
                        className={`flex items-center gap-1 p-[6px_10px] border rounded-[6px] text-[11px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${currentOpen === 'features'
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-[#e2e8f0] text-gray-700 hover:bg-gray-50"
                          }`}
                        onClick={() => {
                          toggleDropdown(key, 'features');
                          setFilterSearch("");
                        }}
                        disabled={(selectedCategories[key] || []).length === 0}
                      >
                        <span>Features: {(!visibleFeatures[key] || new Set(allFeaturesRaw).size === totalFeaturesForSelected) ? "All" : new Set(allFeaturesRaw).size}</span>
                        {currentOpen === 'features' ? <ChevronUp className="text-[12px]" /> : <ChevronDown className="text-[12px]" />}
                      </button>

                      {currentOpen === 'features' && (
                        <div className="absolute right-0 top-full mt-1 w-[260px] bg-white rounded-[8px] shadow-lg z-[9999] border border-[#e2e8f0] overflow-hidden">
                          <div className="p-2 bg-gray-50 border-b border-[#e2e8f0]">
                            <div className="relative mb-2">
                              <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]" />
                              <input
                                type="text"
                                placeholder="Search features..."
                                className="w-full pl-6 pr-2 py-1 bg-white border border-blue-500 rounded-[4px] text-[11px] outline-none focus:border-blue-500"
                                value={filterSearch}
                                onChange={(e) => setFilterSearch(e.target.value)}
                              />
                            </div>
                            <div className="flex gap-1">
                              <button
                                className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-[#e2e8f0] bg-white text-gray-700 hover:bg-gray-50"
                                onClick={() => {
                                  const currentCats = selectedCategories[key] || [];
                                  const feats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                                  setTempFeatures(prev => ({ ...prev, [key]: [...new Set([...(prev[key] || []), ...feats])] }));
                                }}
                              >
                                Select all
                              </button>
                              <button
                                className="flex-1 text-[10px] font-semibold py-1 rounded-[4px] border border-[#e2e8f0] bg-white text-gray-700 hover:bg-gray-50"
                                onClick={() => {
                                  const currentCats = selectedCategories[key] || [];
                                  const featsToClear = new Set(currentCats.flatMap(cat => car.categorized_features![cat] || []));
                                  setTempFeatures(prev => ({ ...prev, [key]: (prev[key] || []).filter(f => !featsToClear.has(f)) }));
                                }}
                              >
                                Deselect all
                              </button>
                            </div>
                          </div>

                          <div className="p-1 max-h-[200px] overflow-y-auto">
                            <div className="flex flex-col gap-0.5">
                              {(selectedCategories[key] || [])
                                .flatMap(cat => (car.categorized_features![cat] || []).map(f => ({ feature: f, category: cat })))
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
                                      <label className="flex items-center gap-2 p-1 rounded hover:bg-gray-50 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          className="w-3 h-3 rounded border-[#e2e8f0] text-blue-600 focus:ring-blue-500"
                                          checked={(tempFeatures[key] || []).includes(item.feature)}
                                          onChange={(e) => {
                                            const isChecked = e.target.checked;
                                            setTempFeatures(prev => {
                                              const current = prev[key] || [];
                                              return { ...prev, [key]: isChecked ? [...current, item.feature] : current.filter(f => f !== item.feature) };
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

                          <div className="p-2 bg-gray-50 border-t border-[#e2e8f0]">
                            <button
                              className="w-full py-1.5 bg-blue-600 text-white rounded-[4px] text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50"
                              onClick={() => {
                                setVisibleFeatures(prev => ({ ...prev, [key]: [...(tempFeatures[key] || [])] }));
                                toggleDropdown(key, 'features');
                              }}
                              disabled={(selectedCategories[key] || []).length === 0 || (tempFeatures[key] || []).length === 0}
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-b-[10px] shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
                <div className="overflow-x-auto overflow-y-auto max-h-[340px] relative">
                  <table className="w-full border-collapse text-[11px]">
                    <thead className="sticky top-0 z-40 bg-white">
                      <tr>
                        <th rowSpan={2} className="p-[7px_6px] border-b-2 border-[#e2e8f0] font-bold text-[#1f2937] text-center sticky left-0 bg-[#f8fafc] z-50 min-w-[90px] shadow-[2px_0_5px_rgba(0,0,0,0.03)] border-r">
                          <span>Variant</span>
                        </th>
                        {categoryGroups.map((group, idx) => {
                          const catColor = DIM_COLORS[group.name] || '#1e3a8a';
                          return (
                            <th key={idx} colSpan={group.count}
                              className="p-[4px_2px] border-b border-r border-[#e2e8f0] font-extrabold text-center uppercase tracking-[0.5px] text-[9px] last:border-r-0"
                              style={{
                                backgroundColor: getCatColor(group.name, 0.08),
                                color: catColor,
                                borderTop: `3px solid ${catColor}`
                              }}
                            >
                              {group.name}
                            </th>
                          );
                        })}
                      </tr>
                      <tr>
                        {allFeatures.map((feature, idx) => {
                          const category = getFeatureCategory(feature);
                          const clr = DIM_COLORS[category] || '#1f2937';
                          return (
                            <th key={idx}
                              className="p-[6px_4px] border-b-2 border-r border-[#e2e8f0] font-bold text-center whitespace-normal min-w-[70px] max-w-[100px] align-middle last:border-r-0"
                              style={{ backgroundColor: getCatColor(category, 0.08), color: clr, borderBottomColor: clr }}
                            >
                              <span className="text-[10px] font-semibold leading-tight inline-block w-full">{feature}</span>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVariants.length === 0 ? (
                        <tr>
                          <td
                            colSpan={allFeatures.length + 1}
                            className="p-6 text-center text-gray-500 font-medium text-[12px]"
                          >
                            No variants found matching the selected filters.
                          </td>
                        </tr>
                      ) : (
                        [...filteredVariants]
                          .sort((a, b) => a.price - b.price)
                          .map((v, j) => {
                            const vFuel = v.fuel_type || v.features?.values?.["Fuel Type"] || "";
                            const vTrans = v.transmission || v.features?.values?.["Transmission Type"] || "";
                            return (
                              <tr key={j} className="transition-all duration-200 cursor-pointer hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white group/row">
                                <td className="sticky left-0 bg-white z-5 font-semibold text-center p-[6px_8px] border-b border-[#f1f5f9] group-hover/row:bg-[#f0f9ff] whitespace-nowrap shadow-[2px_0_5px_rgba(0,0,0,0.03)] border-r">
                                  <div className="flex flex-col gap-0.5 items-center">
                                    <div className="text-[11px] font-bold text-[#1f2937] whitespace-nowrap">{v.variant}</div>
                                    <div className="flex items-center gap-0.5 text-[10px] text-blue-600 font-semibold">
                                      <IndianRupee className="w-3 h-3" />
                                      <span className="font-bold">{v.price} Lakh</span>
                                    </div>
                                    {(vFuel || vTrans) && (
                                      <div className="flex items-center justify-center gap-1 mt-0.5">
                                        {vFuel && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-tight bg-blue-50 text-blue-700 border border-blue-200">
                                            {vFuel}
                                          </span>
                                        )}
                                        {vTrans && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-tight bg-blue-50 text-blue-700 border border-blue-200">
                                            {vTrans}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {v.features.values?.["Tag"] && (
                                      <div className="mt-0.5">
                                        <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-sm bg-blue-600 text-white">
                                          {v.features.values["Tag"]}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                            {allFeatures.map((feature, idx) => {
                              const category = getFeatureCategory(feature);
                              const isAvailable = v.features.available.includes(feature);
                              return (
                                <td key={idx}
                                  className="p-[6px_4px] border-b border-r border-[#f1f5f9] text-center min-w-[70px] last:border-r-0"
                                  style={{ backgroundColor: getCatColor(category, 0.08) }}
                                >
                                  <div className={`inline-flex items-center justify-center p-[4px] rounded-full text-[11px] font-semibold transition-all duration-200 ${isAvailable
                                    ? "text-[#16a34a]"
                                    : "text-[#dc2626]"
                                    }`}>
                                    {v.features.values?.[feature] ? (
                                      <span className="text-[10px] font-bold text-[#1f2937]">{v.features.values[feature]}</span>
                                    ) : isAvailable ? (
                                      <CheckCircle className="text-[14px] text-[#22c55e]" />
                                    ) : (
                                      <XCircle className="text-[14px] text-[#ef4444]" />
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                            );
                          })
                        )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!loading && cars.length === 0 && searchInfo && (
        <div className="flex flex-col justify-center items-center text-center rounded-[10px] p-6 bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]">
          <Badge className="text-[40px] mb-3 text-blue-600" />
          <p className="text-[13px]">No cars found matching your criteria. Try different filters!</p>
        </div>
      )}
    </div>
  );
}

export default PricePoint;
