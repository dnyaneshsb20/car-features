import { useMemo, useState, useEffect, useRef } from 'react';
import { TrendingUp, ExternalLink } from 'lucide-react';
import type { MarketingFlat, MarketingComparisonRow, MarketingRow } from '../../../types/marketingintelligence';
import MarketingFiltersPanel from './MarketingFiltersPanel';
import MarketingComparativeMatrix from './MarketingComparativeMatrix';
import MarketingExhaustiveMatrix from './MarketingExhaustiveMatrix';
import MarketIntensityMap from './MarketIntensityMap';
import MarketIntelligenceDashboard from './MarketIntelligenceDashboard';
import { cloneRow } from '../../../utils/utils';
import axios from 'axios';
import { allOems, cities, regions, tmlModels } from '../../../utils/eventHelpers';

// --- API Configuration ---
export const API_BASE_URL = 'https://market-intelligence-api-lhna.onrender.com';
export const API_BASE_COMPARATIVE = 'https://market-intel-2tqi.onrender.com/offers/search';

/* ─────────────────── HELPERS ─────────────────── */

const MONTH_MAP: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4,
  may: 5, june: 6, july: 7, august: 8,
  september: 9, october: 10, november: 11, december: 12,
};

const monthInputToIndex = (val: string): number | null => {
  if (!val) return null;
  const [y, m] = val.split('-');
  return Number(y) * 100 + Number(m);
};

const dateRangeToIndex = (row: MarketingFlat): { start: number; end: number } | null => {
  const year = Number(row.Year);
  const month = row.Month ? MONTH_MAP[row.Month.toLowerCase()] : null;
  if (!year || !month) return null;
  const idx = year * 100 + month;
  return { start: idx, end: idx };
};

const normalize = (s?: unknown): string =>
  String(s ?? '').toLowerCase().trim().replace(/\s+/g, ' ');

const parseValue = (raw?: unknown): number => {
  if (!raw) return 0;
  const str = String(raw).replace(/,/g, '').toUpperCase();
  const numMatch = str.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!numMatch) return 0;
  const n = Number(numMatch[1]);
  if (isNaN(n)) return 0;
  if (str.includes('K')) return n / 100;
  return n;
};

/* ─────────────────── COMPONENT ─────────────────── */

export default function MarketingIntelligence() {
  const [region, setRegion] = useState('all');
  const [city, setCity] = useState('all');
  const [oem, setOem] = useState('all');
  const [tmlModel, setTmlModel] = useState('all');

  const now = new Date();
  
  // Safe previous month (Target month): set to 1st of current month, then subtract 1 month
  const targetDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const toMonthDefault = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`;

  // From month is 2 months prior to the target month (i.e. 3 months prior to current)
  const fromDate = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const fromMonthDefault = `${fromDate.getFullYear()}-${String(fromDate.getMonth() + 1).padStart(2, '0')}`;

  const [fromMonth, setFromMonth] = useState(fromMonthDefault);
  const [toMonth, setToMonth] = useState(toMonthDefault);

  const [syncTime, setSyncTime] = useState('Just now');
  const [selectedRow, setSelectedRow] = useState<MarketingComparisonRow | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [apiData, setApiData] = useState<MarketingFlat[]>([]);
  const [isMatrixLoading, setIsMatrixLoading] = useState<boolean>(false);
  const [matrixError, setMatrixError] = useState<string | null>(null);

  const exhaustiveRef = useRef<HTMLDivElement | null>(null);
  const filtersRef = useRef<HTMLDivElement | null>(null);

  /* ── Date Filter Indices ── */
  const filterStart = monthInputToIndex(fromMonth);
  const filterEnd = monthInputToIndex(toMonth);

  let rangeStart = filterStart;
  let rangeEnd = filterEnd;
  if (rangeStart !== null && rangeEnd !== null && rangeStart > rangeEnd) {
    [rangeStart, rangeEnd] = [rangeEnd, rangeStart];
  }

  /* ── Fetch Data from API ── */
  useEffect(() => {
    const fetchData = async () => {
      if (tmlModel === 'all') {
        setApiData([]);
        return;
      }

      setIsMatrixLoading(true);
      setMatrixError(null);

      try {
        const payload = {
          region: region === 'all' ? null : region,
          city: city === 'all' ? null : city,
          oem: oem === 'all' ? null : oem,
          model_name: tmlModel === 'all' ? null : tmlModel,
          month_from: fromMonth,
          month_to: toMonth,
        };

        const response = await axios.post(API_BASE_COMPARATIVE, payload);

        // Transform API response to match `marketingintelligencedata` structure
        const transformedData: MarketingFlat[] = response.data.results.map((item: any) => ({
          Region: item.region,
          City: item.city,
          OEM: item.oem,
          'Model Name': item.model_name,
          'Dealer Name': item.dealer_name,
          Area: item.area,
          Year: item.year.toString(),
          Month: item.month,
          'Date Range': item.date_range,
          'Monetary Value': item.total_offer,
          Rational: item.rational,
          'Source Link': item.source_link,
          'Value Proposition': item.value_proposition,
          'Branding Type': item.branding_type,
          'Branding Methodology': item.branding_methodology,
          'Tata Competitor': item.tata_competitor,
          'Consumer Offer': item.consumer_offer,
          'Exchange Bonus': item.exchange_bonus,
          'Scrappage': item.scrappage,
          'Corporate': item.corporate_offer,
          'Loyalty Bonus': item.loyalty_bonus,
          'Other Offers': item.other_offer,
        }));

        setApiData(transformedData);
      } catch (err) {
        setMatrixError('Failed to fetch data. Please try again.');
        console.error(err);
      } finally {
        setIsMatrixLoading(false);
      }
    };

    fetchData();
  }, [region, city, oem, tmlModel, fromMonth, toMonth]);

  /* ── Matrix Logic ── */
  const matrixRows = useMemo((): MarketingComparisonRow[] => {
    if (tmlModel === 'all') return [];

    // Competitor rows — matched via "Tata Competitor" field
    const competitorRows = apiData.filter((r) => {
      if (normalize(r.OEM).includes('tata')) return false;
      if (normalize(r['Tata Competitor']) !== normalize(tmlModel)) return false;
      if (region !== 'all' && r.Region !== region) return false;
      if (city !== 'all' && r.City !== city) return false;
      if (oem !== 'all' && r.OEM !== oem) return false;
      if (rangeStart !== null && rangeEnd !== null) {
        const rowRange = dateRangeToIndex(r);
        if (!rowRange) return false;
        if (rowRange.end < rangeStart || rowRange.start > rangeEnd) return false;
      }
      return true;
    });

    // Tata rows — matched via OEM = Tata and Model Name = tmlModel
    const tataRows = apiData.filter((r) => {
      if (!normalize(r.OEM).includes('tata')) return false;
      if (normalize(r['Model Name']) !== normalize(tmlModel)) return false;
      if (region !== 'all' && r.Region !== region) return false;
      if (city !== 'all' && r.City !== city) return false;
      if (rangeStart !== null && rangeEnd !== null) {
        const rowRange = dateRangeToIndex(r);
        if (!rowRange) return false;
        if (rowRange.end < rangeStart || rowRange.start > rangeEnd) return false;
      }
      return true;
    });

    // Best Tata row — highest Monetary Value
    const bestTataRow = tataRows.reduce<MarketingFlat | undefined>((best, r) => {
      if (!best) return r;
      return parseValue(r['Monetary Value']) > parseValue(best['Monetary Value']) ? r : best;
    }, undefined);

    const bestTataValue = bestTataRow ? parseValue(bestTataRow['Monetary Value']) : 0;

    // Group competitors by Model Name
    const modelGroups = new Map<string, MarketingFlat[]>();
    competitorRows.forEach((r) => {
      const key = normalize(r['Model Name']);
      if (!modelGroups.has(key)) modelGroups.set(key, []);
      modelGroups.get(key)!.push(r);
    });

    // Build competitor matrix rows
    const competitorMatrix: MarketingComparisonRow[] = [];

    modelGroups.forEach((modelRows) => {
      const bestRow = modelRows.reduce<MarketingFlat | undefined>((best, r) => {
        if (!best) return r;
        return parseValue(r['Monetary Value']) > parseValue(best['Monetary Value']) ? r : best;
      }, undefined);

      if (!bestRow) return;

      competitorMatrix.push({
        tmlModel,
        competitorModel: bestRow['Model Name'] ?? '—',
        competitiorOem: bestRow.OEM ?? '—',

        tmlMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,
        competitorMaxOffer: `${parseValue(bestRow['Monetary Value']).toFixed(2)}L`,

        tmlDealerName: bestTataRow?.['Dealer Name'] ?? null,
        competitorDealerName: bestRow['Dealer Name'] ?? null,

        competitorArea: bestRow.Area ?? null,
        competitorCity: bestRow.City ?? null,

        competitorSource: bestRow['Source Link'] ?? null,

        period: bestRow['Date Range'] ?? '—',
        area: bestRow.Area ?? '—',

        tmlDealers: tataRows,
        competitorDealers: modelRows,

        competitorValueProposition: bestRow['Value Proposition'] ?? null,
        competitorReason: bestRow.Rational ?? null,

        competitorBrandingType: bestRow['Branding Type'] ?? null,
        competitorBrandingMethodology: bestRow['Branding Methodology'] ?? null,

        isTataRow: false,
      });
    });

    // Tata header row — prepended as row 0
    if (!bestTataRow) return competitorMatrix;

    const tataHeaderRow: MarketingComparisonRow = {
      tmlModel,
      competitorModel: tmlModel,
      competitiorOem: bestTataRow.OEM ?? '—',

      tmlMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,
      competitorMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,

      tmlDealerName: bestTataRow['Dealer Name'] ?? null,
      competitorDealerName: bestTataRow['Dealer Name'] ?? null,

      competitorArea: bestTataRow.Area ?? null,
      competitorCity: bestTataRow.City ?? null,

      competitorSource: bestTataRow['Source Link'] ?? null,

      period: bestTataRow['Date Range'] ?? '—',
      area: bestTataRow.Area ?? '—',

      tmlDealers: tataRows,
      competitorDealers: tataRows,

      competitorValueProposition: bestTataRow['Value Proposition'] ?? null,
      competitorReason: bestTataRow.Rational ?? null,

      competitorBrandingType: bestTataRow['Branding Type'] ?? null,
      competitorBrandingMethodology: bestTataRow['Branding Methodology'] ?? null,

      isTataRow: true,
    };

    return [tataHeaderRow, ...competitorMatrix];
  }, [tmlModel, region, city, oem, rangeStart, rangeEnd, apiData]);

  /* ── Exhaustive Table Rows ── */
  const detailedRows = useMemo((): MarketingRow[] => {
    if (!selectedRow) return [];

    return selectedRow.competitorDealers.map((r: MarketingFlat): MarketingRow => ({
      oem: r.OEM ?? '—',
      model: r['Model Name'] ?? '—',
      dealer: r['Dealer Name'] ?? '—',
      area: [r.Area, r.City].filter(Boolean).join(', ') || '—',
      period: r['Date Range'] ?? '—',
      offer: r['Monetary Value'] ?? '—',
      reason: r.Rational ?? '—',
      source: r['Source Link'] ?? '—',
      value_proposition: r['Value Proposition'] ?? '—',
      branding_type: r['Branding Type'] ?? null,
      branding_methodology: r['Branding Methodology'] ?? null,
      offer_breakdown: {
        consumer_offer: r['Consumer Offer'],
        exchange_bonus: r['Exchange Bonus'],
        scrappage: r['Scrappage'],
        corporate: r['Corporate'],
        loyalty_bonus: r['Loyalty Bonus'],
        other_offers: r['Other Offers'],
      },
    }));
  }, [selectedRow]);

  /* ── Reset selection when filters change ── */
  useEffect(() => { setSelectedRow(null); }, [region, city, oem, tmlModel]);
  useEffect(() => { setSelectedRow(null); }, [fromMonth, toMonth]);

  /* ── Refresh ── */
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setSyncTime(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      );
      setIsRefreshing(false);
    }, 400);
  };

  /* ── scroll handler — same pattern as PriceIntelligence ── */
  const handleRowClick = (row: MarketingComparisonRow) => {
    setSelectedRow(cloneRow(row));

    requestAnimationFrame(() => {
      setTimeout(() => {
        if (!exhaustiveRef.current) return;

        const scrollContainer = document.querySelector('[data-content-scroll]') as HTMLElement;

        if (scrollContainer) {
          const filtersHeight = filtersRef.current
            ? filtersRef.current.getBoundingClientRect().height
            : 120;

          let offsetTop = 0;
          let el: HTMLElement | null = exhaustiveRef.current;
          while (el && el !== scrollContainer) {
            offsetTop += el.offsetTop;
            el = el.offsetParent as HTMLElement | null;
          }

          scrollContainer.scrollTo({
            top: offsetTop - filtersHeight - 16,
            behavior: 'smooth',
          });
        } else {
          exhaustiveRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    });
  };

  /* ── Render ── */
  return (
    <div className="min-h-full bg-white">
      <div className="container mx-auto p-4">

        {/* Filters — wrap in ref so we can measure height */}
        <div ref={filtersRef} className="mb-2">
          <div className="bg-white">
            <MarketingFiltersPanel
              region={region} setRegion={setRegion} regions={regions}
              city={city} setCity={setCity} cities={cities}
              oem={oem} setOem={setOem} allOems={allOems}
              tmlModel={tmlModel} setTmlModel={setTmlModel} tmlModels={tmlModels}
              syncTime={syncTime} onRefresh={handleRefresh}
              fromMonth={fromMonth} setFromMonth={setFromMonth}
              toMonth={toMonth} setToMonth={setToMonth}
            />
          </div>
        </div>

        <div className="space-y-3">

          <MarketIntensityMap
            region={region}
            city={city}
            oem={oem}
            tmlModel={tmlModel}
            fromMonth={fromMonth}
            toMonth={toMonth}
          />

          <MarketIntelligenceDashboard
            region={region}
            city={city}
            oem={oem}
            tmlModel={tmlModel}
            fromMonth={fromMonth}
            toMonth={toMonth}
          />

          {/* Comparative Matrix */}
          <div className="bg-gradient-to-br from-white to-blue-50 rounded-xl shadow-sm border border-blue-100 overflow-hidden">
            {/* ── Header — same as PriceIntelligence ── */}
            <div className="px-6 py-1 bg-[#d7deff]">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-black/70 flex items-center gap-3 text-[1.08vw]">
                  <span className="bg-white/20 p-2 rounded-lg">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  COMPARATIVE MATRIX
                </h2>
                <div className="font-semibold text-xs text-black/40">
                  Click any row for other offers
                </div>
              </div>
            </div>

            <div>
              {isMatrixLoading ? (
                <div className="h-[20vh] flex items-center justify-center">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" />
                  </div>
                </div>
              ) : matrixError ? (
                <div className="h-[20vh] flex items-center justify-center text-red-500">
                  <p>{matrixError}</p>
                </div>
              ) : (
              <MarketingComparativeMatrix
                rows={matrixRows}
                selectedRow={selectedRow}
                onRowClick={handleRowClick}
                tmlModel={tmlModel}
                exhaustiveRef={exhaustiveRef}
              />
            )}
            </div>
          </div>

          {/* Exhaustive Matrix */}
          <div
            ref={exhaustiveRef}
            className="rounded-xl shadow-sm border border-emerald-100 overflow-hidden"
          >
            {/* ── Header — same as PriceIntelligence ── */}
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
              <MarketingExhaustiveMatrix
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