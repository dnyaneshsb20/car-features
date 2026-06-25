import type { MarketingFlat, MarketingComparisonRow } from '../../../types/marketingintelligence';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '../../../components/tooltip';

interface Props {
  rows: MarketingComparisonRow[];
  selectedRow: MarketingComparisonRow | null;
  onRowClick: (row: MarketingComparisonRow) => void;
  tmlModel: string;
  exhaustiveRef?: React.RefObject<HTMLDivElement | null>;
}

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

const isSameRow = (a: MarketingComparisonRow | null, b: MarketingComparisonRow): boolean => {
  if (!a) return false;
  return (
    a.competitorModel === b.competitorModel &&
    a.competitorDealerName === b.competitorDealerName &&
    a.period === b.period
  );
};

export default function MarketingComparativeMatrix({ rows, selectedRow, onRowClick, tmlModel, exhaustiveRef }: Props) {

  if (tmlModel === 'all') {
    return (
      <div className="h-[20vh] flex flex-col items-center justify-center text-center bg-gradient-to-b from-transparent to-blue-50/30">
        <p>Select a Tata model to see comparisons</p>
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <div className="h-[20vh] flex flex-col items-center justify-center text-center bg-gradient-to-b from-transparent to-blue-50/30">
        <p>No matching competitor data found</p>
      </div>
    );
  }

  const handleRowClick = (row: MarketingComparisonRow) => {
    onRowClick(row);
    setTimeout(() => {
      exhaustiveRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  return (
    <TooltipProvider delayDuration={100}>
      <div className="max-h-[45vh] overflow-y-auto w-full">
        <table className="border-collapse w-full table-fixed">
          <colgroup>
            <col style={{ width: '11%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '5%' }} />
          </colgroup>

          <thead>
            <tr className="bg-gradient-to-r from-slate-100 text-xs">
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">OEM</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Model</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Max Dis.</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Value Proposition</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Reason</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Period</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Dealer</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Area</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Branding Type</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Source</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {rows.map((row, i) => {
              const isSelected = isSameRow(selectedRow, row);

              /* ── exact same logic as friend's FriendComparativeMatrix ── */
              const bestDealerRow = row.competitorDealers.reduce<MarketingFlat | null>((best, r) => {
                return parseValue(r['Monetary Value']) > parseValue(best?.['Monetary Value'])
                  ? r : best;
              }, null);

              const breakdown = bestDealerRow ? {
                consumer_offer: bestDealerRow['Consumer Offer'],
                exchange_bonus: bestDealerRow['Exchange Bonus'],
                scrappage:      bestDealerRow['Scrappage'],
                corporate:      bestDealerRow['Corporate'],
                loyalty_bonus:  bestDealerRow['Loyalty Bonus'],
                other_offers:   bestDealerRow['Other Offers'],
              } : null;

              const breakdownItems = breakdown
                ? [
                    { label: 'Consumer Offer', value: breakdown.consumer_offer },
                    { label: 'Exchange Bonus', value: breakdown.exchange_bonus },
                    { label: 'Scrappage',      value: breakdown.scrappage },
                    { label: 'Corporate',      value: breakdown.corporate },
                    { label: 'Loyalty Bonus',  value: breakdown.loyalty_bonus },
                    { label: 'Other Offers',   value: breakdown.other_offers },
                  ].filter((item) => item.value)
                : [];

              const rowBg = isSelected ? 'bg-blue-100' : 'hover:bg-slate-50';

              return (
                <Tooltip key={`${row.competitorModel}-${i}`}>
                  <TooltipTrigger asChild>
                    <tr
                      onClick={() => handleRowClick(row)}
                      className={`cursor-pointer transition-all text-xs ${rowBg}`}
                    >
                      {/* OEM */}
                      <td className="px-2 py-1.5">
                        <span className="block py-0.5 text-[11px] rounded text-center text-white bg-blue-600 truncate">
                          {row.competitiorOem}
                        </span>
                      </td>

                      {/* Model */}
                      <td className="px-2 py-1.5 font-medium text-slate-800 text-[11px]">
                        {row.competitorModel}
                      </td>

                      {/* Max Discount */}
                      <td className="px-2 py-1.5">
                        <span className={`rounded px-1.5 py-0.5 font-medium text-[11px] whitespace-nowrap ${
                          row.competitorMaxOffer ? 'bg-blue-100 text-blue-700' : 'text-slate-400'
                        }`}>
                          {row.competitorMaxOffer || '—'}
                        </span>
                      </td>

                      {/* Value Proposition */}
                      <td className="px-2 py-1.5 text-slate-700 text-[11px] font-medium">
                        <div className="line-clamp-2">
                          {row.competitorValueProposition || '—'}
                        </div>
                      </td>

                      {/* Reason */}
                      <td className="px-2 py-1.5 text-slate-700 font-medium text-[11px]">
                        {row.competitorReason || '—'}
                      </td>

                      {/* Period */}
                      <td className="px-2 py-1.5 text-slate-700 font-medium text-[11px]">
                        {row.period}
                      </td>

                      {/* Dealer */}
                      <td className="px-2 py-1.5 text-slate-700 font-medium text-[11px] truncate">
                        {row.competitorDealerName || '—'}
                      </td>

                      {/* Area */}
                      <td className="px-2 py-1.5 text-slate-700 font-medium text-[11px]">
                        {row.competitorArea || '—'}, {row.competitorCity || '—'}
                      </td>

                      {/* Branding Type */}
                      <td className="px-2 py-1.5 text-slate-700 font-medium text-[11px]">
                        <div className="line-clamp-2">
                          {row.competitorBrandingType || '—'}
                        </div>
                      </td>

                      {/* Source */}
                      <td className="px-2 py-1.5 text-blue-500 font-medium text-[11px]">
                        {row.competitorSource ? (
                          <a
                            href={row.competitorSource}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Source
                          </a>
                        ) : '—'}
                      </td>
                    </tr>
                  </TooltipTrigger>

                  {/* ── ONE combined tooltip: Offer Breakdown + Branding Method ── */}
                  <TooltipContent
                    side="top"
                    className="bg-white border border-slate-200 rounded-lg shadow-xl p-3 text-xs text-slate-800 z-[9999] max-w-[260px]"
                  >
                    {/* Section 1 — Offer Breakdown (exact logic from friend's code) */}
                    {breakdownItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center px-4 py-2">
                        <p className="text-[11px] text-slate-500 text-center mt-0.5">No other offers are present</p>
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] font-medium text-black mb-1">Offer Breakdown</div>
                        <div className="space-y-1">
                          {breakdownItems.map((item) => (
                            <div key={item.label} className="flex justify-between gap-4">
                              <span className="text-slate-500">{item.label}</span>
                              <span className="font-medium text-slate-700">{item.value}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {/* Divider */}
                    <div className="my-2 border-t border-slate-100" />

                    {/* Section 2 — Branding Method (exact logic from friend's code) */}
                    <div className="text-[12px] font-bold text-slate-500 mb-1">Branding Method</div>
                    <div className="text-slate-600 text-[11px]">
                      {row.competitorBrandingMethodology || 'NA'}
                    </div>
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
