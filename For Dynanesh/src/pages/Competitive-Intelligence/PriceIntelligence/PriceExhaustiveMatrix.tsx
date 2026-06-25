import { useMemo } from 'react';
import type { FlatRow } from "../../../types/priceintelligence";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "../../../components/tooltip";
import { Frown } from 'lucide-react';

interface Props {
  data: FlatRow[];
  selected: boolean;
}

const formatL = (n?: number | null) => {
  if (n == null) return '—';
  return `${(n / 100000).toFixed(2)}L`;
};

const formatAnyMoney = (n?: number | null) => {
  if (n == null) return '—';
  if (n >= 100000) return formatL(n);
  return `₹${n.toLocaleString()}`;
};

// ✅ FIX: better string cleaning + parseFloat + filter zeros
const parseValue = (val: any): number | string | null => {
  if (val == null) return null;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.-]/g, ''); // ✅ removes ALL non-numeric chars
    const num = parseFloat(cleaned);             // ✅ parseFloat handles decimals better
    return isNaN(num) ? val.trim() : num;        // ✅ return trimmed string if not number
  }
  return null;
};

// ✅ FIX: filter out zero values
const extractOtherOffers = (other: any): { label: string; value: number | string }[] => {
  if (!other) return [];
  if (typeof other === 'number') {
    return other > 0 ? [{ label: 'Other Offers', value: other }] : []; // ✅ filter zero
  }
  if (typeof other === 'string') {
    const parsed = parseValue(other);
    return typeof parsed === 'number' && parsed > 0
      ? [{ label: 'Other Offers', value: parsed }]
      : [];
  }
  if (typeof other === 'object') {
    return Object.entries(other)
      .map(([k, v]) => {
        const parsed = parseValue(v);
        return parsed == null ? null : { label: k, value: parsed };
      })
      .filter(Boolean) as { label: string; value: number | string }[];
  }
  return [];
};

export default function PriceExhaustiveMatrix({ data, selected }: Props) {

  // ✅ CRITICAL FIX: useMemo MUST be before any early returns
  const uniqueData = useMemo(() => {
    const map = new Map<string, FlatRow>();
    for (const item of data ?? []) {
      const key = `${item.Manufacturer ?? ''}|${item.Model ?? ''}|${item.Fuel ?? ''}|${item.Transmission ?? ''}|${item["Offer Month & Year"] ?? ''}|${item["Total Benefit Upto (A+B+C+D+E)"] ?? ''}`;
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values());
  }, [data]);

  // ✅ Early returns AFTER hooks
  if (!selected) {
    return (
      <div className="text-center py-12 text-slate-500">
        Select a row above to view detailed offers
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        No offers found for this comparison
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={100}>
      <div className="w-full bg-white">
        {/* ✅ EXACT same table-fixed + EXACT same colgroup widths */}
        <table className="w-full border-collapse table-fixed">
          <colgroup>
            <col style={{ width: '130px' }} />
            <col style={{ width: '150px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '150px' }} />
            <col style={{ width: '140px' }} />
            <col style={{ width: '100px' }} />
          </colgroup>
          <thead>
            <tr className="bg-slate-50 text-xs uppercase text-slate-600">
              <th className="p-2 text-left font-semibold">OEM</th>
              <th className="p-2 text-left font-semibold">Model</th>
              <th className="p-2 text-left font-semibold">Fuel</th>
              <th className="p-2 text-left font-semibold">Transmission</th>
              <th className="p-2 text-left font-semibold">Total Benefit</th>
              <th className="p-2 text-left font-semibold">Period</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {uniqueData.map((item, idx) => {
              const key = `${item.Manufacturer ?? 'o'}-${item.Model ?? 'm'}-${String(item["Offer Month & Year"] ?? 'x')}-${idx}`;
              const competitorTotal = Number(item["Total Benefit Upto (A+B+C+D+E)"] ?? 0);
              // const tataOffer = Number(item["Monthly Total Offer"] ?? 0);
              // const diff = (competitorTotal || 0) - (tataOffer || 0);

              const otherOffers = extractOtherOffers(item["Other Offers (E)"]);
              const breakdown = [
                { k: "Consumer Offer (A)", label: "Consumer Offer", v: parseValue(item["Consumer Offer (A)"]) },
                { k: "Exchange Bonus (B)", label: "Exchange Bonus", v: parseValue(item["Exchange Bonus (B)"]) },
                { k: "Corporate (C)",      label: "Corp./Gov./Professionals/Ref. Cust. (C)",      v: parseValue(item["Corp./Gov./Professionals/Ref. Cust. (C)"]) },
                { k: "Loyalty Bonus (D)",  label: "Loyalty Bonus",  v: parseValue(item["Loyalty Bonus (D)"]) },
                ...otherOffers.map(o => ({ k: o.label, label: o.label, v: o.value }))
              ].filter(x => x.v != null && Number(x.v) !== 0);

              const isTata = item.Manufacturer && item.Manufacturer.toLowerCase() === 'tata';
              const accentColor = isTata ? '#059669' : '#2563eb';

              return (
                <Tooltip key={key}>
                  <TooltipTrigger asChild>
                    <tr className="cursor-pointer transition-all text-xs hover:bg-slate-50">
                      <td className="p-2">
                        <span
                          className="px-2 py-0.5 text-xs font-semibold rounded text-white block w-full text-center truncate"
                          style={{ backgroundColor: accentColor }}
                        >
                          {item.Manufacturer}
                        </span>
                      </td>
                      <td className="p-2 text-xs font-medium text-slate-500 truncate">
                        {item.Model}
                      </td>
                      <td className="p-2 text-xs font-medium truncate">
                        {item.Fuel || '—'}
                      </td>
                      <td className="p-2 text-xs font-medium text-slate-500 truncate">
                        {item.Transmission || '—'}
                      </td>
                      <td className="p-2 text-xs font-medium truncate"
                        style={{ color: accentColor }}>
                        {competitorTotal ? formatL(competitorTotal) : '—'}
                      </td>
                      <td className="p-2 text-xs font-medium text-slate-500 truncate">
                        {item["Offer Month & Year"] || '—'}
                      </td>
                    </tr>
                  </TooltipTrigger>
                  {/* ✅ FIX: Always render TooltipContent — show empty state when no breakdown */}
                  <TooltipContent side="top" className="bg-white border border-slate-200 rounded-lg shadow-xl p-3 text-xs text-slate-800">
                    <div className="text-xs font-semibold text-slate-700 mb-2">Breakdown</div>
                    {breakdown.length > 0 ? (
                      <div className="space-y-1.5">
                        {breakdown.map(b => (
                          <div key={b.k} className="flex justify-between gap-4">
                            <span className="text-slate-600">{b.label}</span>
                            <span className="font-medium text-slate-800">{formatAnyMoney(Number(b.v))}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      // ✅ FIX: Empty state like friend's UI
                      <div className="flex flex-col items-center justify-center px-4 py-2">
                        <Frown className="w-8 h-8 text-blue-300 mb-2" />
                        <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Sorry!</p>
                        <p className="text-[11px] text-slate-500 text-center mt-0.5">No other offers are present</p>
                      </div>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </tbody>
        </table>
      </div>
    </TooltipProvider>
  );
}
