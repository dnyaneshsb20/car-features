import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaSearch, FaCar, FaCheckCircle, FaTimesCircle, FaChartLine, FaChevronDown, FaChevronUp } from "react-icons/fa";
import { MdCategory, MdCurrencyRupee, MdCompareArrows } from "react-icons/md";
import { SiTata, SiRenault, SiNissan, SiToyota, SiKia, SiMahindra, SiSkoda, SiVolkswagen, SiJeep, SiHonda, SiHyundai, SiMg, SiSuzuki, SiCitroen } from "react-icons/si";
import { BsGrid3X3GapFill } from "react-icons/bs";
import { PiMicrosoftExcelLogoFill } from "react-icons/pi";
import XLSX from 'xlsx-js-style';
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

function getOemIcon(oem: string): React.ComponentType<{ className?: string }> {
  const name = oem.toLowerCase();
  for (const key in OEM_ICONS) {
    if (name.includes(key)) return OEM_ICONS[key];
  }
  return FaCar;
}

interface FeatureList {
  available: string[];
  not_available: string[];
  values?: Record<string, string>;
  categorized_features: Record<string, string[]>;
}

interface Variant {
  variant: string;
  price: number;
  features: FeatureList;
}

interface Car {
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
  const [cars, setCars] = useState<Car[]>([]);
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

  useEffect(() => {
    setSegmentsLoading(true);
    setSelectedSegment("");
    setSelectedRange("");
    setCars([]);
    setSearchInfo(null);
    setDynamicRanges([]);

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

    axios.post<Car[]>(`${BASE_URL}/search_by_segment_price`, {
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

          // Categorize and sort features alphabetically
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

          // 1. Sort all categories alphabetically and add their features alphabetically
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

          // 2. Add any leftover features that weren't categorized, also alphabetically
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
        setLoading(false);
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

  const exportToExcel = () => {
    if (cars.length === 0) return;

    const getCleanHex = (hex: string): string => {
      return hex.replace('#', '').toUpperCase();
    };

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

    // Add Main Header
    if (searchInfo) {
      allData.push([`Currently showing ${searchInfo.segment} in ${searchInfo.range}`]);
      const headerCellId = XLSX.utils.encode_cell({ r: 0, c: 0 });
      cellStyles[headerCellId] = {
        font: { bold: true, sz: 12, color: { rgb: "1E3A8A" } },
        alignment: { vertical: 'middle', horizontal: 'left' }
      };
      allData.push([]); // Blank line
    }

    let currentRow = searchInfo ? 2 : 0;

    [...cars].sort((a, b) => {
      const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
      const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
      return aIsTata - bIsTata;
    }).forEach((car) => {
      const key = car.car + "_" + car.oem;
      const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);

      // Filter out tags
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

      // 1. Car Title Row
      allData.push([`${car.oem} ${car.car}`.toUpperCase()]);
      const titleCellId = XLSX.utils.encode_cell({ r: currentRow, c: 0 });
      cellStyles[titleCellId] = {
        font: { bold: true, sz: 12, color: { rgb: "1E3A8A" } },
        alignment: { vertical: 'middle', horizontal: 'left' }
      };
      currentRow++;

      // 2. Build Category Header Row and Feature Header Row
      const categoryRow: any[] = ["Variant"];
      const featureRow: any[] = [""];

      // Style variant headers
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

        // Style the feature header cell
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

        // Apply category fill to all category header cells in the merged group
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

      // Add merges for categories
      categoryGroups.forEach(group => {
        if (group.start !== group.end) {
          merges.push({
            s: { r: currentRow, c: group.start },
            e: { r: currentRow, c: group.end }
          });
        }
      });
      currentRow += 2;

      // 3. Add Variant Rows
      const sortedVariants = [...car.variants].sort((a, b) => a.price - b.price);
      sortedVariants.forEach(v => {
        const variantInfo = `${v.variant}\n(₹ ${v.price} L)${v.features.values?.["Tag"] ? `\n[${v.features.values["Tag"]}]` : ""}`;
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

      // 4. One line gap between tables
      allData.push([]);
      currentRow++;
    });

    const ws = XLSX.utils.aoa_to_sheet(allData);

    // Apply Styles to all cells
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

    // Find the row with the most columns to set column widths
    const maxCols = Math.max(...allData.map(row => row.length));
    ws['!cols'] = [{ wch: 30 }, ...Array(maxCols - 1).fill({ wch: 15 })];

    XLSX.utils.book_append_sheet(wb, ws, "Car Comparison");
    XLSX.writeFile(wb, `Car_Comparison_${selectedSegment || 'Export'}.xlsx`);
  };

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="flex items-center gap-3 mb-[30px] pb-[15px] border-b-3 border-blue-600">
        <FaChartLine className="text-[32px] text-blue-600" />
        <h2 className="text-[28px] text-[#333] font-bold m-0">Search by Segment & Price</h2>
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
                <option value="">Choose a segment</option>
                {segments.map((seg, i) => (
                  <option key={i} value={seg}>{seg}</option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdCurrencyRupee className="text-[18px] text-blue-600" />
            Select Price Range
          </label>
          <select
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e0e0e0]"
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
          className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[12px_28px] rounded-[12px] text-[15px] font-semibold cursor-pointer flex items-center gap-[10px] transition-all duration-300 min-w-[150px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] group"
          onClick={fetchCars}
          disabled={loading}
        >
          <FaSearch className="text-[18px] transition-transform duration-300 group-hover:scale-110" />
          Search Cars
        </button>
      </div>

      {loading && <Loader message="Finding the perfect cars for you..." />}

      {!loading && cars.length > 0 && searchInfo && (
        <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[15px_20px] rounded-[12px] mb-[30px] flex items-center justify-between animate-slideDown">

          {/* Left Side */}
          <div className="flex items-center gap-[15px]">
            <FaChartLine className="text-[28px] text-blue-600" />

            <h3 className="m-0 text-[18px] text-[#333] font-medium">
              Currently showing{" "}
              <span className="text-blue-600 font-bold">
                {searchInfo.segment}
              </span>{" "}
              in{" "}
              <span className="text-blue-600 font-bold">
                {searchInfo.range}
              </span>
            </h3>
          </div>

          {/* Right Side */}
          {cars.length > 0 && (
            <button
              className="bg-gradient-to-br from-green-600 to-green-700 text-white border-none p-[8px_18px] rounded-[8px] text-[14px] font-semibold cursor-pointer flex items-center gap-[8px] transition-all duration-300 min-w-[120px] justify-center hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(22,163,74,0.3)] group"
              onClick={exportToExcel}
            >
              <PiMicrosoftExcelLogoFill className="text-[18px] transition-transform duration-300 group-hover:scale-110" />
              Export to Excel
            </button>
          )}

        </div>
      )}

      {!loading && searchInfo && cars.length === 0 && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-[12px] mb-[30px] flex items-center gap-3 animate-fadeIn">
          <FaChartLine className="text-[22px] text-amber-600" />
          <p className="text-[14px] text-amber-800 font-medium m-0">
            No vehicles found for <strong className="font-semibold text-amber-900">{searchInfo.segment}</strong> in <strong className="font-semibold text-amber-900">{searchInfo.range}</strong>.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-[30px]">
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

          // CRITICAL: Always sort features by category first, then alphabetically
          // This prevents categories from repeating if features are selected out of order
          const allFeatures = [...allFeaturesRaw].sort((a, b) => {
            const catA = getFeatureCategory(a);
            const catB = getFeatureCategory(b);
            if (catA !== catB) return catA.localeCompare(catB);
            return a.localeCompare(b);
          });

          const currentOpen = openDropdown[key] || null;

          // Group features by category for the header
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
            <div key={key} className="mb-[40px] animate-fadeInUp" style={{ animationDelay: `${carIndex * 0.1}s` }}>
              <div className="flex justify-between items-center bg-gradient-to-br from-white to-[#f8fafc] p-[20px_24px] rounded-t-[16px] border-b-3 border-blue-600 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-300">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-700 rounded-[12px] flex items-center justify-center">
                    {React.createElement(getOemIcon(car.oem), { className: "text-[30px] text-white" })}
                  </div>
                  <div className="flex flex-col gap-2">
                    <h2 className="m-0 text-[22px] font-bold flex items-baseline gap-2">
                      <span className="text-blue-600 font-extrabold">{car.oem}</span>
                      <span className="text-[#1f2937] font-semibold">{car.car}</span>
                    </h2>
                    <div className="flex gap-3">
                      <span className="flex items-center gap-[6px] p-[4px_10px] bg-[#f1f5f9] rounded-[20px] text-[12px] font-medium text-[#475569]">
                        <BsGrid3X3GapFill className="text-[12px] text-blue-600" />
                        {car.variants.length} Variants
                      </span>
                      <span className="flex items-center gap-[6px] p-[4px_10px] bg-[#f1f5f9] rounded-[20px] text-[12px] font-medium text-[#475569]">
                        <MdCompareArrows className="text-[12px] text-blue-600" />
                        {allFeatures.length} Features
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2">
                    {/* Category Selection Dropdown */}
                    <div className="relative">
                      <button
                        className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all ${currentOpen === 'category'
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                          }`}
                        onClick={() => {
                          if (currentOpen !== 'category') {
                            setTempCategories(prev => ({...prev, [key]: selectedCategories[key] || []}));
                          }
                          toggleDropdown(key, 'category');
                          setCatSearch("");
                        }}
                      >
                        {/* <MdCategory className="text-[16px]" /> */}
                        <span>Category : {(selectedCategories[key] || []).length === Object.keys(car.categorized_features! || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag').length ? "All" : (selectedCategories[key] || []).length}</span>
                        {currentOpen === 'category' ? <FaChevronUp /> : <FaChevronDown />}
                      </button>

                      {currentOpen === 'category' && (
                        <div className="absolute right-0 top-full mt-1 w-[300px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 overflow-hidden">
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
                                  const allCats = Object.keys(car.categorized_features! || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag');
                                  setTempCategories(prev => ({ ...prev, [key]: allCats }));
                                }}
                              >
                                Selct all
                              </button>
                              <button
                                className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                onClick={() => setTempCategories(prev => ({ ...prev, [key]: [] }))}
                              >
                                Deselect all
                              </button>
                            </div>
                          </div>
                          <div className="p-2 max-h-[300px] overflow-y-auto">
                            <div className="flex flex-col">
                              {Object.keys(car.categorized_features! || {})
                                .filter(cat => cat.toLowerCase() !== 'price' && cat.toLowerCase() !== 'tag')
                                .sort()
                                .filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase()))
                                .map(cat => (
                                  <label key={cat} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer group">
                                    <input
                                      type="checkbox"
                                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                      checked={(tempCategories[key] || []).includes(cat)}
                                      onChange={(e) => {
                                        const isChecked = e.target.checked;
                                        setTempCategories(prev => {
                                          const current = prev[key] || [];
                                          const updated = isChecked ? [...current, cat] : current.filter(c => c !== cat);
                                          return { ...prev, [key]: updated };
                                        });

                                        // If deselecting a category, remove its features from the selection
                                        if (!isChecked) {
                                          const featuresToRemove = new Set(car.categorized_features![cat] || []);
                                          setTempFeatures(prev => ({
                                            ...prev,
                                            [key]: (prev[key] || []).filter(f => !featuresToRemove.has(f))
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
                                const currentCats = tempCategories[key] || [];
                                const allFeaturesInCats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                                setSelectedCategories(prev => ({ ...prev, [key]: currentCats }));
                                setVisibleFeatures(prev => ({ ...prev, [key]: allFeaturesInCats }));
                                setTempFeatures(prev => ({ ...prev, [key]: allFeaturesInCats }));
                                toggleDropdown(key, 'category');
                              }}
                              disabled={(tempCategories[key] || []).length === 0}
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Features & Specifications Selection Dropdown */}
                    <div className="relative">
                      <button
                        className={`flex items-center gap-2 p-[8px_16px] border rounded-lg text-[14px] font-medium cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${currentOpen === 'features'
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                          }`}
                        onClick={() => {
                          toggleDropdown(key, 'features');
                          setFilterSearch("");
                        }}
                        disabled={(selectedCategories[key] || []).length === 0}
                      >
                        {/* <BsGrid3X3GapFill className="text-[16px]" /> */}
                        <span>Features / Specs : {(!visibleFeatures[key] || new Set(allFeaturesRaw).size === totalFeaturesForSelected) ? "All" : new Set(allFeaturesRaw).size}</span>
                        {currentOpen === 'features' ? <FaChevronUp /> : <FaChevronDown />}
                      </button>

                      {currentOpen === 'features' && (
                        <div className="absolute right-0 top-full mt-1 w-[320px] bg-white rounded-lg shadow-lg z-[9999] border border-gray-300 overflow-hidden">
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
                                  const currentCats = selectedCategories[key] || [];
                                  const feats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                                  setTempFeatures(prev => ({ ...prev, [key]: [...new Set([...(prev[key] || []), ...feats])] }));
                                }}
                              >
                                Selct all
                              </button>
                              <button
                                className="flex-1 text-[11px] font-semibold py-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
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

                          <div className="p-2 max-h-[300px] overflow-y-auto">
                            <div className="flex flex-col gap-1">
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
                                          checked={(tempFeatures[key] || []).includes(item.feature)}
                                          onChange={(e) => {
                                            const isChecked = e.target.checked;
                                            setTempFeatures(prev => {
                                              const current = prev[key] || [];
                                              const updated = isChecked ? [...current, item.feature] : current.filter(f => f !== item.feature);
                                              return { ...prev, [key]: updated };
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
                                setVisibleFeatures(prev => ({ ...prev, [key]: [...(tempFeatures[key] || [])] }));
                                toggleDropdown(key, 'features');
                              }}
                              disabled={(selectedCategories[key] || []).length === 0 || (tempFeatures[key] || []).length === 0}
                            >
                              Apply Selection
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-b-[16px] shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
                <div className="overflow-x-auto overflow-y-auto max-h-[600px] relative">
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="sticky top-0 z-40 bg-white">
                        <th rowSpan={2} className="p-[8px_12px] border-b-2 border-[#e2e8f0] font-bold text-[#1f2937] text-center sticky left-0 bg-[#f8fafc] z-50 min-w-[130px] shadow-[2px_0_5px_rgba(0,0,0,0.03)] border-r-2">
                          <div className="flex items-center justify-center gap-2">
                            <MdCategory className="text-[#1e3a8a] text-[14px]" />
                            <span>Variant</span>
                          </div>
                        </th>
                        {categoryGroups.map((group, idx) => {
                          const catColor = DIM_COLORS[group.name] || '#1e3a8a';
                          return (
                            <th key={idx} colSpan={group.count}
                              className="p-[6px_2px] border-b-2 border-r border-[#e2e8f0] font-extrabold text-center uppercase tracking-[1px] text-[10px] last:border-r-0"
                              style={{
                                backgroundColor: getCatColor(group.name, 0.08),
                                color: catColor,
                                borderTop: `4px solid ${catColor}`
                              }}
                            >
                              <div className="flex items-center justify-center gap-1.5">
                                <MdCategory className="text-[12px]" />
                                {group.name}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                      <tr className="sticky top-[30px] z-30 bg-white">
                        {allFeatures.map((feature, idx) => {
                          const category = getFeatureCategory(feature);
                          const clr = DIM_COLORS[category] || '#1f2937';
                          return (
                            <th key={idx}
                              className="p-[6px_4px] border-b-2 border-r border-[#e2e8f0] font-bold text-center whitespace-normal break-words min-w-[90px] max-w-[120px] align-middle last:border-r-0"
                              style={{ backgroundColor: getCatColor(category, 0.08), color: clr, borderBottomColor: clr }}
                            >
                              <span className="text-[11px] font-semibold leading-tight inline-block w-full">{feature}</span>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {[...car.variants]
                        .sort((a, b) => a.price - b.price)
                        .map((v, j) => (
                          <tr key={j} className="transition-all duration-200 cursor-pointer hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white group/row">
                            <td className="sticky left-0 bg-white z-5 font-semibold text-center p-[6px_12px] border-b border-[#f1f5f9] group-hover/row:bg-[#f0f9ff] whitespace-nowrap shadow-[2px_0_5px_rgba(0,0,0,0.03)]">
                              <div className="flex flex-col gap-0.5 items-center">
                                <div className="text-[13px] font-bold text-[#1f2937] whitespace-nowrap">{v.variant}</div>
                                <div className="flex items-center gap-1 text-[13px] text-blue-600 font-semibold">
                                  <MdCurrencyRupee className="text-[12px]" />
                                  <span className="font-bold text-[12px]">{v.price} Lakh</span>
                                </div>
                                {v.features.values?.["Tag"] && (
                                  <div className="mt-1">
                                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-lg ${v.features.values["Tag"].toLowerCase().includes('top')
                                      ? "bgmi-tag-blue"
                                      : "bgmi-tag-blue-static"
                                      }`}>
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
                                  className="p-[6px_4px] border-b border-[#f1f5f9] text-center min-w-[90px] border-r border-[#f1f5f9] last:border-r-0"
                                  style={{ backgroundColor: getCatColor(category, 0.08) }}
                                >
                                  <div className={`inline-flex items-center justify-center p-[6px] rounded-full text-[12px] font-semibold transition-all duration-200 ${isAvailable
                                    ? "text-[#16a34a]"
                                    : "text-[#dc2626]"
                                    }`}>
                                    {v.features.values?.[feature] ? (
                                      <span className="text-[11px] font-bold text-[#1f2937] px-1">{v.features.values[feature]}</span>
                                    ) : isAvailable ? (
                                      <FaCheckCircle className="text-[16px] text-[#22c55e]" />
                                    ) : (
                                      <FaTimesCircle className="text-[16px] text-[#ef4444]" />
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!loading && cars.length === 0 && searchInfo && (
        <div className="flex flex-col justify-center items-center text-center rounded-[20px] p-10 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
          <SiTata className="text-[64px] mb-5 text-blue-600" />
          <p className="text-lg">No cars found matching your criteria. Try different filters!</p>
        </div>
      )}
    </div>
  );
}

export default PricePoint;
