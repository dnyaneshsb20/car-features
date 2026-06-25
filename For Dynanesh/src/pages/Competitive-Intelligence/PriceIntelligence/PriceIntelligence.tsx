import { useMemo, useState, useEffect, useRef } from 'react';
import PriceFiltersPanel from './PriceFiltersPanel';
import PriceComparativeMatrix from './PriceComparativeMatrix';
import PriceExhaustiveMatrix from './PriceExhaustiveMatrix';
import { priceintelligencedata } from '../../../data/priceintelligence-data';
import type { PriceComparisonRow, FlatRow } from "../../../types/priceintelligence";
import { ExternalLink, TrendingUp } from 'lucide-react';
import { cloneRow } from '../../../utils/utils';

const monthNameToNum = (short: string) => {
  const m = short.toLowerCase();
  const map: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
  };
  return map[m.slice(0, 3)] || 0;
};

const parseOfferMonthToIndex = (s?: string | null) => {
  if (!s) return null;
  const raw = String(s).trim();
  const cleaned = raw.replace(/["\s-]/g, '');
  const mo = cleaned.slice(0, 3);
  const yearMatch = cleaned.match(/(\d{2,4})$/);
  if (!yearMatch) return null;
  let yy = Number(yearMatch[1]);
  if (yy < 100) yy = 2000 + yy;
  const mm = monthNameToNum(mo);
  if (!mm) return null;
  return yy * 100 + mm;
};

const formatLFromNumber = (n?: number | null) => {
  if (n == null) return null;
  return `${(n / 100000).toFixed(2)}L`;
};

export default function PriceIntelligence() {
  const [allRows] = useState<FlatRow[]>(priceintelligencedata);

  const [selectedMY, setSelectedMY] = useState<number | null>(null);
  const [oem, setOem] = useState<string>('all');
  const [zone, setZone] = useState<string>('all');
  const [region, setRegion] = useState<string>('all');
  const [tmlModel, setTmlModel] = useState<string>('all');
  const [fuel, setFuel] = useState<string>('all');
  const [offerMonth, setOfferMonth] = useState<string>('all');
  const [segment, setSegment] = useState<string>('all');

  const [selectedRow, setSelectedRow] = useState<PriceComparisonRow | null>(null);
  const exhaustiveRef = useRef<HTMLDivElement | null>(null);
  // ref to the MY tabs + filters row — used to calculate scroll offset
  const filtersRef = useRef<HTMLDivElement | null>(null);

  const oems = useMemo(() => {
    const set = new Set<string>();
    allRows.forEach(r => { if (r.Manufacturer) set.add(r.Manufacturer); });
    return ['all', ...Array.from(set).sort()];
  }, [allRows]);

  const manufacturingYears = useMemo(() => {
    const years = new Set<number>();
    allRows.forEach(r => { if (r["Manufacturing Year"]) years.add(r["Manufacturing Year"]); });
    return Array.from(years).sort((a, b) => b - a);
  }, [allRows]);

  useEffect(() => {
    if (manufacturingYears.length > 0) setSelectedMY(manufacturingYears[0]);
  }, [manufacturingYears]);

  const zones = useMemo(() => ['all', ...Array.from(new Set(allRows.map(r => r.Zone || ''))).filter(Boolean)], [allRows]);

  // const regions = useMemo(() => {
  //   const s = new Set<string>();
  //   allRows.forEach(r => { if (r.Region) s.add(r.Region); });
  //   return ['all', ...Array.from(s)];
  // }, [allRows]);

    const regions = useMemo(() => {
    const s = new Set<string>();
    allRows.forEach(r => {
      if (!r.Region) return;
      if (zone === 'all' || r.Zone === zone) s.add(r.Region);
    });
    return ['all', ...Array.from(s).sort()];
  }, [allRows, zone]);

  const fuels = useMemo(() => ['all', ...Array.from(new Set(allRows.map(r => r.Fuel || ''))).filter(Boolean)], [allRows]);

  // const tmlModels = useMemo(() => {
  //   const s = new Set<string>();
  //   allRows.forEach(r => { const t = r["TML Product Compared"]; if (t) s.add(t); });
  //   return ['all', ...Array.from(s)];
  // }, [allRows]);
  
  const tmlModels = useMemo(() => {
    const s = new Set<string>();
    allRows.forEach(r => {
      const t = r["TML Product Compared"];
      if (!t) return;
      if (zone !== 'all' && r.Zone !== zone) return;
      if (region !== 'all' && r.Region !== region) return;
      if (segment !== 'all' && (r.Segment || '').trim() !== segment) return;
      if (fuel !== 'all' && r.Fuel !== fuel) return;
      if (oem !== 'all' && r.Manufacturer !== oem) return;
      s.add(t);
    });
    return ['all', ...Array.from(s).sort()];
  }, [allRows, zone, region, segment, fuel, oem]);

  const segments = useMemo(() => {
    const set = new Set<string>();
    allRows.forEach(r => {
      if (!r.Segment) return;

      // ✅ keep SAME filter chain
      if (selectedMY && r["Manufacturing Year"] !== selectedMY) return;
      if (zone !== 'all' && r.Zone !== zone) return;
      if (region !== 'all' && r.Region !== region) return;
      if (fuel !== 'all' && r.Fuel !== fuel) return;
      if (oem !== 'all' && r.Manufacturer !== oem) return;

      // 🔥 THIS IS THE MISSING PIECE
      if (
        tmlModel !== 'all' &&
        r["TML Product Compared"] !== tmlModel
      ) return;

      set.add(r.Segment.trim());
    });

    return ['all', ...Array.from(set).sort()];
  }, [
    allRows,
    selectedMY,
    zone,
    region,
    fuel,
    oem,
    tmlModel // ✅ IMPORTANT dependency
  ]);

  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (selectedMY && r["Manufacturing Year"] !== selectedMY) return false;
      if (zone.toLowerCase() !== 'all' && r.Zone !== zone) return false;
      if (region.toLowerCase() !== 'all' && r.Region !== region) return false;
      // ✅ ADD THIS - segment filter was missing from filter logic
      if (
        segment.toLowerCase() !== 'all' &&
        (r.Segment || '').toLowerCase().trim() !== segment.toLowerCase().trim()
      ) return false;
      if (oem.toLowerCase() !== 'all' && r.Manufacturer !== oem) return false;
      if (fuel.toLowerCase() !== 'all' && r.Fuel !== fuel) return false;
      if (tmlModel.toLowerCase() !== 'all' && r["TML Product Compared"] !== tmlModel) return false;
      if (offerMonth !== 'all') {
        const idxRow = parseOfferMonthToIndex(r["Offer Month & Year"]);
        const idxSel = parseOfferMonthToIndex(offerMonth);
        if (idxRow == null || idxSel == null) return false;
        if (idxRow !== idxSel) return false;
      }
      return true;
    });
  }, [allRows, selectedMY, zone, region, oem, tmlModel, fuel, offerMonth, segment]); // ✅ ADD segment here

  const matrixRows = useMemo<PriceComparisonRow[]>(() => {
    const results: PriceComparisonRow[] = [];

    const offerMonthIndex = (s?: string | null) => parseOfferMonthToIndex(s);
    const selOfferIdx = offerMonth === 'all' ? null : offerMonthIndex(offerMonth);

    // const rowsIgnoringMY = allRows.filter(r => {
    //   if (zone.toLowerCase() !== 'all' && r.Zone !== zone) return false;
    //   if (region.toLowerCase() !== 'all' && r.Region !== region) return false;
    //   if (oem.toLowerCase() !== 'all' && r.Manufacturer !== oem) return false;
    //   if (fuel.toLowerCase() !== 'all' && r.Fuel !== fuel) return false;
    //   if (tmlModel.toLowerCase() !== 'all' && r["TML Product Compared"] !== tmlModel) return false;
    //   if (selOfferIdx !== null) {
    //     const idxRow = offerMonthIndex(r["Offer Month & Year"]);
    //     if (idxRow == null || idxRow !== selOfferIdx) return false;
    //   }
    //   return true;
    // });

    const rowsIgnoringMY = allRows.filter(r => {
      if (zone.toLowerCase() !== 'all' && r.Zone !== zone) return false;
      if (region.toLowerCase() !== 'all' && r.Region !== region) return false;
      if (oem.toLowerCase() !== 'all' && r.Manufacturer !== oem) return false;
      if (fuel.toLowerCase() !== 'all' && r.Fuel !== fuel) return false;
      if (tmlModel.toLowerCase() !== 'all' && r["TML Product Compared"] !== tmlModel) return false;
      // ✅ FIX 3: segment filter in rowsIgnoringMY
      if (segment.toLowerCase() !== 'all' && (r.Segment || '').toLowerCase().trim() !== segment.toLowerCase().trim()) return false;
      if (selOfferIdx !== null) {
        const idxRow = offerMonthIndex(r["Offer Month & Year"]);
        if (idxRow == null || idxRow !== selOfferIdx) return false;
      }
      return true;
    });

    const buildForTml = (tmlLabel: string, subsetRows: FlatRow[]) => {
      const competitorRowsOnly = subsetRows.filter(r => (r.Manufacturer || '').toLowerCase() !== 'tata');

      const relevantTataRows = allRows.filter(fr =>
        (fr.Manufacturer || '').toLowerCase() === 'tata' &&
        fr["TML Product Compared"] === tmlLabel &&
        (selectedMY ? fr["Manufacturing Year"] === selectedMY : true) &&
        (zone.toLowerCase() === 'all' || fr.Zone === zone) &&
        (region.toLowerCase() === 'all' || fr.Region === region) &&
        (fuel.toLowerCase() === 'all' || fr.Fuel === fuel) &&
        (offerMonth === 'all' ||
          parseOfferMonthToIndex(fr["Offer Month & Year"]) === parseOfferMonthToIndex(offerMonth))
      );

      let tmlMax = 0;
      if (relevantTataRows.length > 0) {
        for (const tr of relevantTataRows) {
          const v = Number(tr["Monthly Total Offer"] ?? 0) || 0;
          if (v > tmlMax) tmlMax = v;
        }
      } else {
        for (const tr of rowsIgnoringMY) {
          if ((tr.Manufacturer || '').toLowerCase() === 'tata') {
            const v = Number(tr["Monthly Total Offer"] ?? 0) || 0;
            if (v > tmlMax) tmlMax = v;
          }
        }
      }

      const byComp = new Map<string, FlatRow[]>();
      for (const r of competitorRowsOnly) {
        if (!r.Model) continue;
        const key = String(r.Model).trim();
        const arr = byComp.get(key) ?? [];
        arr.push(r);
        byComp.set(key, arr);
      }

      for (const [modelName, compRows] of byComp.entries()) {
        let bestRow: FlatRow | null = null;
        let bestVal = -Infinity;
        for (const r of compRows) {
          const v = Number(r["Total Benefit Upto (A+B+C+D+E)"] ?? 0) || 0;
          if (v > bestVal) { bestVal = v; bestRow = r; }
        }
        if (!bestRow) continue;

        results.push({
          tmlModel: tmlLabel,
          competitorModel: modelName,
          competitiorOem: bestRow?.Manufacturer ?? null,
          competitorFuel: bestRow?.Fuel ?? null,
          tmlMaxOffer: tmlMax > 0 ? formatLFromNumber(tmlMax) : null,
          competitorMaxOffer: bestVal > 0 ? formatLFromNumber(bestVal) : null,
          tmlDealerName: null,
          competitorDealerName: null,
          competitorArea: bestRow?.Region ?? null,
          competitorCity: bestRow?.Zone ?? null,
          competitorSource: bestRow?.Remarks ?? null,
          period: bestRow?.["Offer Month & Year"] ?? null,
          tmlRows: relevantTataRows,
          competitorRows: compRows
        } as PriceComparisonRow);
      }
    };

    if (tmlModel === 'all') {
      const tmlSet = new Set<string>();
      filteredRows.forEach(r => { const t = r["TML Product Compared"]; if (t) tmlSet.add(t); });
      if (tmlSet.size === 0) {
        buildForTml('all', filteredRows);
      } else {
        for (const tml of Array.from(tmlSet)) {
          buildForTml(tml, filteredRows.filter(r => r["TML Product Compared"] === tml));
        }
      }
    } else {
      buildForTml(tmlModel, filteredRows.filter(r => r["TML Product Compared"] === tmlModel));
    }

    // return results.sort((a, b) => {

    const deduped = Array.from(
      new Map(
        results.map(r => [`${r.tmlModel}|${r.competitorModel}`, r])
      ).values()
    );

    return deduped.sort((a, b) => {
      if (a.tmlModel === b.tmlModel) return a.competitorModel.localeCompare(b.competitorModel);
      return String(a.tmlModel).localeCompare(String(b.tmlModel));
    });
  }, [allRows, filteredRows, selectedMY, zone, region, oem, tmlModel, fuel, offerMonth, segment]);

    const detailedRows = useMemo(() => {
    if (!selectedRow) return [];
    const compMatches = filteredRows.filter(r =>
      r.Model && String(r.Model).trim() === selectedRow.competitorModel
    );
    const tataMatches = filteredRows.filter(r =>
      (r.Manufacturer || '').toLowerCase() === 'tata' &&
      r["TML Product Compared"] === selectedRow.tmlModel
    );
    const keyed = new Map<string, FlatRow>();
    [...compMatches, ...tataMatches].forEach(r => {
      // ✅ FIX: Include Fuel + Transmission so CNG and Petrol rows are NOT merged
      const key = `${r.Manufacturer ?? ''}|${r.Model ?? ''}|${r.Fuel ?? ''}|${r.Transmission ?? ''}|${r["Offer Month & Year"] ?? ''}|${r["Total Benefit Upto (A+B+C+D+E)"] ?? ''}`;
      if (!keyed.has(key)) keyed.set(key, r);
    });
    return Array.from(keyed.values());
  }, [selectedRow, filteredRows]);

  useEffect(() => {
    setSelectedRow(null);
  }, [selectedMY, zone, region, tmlModel, fuel, offerMonth, segment]);

   useEffect(() => {
    if (zone === 'all') return;
    const valid = allRows.some(r => r.Zone === zone && r.Region === region);
    if (!valid) setRegion('all');
  }, [zone, region, allRows]);

  useEffect(() => {
    if (segment === 'all') return;
    const valid = allRows.some(r =>
      r.Segment?.trim() === segment &&
      (zone === 'all' || r.Zone === zone) &&
      (region === 'all' || r.Region === region)
    );
    if (!valid) setSegment('all');
  }, [segment, zone, region, allRows]);

  useEffect(() => {
    if (tmlModel === 'all') return;
    const valid = allRows.some(r =>
      r["TML Product Compared"] === tmlModel &&
      (zone === 'all' || r.Zone === zone) &&
      (region === 'all' || r.Region === region) &&
      (segment === 'all' || r.Segment?.trim() === segment)
    );
    if (!valid) setTmlModel('all');
  }, [tmlModel, zone, region, segment, allRows]);
  
  /* -------- scroll handler (same pattern as MarketingIntelligence) -------- */
  const handleRowClick = (row: PriceComparisonRow) => {
    setSelectedRow(cloneRow<PriceComparisonRow>(row));

    requestAnimationFrame(() => {
      setTimeout(() => {
        if (!exhaustiveRef.current) return;

        // Use the shared parent scroll container from CompetitiveIntelligence layout
        const scrollContainer = document.querySelector('[data-content-scroll]') as HTMLElement;

        if (scrollContainer) {
          // Get the height of the sticky filters block so we keep it visible
          const filtersHeight = filtersRef.current
            ? filtersRef.current.getBoundingClientRect().height
            : 120;

          // offsetTop of exhaustive section relative to its offsetParent
          // Walk up to get offset relative to scrollContainer
          let offsetTop = 0;
          let el: HTMLElement | null = exhaustiveRef.current;
          while (el && el !== scrollContainer) {
            offsetTop += el.offsetTop;
            el = el.offsetParent as HTMLElement | null;
          }

          scrollContainer.scrollTo({
            // scroll so the comparative matrix header stays visible above exhaustive
            top: offsetTop - filtersHeight - 16,
            behavior: 'smooth'
          });
        } else {
          // fallback
          exhaustiveRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    });
  };

  return (
    // ⚠️ NO overflow/scroll on this element — let the parent [data-content-scroll] handle it
    <div className="min-h-full bg-white">
      <div className="container mx-auto p-4">

        {/* MY tabs + Filters — wrap in ref so we can measure height */}
        <div ref={filtersRef}>
          <div className="flex gap-2 px-2 mb-2">
            {manufacturingYears.map((year) => (
              <button
                key={year}
                className={`px-3 py-1 rounded-full text-xs ${selectedMY === year ? 'bg-blue-600 text-white' : 'bg-white border'
                  }`}
                onClick={() => setSelectedMY(year)}
              >
                MY{String(year).slice(2)}
              </button>
            ))}
          </div>

          <div className="mb-1 bg-white">
            <PriceFiltersPanel
              zone={zone}
              setZone={setZone}
              zones={zones}
              region={region}
              setRegion={setRegion}
              regions={regions}
              fuel={fuel}
              setFuel={setFuel}
              fuels={fuels}
              tmlModel={tmlModel}
              setTmlModel={setTmlModel}
              tmlModels={tmlModels}
              offerMonth={offerMonth}
              setOfferMonth={setOfferMonth}
              oem={oem}
              setOem={setOem}
              oems={oems}
              segment={segment}
              setSegment={setSegment}
              segments={segments}
            />
          </div>
        </div>

        <div className="space-y-3">
          {/* Comparative Matrix */}
          <div className="bg-gradient-to-br from-white to-blue-50 rounded-xl shadow-sm border border-blue-100 overflow-hidden">
            <div className="px-6 py-1 bg-[#d7deff]">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-black/70 flex items-center gap-3 text-[1.08vw]">
                  <span className="bg-white/20 p-2 rounded-lg">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  COMPARATIVE MATRIX
                </h2>
                <div className="font-semibold text-xs text-black/40">
                  Click row to view other dealers
                </div>
              </div>
            </div>

            <div>
              <PriceComparativeMatrix
                rows={matrixRows}
                selectedRow={selectedRow}
                onRowClick={handleRowClick}
                tmlModel={tmlModel}
              />
            </div>
          </div>

          {/* Exhaustive Matrix */}
          <div
            ref={exhaustiveRef}
            className="rounded-xl shadow-sm border border-emerald-100 overflow-hidden"
          >
            <div className="px-6 py-1 bg-[#dedeff]">
              <div className="flex items-center justify-start gap-4">
                <h2 className="text-xl font-bold text-black/70 flex items-center gap-3 text-[1.08vw]">
                  <span className="bg-white/20 p-2 rounded-lg">
                    <ExternalLink className="w-4 h-4" />
                  </span>
                  EXHAUSTIVE MATRIX
                </h2>
              </div>
            </div>

            <div>
              <PriceExhaustiveMatrix
                key={selectedRow?.competitorModel || 'empty'}
                data={detailedRows}
                selected={!!selectedRow}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
