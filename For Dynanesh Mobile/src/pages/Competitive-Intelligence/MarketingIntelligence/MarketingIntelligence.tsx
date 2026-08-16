import React, { useState, useMemo, useEffect } from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import { Network, Menu, TrendingUp, ExternalLink } from 'lucide-react-native';
import { marketingintelligencedata } from '../../../data/marketingintelligence-data';
import type { MarketingFlat, MarketingComparisonRow, MarketingRow } from '../../../types/marketingintelligence';
import MarketingFiltersPanel from './MarketingFiltersPanel';
import MarketingComparativeMatrix from './MarketingComparativeMatrix';
import MarketingExhaustiveMatrix from './MarketingExhaustiveMatrix';
import MarketIntensityMap from './MarketIntensityMap';
import MarketIntelligenceDashboard from './MarketIntelligenceDashboard';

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

const TML_MODELS = ['Altroz', 'Punch', 'Nexon', 'Sierra', 'Harrier', 'Safari'];

interface MarketingIntelligenceProps {
  onToggleSidebar?: () => void;
}

export default function MarketingIntelligence({ onToggleSidebar }: MarketingIntelligenceProps) {
  const [region, setRegion] = useState('all');
  const [city, setCity] = useState('all');
  const [oem, setOem] = useState('all');
  const [tmlModel, setTmlModel] = useState('all');
  const [selectedRow, setSelectedRow] = useState<MarketingComparisonRow | null>(null);

  const now = new Date();
  const targetDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const toMonthDefault = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`;
  const fromDate = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const fromMonthDefault = `${fromDate.getFullYear()}-${String(fromDate.getMonth() + 1).padStart(2, '0')}`;
  const [fromMonth, setFromMonth] = useState(fromMonthDefault);
  const [toMonth, setToMonth] = useState(toMonthDefault);

  /* ── Dropdown Options ── */
  const regions = useMemo((): string[] => {
    const set = new Set<string>();
    (marketingintelligencedata as MarketingFlat[]).forEach((r) => { if (r.Region) set.add(r.Region); });
    return ['all', ...Array.from(set)];
  }, []);

  const cities = useMemo((): string[] => {
    const set = new Set<string>();
    (marketingintelligencedata as MarketingFlat[]).forEach((r) => {
      if (r.City && (region === 'all' || r.Region === region)) set.add(r.City);
    });
    return ['all', ...Array.from(set)];
  }, [region]);

  const allOems = useMemo((): string[] => {
    const set = new Set<string>();
    (marketingintelligencedata as MarketingFlat[]).forEach((r) => {
      if (r.OEM && !normalize(r.OEM).includes('tata')) set.add(r.OEM);
    });
    return ['all', ...Array.from(set)];
  }, []);

  const allMonths = useMemo((): string[] => {
    const set = new Set<string>();
    (marketingintelligencedata as MarketingFlat[]).forEach((r) => {
      const year = r.Year;
      const monthStr = r.Month?.toLowerCase();
      if (year && monthStr && MONTH_MAP[monthStr]) {
        set.add(`${year}-${String(MONTH_MAP[monthStr]).padStart(2, '0')}`);
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, []);

  /* ── Date Filter Indices ── */
  let rangeStart = monthInputToIndex(fromMonth);
  let rangeEnd = monthInputToIndex(toMonth);
  if (rangeStart !== null && rangeEnd !== null && rangeStart > rangeEnd) {
    [rangeStart, rangeEnd] = [rangeEnd, rangeStart];
  }

  /* ── Matrix Logic ── */
  const matrixRows = useMemo((): MarketingComparisonRow[] => {
    if (tmlModel === 'all') return [];

    const competitorRows = (marketingintelligencedata as MarketingFlat[]).filter((r) => {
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

    const tataRows = (marketingintelligencedata as MarketingFlat[]).filter((r) => {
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

    let bestTataRow: MarketingFlat | undefined = undefined;
    tataRows.forEach((r) => {
      if (!bestTataRow) { bestTataRow = r; return; }
      if (parseValue(r['Monetary Value']) > parseValue(bestTataRow!['Monetary Value'])) bestTataRow = r;
    });
    const bestTataValue = bestTataRow ? parseValue((bestTataRow as MarketingFlat)['Monetary Value']) : 0;

    const modelGroups = new Map<string, MarketingFlat[]>();
    competitorRows.forEach((r) => {
      const key = normalize(r['Model Name']);
      if (!modelGroups.has(key)) modelGroups.set(key, []);
      modelGroups.get(key)!.push(r);
    });

    const competitorMatrix: MarketingComparisonRow[] = [];
    modelGroups.forEach((modelRows) => {
      let bestRow: MarketingFlat | undefined = undefined;
      modelRows.forEach((r) => {
        if (!bestRow) { bestRow = r; return; }
        if (parseValue(r['Monetary Value']) > parseValue(bestRow!['Monetary Value'])) bestRow = r;
      });
      if (!bestRow) return;
      const safeRow = bestRow as MarketingFlat;

      competitorMatrix.push({
        tmlModel,
        competitorModel: safeRow['Model Name'] ?? '—',
        competitiorOem: safeRow.OEM ?? '—',
        tmlMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,
        competitorMaxOffer: `${parseValue(safeRow['Monetary Value']).toFixed(2)}L`,
        tmlDealerName: (bestTataRow as MarketingFlat | undefined)?.['Dealer Name'] ?? null,
        competitorDealerName: safeRow['Dealer Name'] ?? null,
        competitorArea: safeRow.Area ?? null,
        competitorCity: safeRow.City ?? null,
        competitorSource: safeRow['Source Link'] ?? null,
        period: safeRow['Date Range'] ?? '—',
        area: safeRow.Area ?? '—',
        tmlDealers: tataRows,
        competitorDealers: modelRows,
        competitorValueProposition: safeRow['Value Proposition'] ?? null,
        competitorReason: safeRow.Rational ?? null,
        competitorBrandingType: safeRow['Branding Type'] ?? null,
        competitorBrandingMethodology: safeRow['Branding Methodology'] ?? null,
        isTataRow: false,
      });
    });

    if (!bestTataRow) return competitorMatrix;
    const tataSafe = bestTataRow as MarketingFlat;
    const tataHeaderRow: MarketingComparisonRow = {
      tmlModel,
      competitorModel: tmlModel,
      competitiorOem: tataSafe.OEM ?? '—',
      tmlMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,
      competitorMaxOffer: bestTataValue ? `${bestTataValue.toFixed(2)}L` : null,
      tmlDealerName: tataSafe['Dealer Name'] ?? null,
      competitorDealerName: tataSafe['Dealer Name'] ?? null,
      competitorArea: tataSafe.Area ?? null,
      competitorCity: tataSafe.City ?? null,
      competitorSource: tataSafe['Source Link'] ?? null,
      period: tataSafe['Date Range'] ?? '—',
      area: tataSafe.Area ?? '—',
      tmlDealers: tataRows,
      competitorDealers: tataRows,
      competitorValueProposition: tataSafe['Value Proposition'] ?? null,
      competitorReason: tataSafe.Rational ?? null,
      competitorBrandingType: tataSafe['Branding Type'] ?? null,
      competitorBrandingMethodology: tataSafe['Branding Methodology'] ?? null,
      isTataRow: true,
    };

    return [tataHeaderRow, ...competitorMatrix];
  }, [tmlModel, region, city, oem, rangeStart, rangeEnd]);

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
      value_proposition: r['Value Proposition'] ?? null,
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

  useEffect(() => { setSelectedRow(null); }, [region, city, oem, tmlModel]);

  const handleRowClick = (row: MarketingComparisonRow) => {
    setSelectedRow({ ...row });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* HEADER */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12, marginBottom: 12, paddingBottom: 8, borderBottomWidth: 2, borderBottomColor: '#2563eb' }}>
        {onToggleSidebar && (
          <TouchableOpacity onPress={onToggleSidebar} style={{ marginRight: 8 }}>
            <Menu color="#2563eb" size={24} />
          </TouchableOpacity>
        )}
        <Network color="#2563eb" size={22} />
        <Text style={{ fontSize: 20, color: '#1f2937', fontWeight: '700', marginLeft: 8 }}>Marketing Intelligence</Text>
      </View>

      <View style={{ paddingHorizontal: 16 }}>

        {/* 1. Filters */}
        <MarketingFiltersPanel
          region={region} setRegion={setRegion} regions={regions}
          city={city} setCity={setCity} cities={cities}
          oem={oem} setOem={setOem} allOems={allOems}
          tmlModel={tmlModel} setTmlModel={setTmlModel} tmlModels={TML_MODELS}
          fromMonth={fromMonth} setFromMonth={setFromMonth}
          toMonth={toMonth} setToMonth={setToMonth} allMonths={allMonths}
        />

        {/* 2. Intensity Map */}
        <MarketIntensityMap
          region={region} city={city} oem={oem}
          tmlModel={tmlModel} fromMonth={fromMonth} toMonth={toMonth}
        />

        {/* 3. Dashboard (KPIs + Charts) */}
        <MarketIntelligenceDashboard
          region={region} city={city} oem={oem}
          tmlModel={tmlModel} fromMonth={fromMonth} toMonth={toMonth}
        />

        {/* 4. Comparative Matrix */}
        <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden', marginBottom: 12 }}>
          <View style={{ backgroundColor: '#d7deff', paddingHorizontal: 12, paddingVertical: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TrendingUp size={16} color="#1e293b" />
                <Text style={{ fontWeight: '700', fontSize: 13, color: '#1e293b', marginLeft: 6 }}>COMPARATIVE MATRIX</Text>
              </View>
              <Text style={{ fontSize: 10, color: '#64748b' }}>Tap row for details</Text>
            </View>
          </View>
          <MarketingComparativeMatrix
            rows={matrixRows}
            selectedRow={selectedRow}
            onRowClick={handleRowClick}
            tmlModel={tmlModel}
          />
        </View>

        {/* 5. Exhaustive Matrix */}
        <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden', marginBottom: 24 }}>
          <View style={{ backgroundColor: '#dedeff', paddingHorizontal: 12, paddingVertical: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ExternalLink size={16} color="#1e293b" />
              <Text style={{ fontWeight: '700', fontSize: 13, color: '#1e293b', marginLeft: 6 }}>EXHAUSTIVE MATRIX</Text>
              {selectedRow && (
                <Text style={{ fontSize: 11, color: '#475569', marginLeft: 8 }}>— {selectedRow.competitorModel}</Text>
              )}
            </View>
          </View>
          <View>
            <MarketingExhaustiveMatrix
              data={detailedRows}
              selected={!!selectedRow}
            />
          </View>
        </View>

      </View>
    </ScrollView>
  );
}
