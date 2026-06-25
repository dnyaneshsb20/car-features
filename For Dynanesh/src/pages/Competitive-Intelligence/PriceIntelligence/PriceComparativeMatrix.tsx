import type { PriceComparisonRow, FlatRow } from "../../../types/priceintelligence";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "../../../components/tooltip";
import { Frown } from 'lucide-react';


interface Props {
  rows: PriceComparisonRow[];
  selectedRow: PriceComparisonRow | null;
  onRowClick: (row: PriceComparisonRow) => void;
  tmlModel?: string;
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

const pickBestComp = (rows: FlatRow[] | undefined) => {
  if (!rows || rows.length === 0) return null;
  let best: FlatRow | null = null;
  let bestVal = -Infinity;
  for (const r of rows) {
    const v = Number(r["Total Benefit Upto (A+B+C+D+E)"] ?? -Infinity);
    if (!isNaN(v) && v > bestVal) { bestVal = v; best = r; }
  }
  return best;
};

// const pickBestTata = (rows: FlatRow[] | undefined) => {
//   if (!rows || rows.length === 0) return null;
//   let best: FlatRow | null = null;
//   let bestVal = -Infinity;
//   for (const r of rows) {
//     const v = Number(r["Monthly Total Offer"] ?? -Infinity);
//     if (!isNaN(v) && v > bestVal) { bestVal = v; best = r; }
//   }
//   return best;
// };


// ✅ FIX: add string type handling
const extractOtherOffers = (other: any): { label: string; value: number }[] => {
  if (!other) return [];
  if (typeof other === "number") {
    return other > 0 ? [{ label: "Other Offers", value: other }] : [];
  }
  if (typeof other === "string") { // ✅ ADD string handling
    const n = Number(other.replace(/[₹,\s]/g, ''));
    return isNaN(n) || n === 0 ? [] : [{ label: "Other Offers", value: n }];
  }
  if (typeof other === "object") {
    return Object.entries(other)
      .map(([label, value]) => ({ label, value: Number(value) }))
      .filter(x => !isNaN(x.value) && x.value > 0);
  }
  return [];
};

export default function PriceComparativeMatrix({ rows, selectedRow, onRowClick }: Props) {
  const isSameRow = (a: PriceComparisonRow | null, b: PriceComparisonRow) => {
    if (!a) return false;
    return (
      a.competitorModel === b.competitorModel &&
      a.competitiorOem === b.competitiorOem &&
      a.period === b.period &&
      a.tmlModel === b.tmlModel
    );
  };

  if (!rows || rows.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        <p>No matching competitor data found</p>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={100}>
      <div className="w-full bg-white">
        <div className="max-h-[42vh] overflow-y-auto">
          {/* ✅ table-fixed so column widths are respected */}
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
                <th className="p-2 text-left font-semibold">Max Total Benefit</th>
                <th className="p-2 text-left font-semibold">Period</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-50">
              {rows.map((row, i) => {
                const isSelected = isSameRow(selectedRow, row);
                const bestCompFlat = pickBestComp(row.competitorRows);
                // const bestTataFlat = pickBestTata(row.tmlRows) ?? bestCompFlat;

                const compTotalRaw = bestCompFlat
                  ? Number(bestCompFlat["Total Benefit Upto (A+B+C+D+E)"] ?? 0)
                  : 0;

                // ✅ FIX: collect ALL unique fuels and transmissions from all competitor rows
                const fuels = [...new Set(
                  (row.competitorRows ?? []).map(r => r.Fuel).filter(Boolean)
                )].join(' & ');

                const transmissions = [...new Set(
                  (row.competitorRows ?? []).map(r => r.Transmission).filter(Boolean)
                )].join(' & ');

                const otherOffers = extractOtherOffers(bestCompFlat?.["Other Offers (E)"]);
                const compBreakdown = [
                  { k: "Consumer Offer (A)", label: "Consumer Offer", v: bestCompFlat?.["Consumer Offer (A)"] ?? null },
                  { k: "Exchange Bonus (B)", label: "Exchange Bonus", v: bestCompFlat?.["Exchange Bonus (B)"] ?? null },
                  { k: "Corporate (C)",      label: "Corp./Gov./Professionals/Ref. Cust. (C)",      v: bestCompFlat?.["Corp./Gov./Professionals/Ref. Cust. (C)"] ?? null },
                  { k: "Loyalty Bonus (D)",  label: "Loyalty Bonus",  v: bestCompFlat?.["Loyalty Bonus (D)"] ?? null },
                  ...otherOffers.map(o => ({ k: o.label, label: o.label, v: o.value }))
                ].filter(x => x.v != null && !isNaN(Number(x.v)) && Number(x.v) !== 0); // ✅ FIX: add isNaN check

                return (
                  <Tooltip key={`${row.tmlModel}-${row.competitorModel}-${i}`}>
                    <TooltipTrigger asChild>
                      <tr
                        onClick={() => onRowClick(row)}
                        className={`cursor-pointer transition-all text-xs ${isSelected ? 'bg-blue-100' : 'hover:bg-slate-50'}`}
                      >
                        <td className="p-2">
                          <span className="px-2 py-0.5 text-xs font-semibold rounded text-white bg-blue-600 block w-full text-center truncate">
                            {row.competitiorOem || '—'}
                          </span>
                        </td>
                        <td className="p-2 font-medium text-slate-800 truncate">
                          {row.competitorModel}
                        </td>
                        <td className="p-2 font-medium text-slate-800 truncate">
                          {fuels || '—'}
                        </td>
                        <td className="p-2 text-slate-700 font-medium truncate">
                          {transmissions || '—'}
                        </td>
                        <td className="p-2 font-semibold">
                          <span className={`rounded px-2.5 py-1 font-medium ${
                            compTotalRaw > 0 ? 'bg-blue-100 text-blue-700' : 'text-slate-400'
                          }`}>
                            {compTotalRaw > 0 ? formatL(compTotalRaw) : '—'}
                          </span>
                        </td>
                        <td className="p-2 text-slate-500 font-medium truncate">
                          {row.period || '—'}
                        </td>
                      </tr>
                    </TooltipTrigger>

                    {/* ✅ FIX: Always render TooltipContent — show empty state when no breakdown */}
                    <TooltipContent side="top" className="bg-white border border-slate-200 rounded-lg shadow-xl p-3 text-xs text-slate-800">
                      {compBreakdown.length > 0 ? (
                        <>
                          <div className="text-xs font-semibold text-slate-700 mb-2">Competitor Benefits</div>
                          <div className="space-y-1.5">
                            {compBreakdown.map(b => (
                              <div key={b.k} className="flex justify-between gap-4">
                                <span className="text-slate-600">{b.label}</span>
                                <span className="font-medium text-slate-800">{formatAnyMoney(Number(b.v))}</span>
                              </div>
                            ))}
                          </div>
                        </>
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
      </div>
    </TooltipProvider>
  );
}
