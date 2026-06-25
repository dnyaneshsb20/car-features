import { useMemo, forwardRef } from 'react';
import type { MarketingRow } from '../../../types/marketingintelligence';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '../../../components/tooltip';

interface Props {
  data: MarketingRow[];
  selected: boolean;
}

const MarketingExhaustiveMatrix = forwardRef<HTMLDivElement, Props>(({ data, selected }, ref) => {

  /* ── useMemo MUST be before early returns ── */
  const uniqueData = useMemo(() => {
    const map = new Map<string, MarketingRow>();
    for (const item of data ?? []) {
      const key = [
        item.oem ?? '',
        item.model ?? '',
        item.dealer ?? '',
        item.area ?? '',
        item.period ?? '',
        item.offer ?? '',
      ].join('|');
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values());
  }, [data]);

  /* ── Empty state — no row selected yet ── */
  if (!selected) {
    return (
      <div ref={ref} className="h-[20vh] flex flex-col items-center justify-center text-center bg-gradient-to-b from-transparent to-blue-50/30">
        <p>Select a row above to view detailed offers</p>
      </div>
    );
  }

  /* ── Empty state — row selected but no data ── */
  if (!data || data.length === 0) {
    return (
      <div ref={ref} className="h-[20vh] flex flex-col items-center justify-center text-center bg-gradient-to-b from-transparent to-blue-50/30">
        <p>No offers found for this comparison</p>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={100}>
      <div ref={ref} className="h-[45vh] overflow-y-auto w-full">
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
            <tr className="bg-slate-50 text-xs">
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">OEM</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Model</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Disc.</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Value Proposition</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Reason</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Period</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Dealer</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Area</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Branding</th>
              <th className="px-2 py-1.5 text-left font-semibold text-slate-600">Source</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {uniqueData.map((item) => {
              const rowKey = [
                item.oem ?? 'o',
                item.model ?? 'm',
                item.dealer ?? 'd',
                (item.area ?? 'a').replace(/\s+/g, '_').slice(0, 30),
                (item.period ?? 'p').replace(/\s+/g, '_').slice(0, 40),
                item.offer ?? 'v',
              ].join('-');

              /* ── exact same breakdown logic as friend's FriendExhaustiveOffersTable ── */
              const breakdownItems = item.offer_breakdown
                ? [
                    { label: 'Consumer Offer', value: item.offer_breakdown.consumer_offer },
                    { label: 'Exchange Bonus', value: item.offer_breakdown.exchange_bonus },
                    { label: 'Scrappage',      value: item.offer_breakdown.scrappage },
                    { label: 'Corporate',      value: item.offer_breakdown.corporate },
                    { label: 'Loyalty Bonus',  value: item.offer_breakdown.loyalty_bonus },
                    { label: 'Other Offers',   value: item.offer_breakdown.other_offers },
                  ].filter((r) => r.value)
                : [];

              return (
                <Tooltip key={rowKey}>
                  <TooltipTrigger asChild>
                    <tr className="cursor-default transition-all text-xs hover:bg-slate-50">
                      {/* OEM */}
                      <td className="px-2 py-1.5">
                        <span className="block py-0.5 text-[11px] rounded text-center text-white bg-blue-600 truncate">
                          {item.oem}
                        </span>
                      </td>

                      {/* Model */}
                      <td className="px-2 py-1.5">
                        <div className="text-[11px] font-medium text-slate-700 capitalize">
                          {item.model}
                        </div>
                        {item.price_range && (
                          <div className="text-[10px] text-slate-500">{item.price_range}</div>
                        )}
                      </td>

                      {/* Discount */}
                      <td className="px-2 py-1.5">
                        <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded text-[11px] font-medium whitespace-nowrap">
                          {item.offer}
                        </span>
                      </td>

                      {/* Value Proposition */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700">
                        <div className="line-clamp-2">
                          {item.value_proposition || '—'}
                        </div>
                      </td>

                      {/* Reason */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700">
                        {item.reason || '—'}
                      </td>

                      {/* Period */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700">
                        {item.period}
                      </td>

                      {/* Dealer */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700 truncate">
                        {item.dealer}
                      </td>

                      {/* Area */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700">
                        {item.area}
                      </td>

                      {/* Branding */}
                      <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700">
                        <div className="line-clamp-2">
                          {item.branding_type || '—'}
                        </div>
                      </td>

                      {/* Source */}
                      <td className="px-2 py-1.5 text-[11px]">
                        {item.source && item.source !== '—' ? (
                          <a
                            href={item.source}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 font-medium hover:underline"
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
                    {/* Section 1 — Offer Breakdown (exact logic from friend's FriendExhaustiveOffersTable) */}
                    {breakdownItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center px-4 py-2">
                        <p className="text-[11px] text-slate-500 text-center mt-0.5">No other offers are present</p>
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] font-medium text-black mb-1">Offer Breakdown</div>
                        <div className="space-y-1">
                          {breakdownItems.map((r) => (
                            <div key={r.label} className="flex justify-between gap-4">
                              <span className="text-slate-500">{r.label}</span>
                              <span className="font-medium text-slate-700">{r.value}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {/* Divider */}
                    <div className="my-2 border-t border-slate-100" />

                    {/* Section 2 — Branding Method (exact logic from friend's FriendExhaustiveOffersTable) */}
                    <div className="text-[12px] font-bold text-slate-500 mb-1">Branding Method</div>
                    <div className="text-slate-600 text-[11px]">
                      {item.branding_methodology || 'No branding methodology available'}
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
});

MarketingExhaustiveMatrix.displayName = 'MarketingExhaustiveMatrix';
export default MarketingExhaustiveMatrix;