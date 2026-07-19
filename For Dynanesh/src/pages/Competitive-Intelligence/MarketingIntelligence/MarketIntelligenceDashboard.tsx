/**
 * OfferIntelligenceDashboard.tsx
 * ==============================
 *
 * API-powered Offer Intelligence Dashboard.
 * Inserted directly below the Leaflet Map section inside OfferLandscapeDashboard.
 *
 * ── Integration approach ────────────────────────────────────────────────────
 * This component receives the same filter props already used by the Leaflet Map
 * (region, city, oem, tmlModel, fromMonth, toMonth) and translates them into
 * the Offer Intelligence API's query parameters using the same mapping
 * convention established in LeafletMapComponent.tsx:
 *
 *   Website filter  →  API param  →  Notes
 *   ─────────────────────────────────────────────────────────────────────────
 *   region          →  region[]   →  single value → single array entry
 *   city            →  city[]     →  single value → single array entry
 *   oem             →  oem[]      →  single value → single array entry
 *   tmlModel        →  model[]    →  Tata model name only (no expansion needed;
 *                                    the graph_api uses model= for view-mode
 *                                    detection, not competitor expansion)
 *   fromMonth /     →  (not sent) →  The graph_api uses the most recent 3
 *   toMonth                          months internally (recent_3); it does not
 *                                    accept a date range param. The date-range
 *                                    filter continues to drive the Map / Matrix.
 *
 * The API call is made to GRAPH_API_BASE_URL which defaults to
 * VITE_GRAPH_API_URL env var (falls back to localhost:8001 so it does not
 * collide with the Map API on 8000).
 *
 * ── Rendering ───────────────────────────────────────────────────────────────
 * The component renders:
 *   • 3 KPI cards  (Tata Max Offer / Comp. Max Offer / Competitors Tracked  OR
 *                   Max Offer / OEMs Tracked / Models Tracked in custom view)
 *   • Line chart   – Max Offer 3-Month Trend (Chart.js via CDN)
 *   • Bar chart    – Offer Volume Comparison  (Chart.js via CDN)
 *
 * Chart.js is loaded once from CDN to avoid bundling it twice alongside any
 * existing Chart.js usage in the project.
 *
 * ── State synchronisation ───────────────────────────────────────────────────
 * No new filter state is introduced. All state lives in OfferLandscapeDashboard
 * and flows down as props — identical to the pattern used by LeafletMapComponent.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { BarChart2, TrendingUp, AlertCircle, Loader2 } from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '../../../components/accordion';

// ─── API BASE URL ─────────────────────────────────────────────────────────────
// Paste your hosted Render URL here when deploying the backend
import { API_BASE_URL as BASE_URL } from './MarketingIntelligence';
// const BASE_URL = "http://127.0.0.1:8000";

// ─── Types ───────────────────────────────────────────────────────────────────

interface KpiCardData {
  display: string;
  sub_label: string;
  value?: number;
  best_model?: string;
  model_list?: { oem: string; model: string }[];
  oem_count?: number;
}

interface KpisCompetitor {
  tata_max_offer: KpiCardData;
  comp_max_offer: KpiCardData;
  competitors_tracked: KpiCardData;
}

interface KpisCustom {
  max_offer: KpiCardData;
  oems_tracked: KpiCardData;
  models_tracked: KpiCardData;
}

interface ChartDataset {
  label: string;
  data: (number | null)[];
  borderColor?: string;
  backgroundColor?: string;
  borderWidth?: number;
  pointRadius?: number;
  borderDash?: number[];
  spanGaps?: boolean;
  fill?: boolean;
  tension?: number;
  isTata?: boolean;
  borderRadius?: number;
  borderSkipped?: boolean;
  pointBackgroundColor?: string;
}

interface ChartPayload {
  labels: string[];
  y_label: string;
  datasets: ChartDataset[];
  full_labels?: string[];
}

interface DashboardPayload {
  view_mode: 'competitor' | 'custom_oem';
  active_model?: string;
  months: string[];
  kpis: KpisCompetitor | KpisCustom;
  charts: {
    max_offer_trend: ChartPayload;
    offer_volume_comparison: ChartPayload;
  };
}

// ─── Props ───────────────────────────────────────────────────────────────────

export interface OfferIntelligenceDashboardProps {
  // ── Same filter props as LeafletMapComponent ──────────────────────────────
  region: string;   // 'all' | specific region name
  city: string;   // 'all' | specific city name
  oem: string;   // 'all' | specific OEM name
  tmlModel: string;   // 'all' | specific Tata model name
  fromMonth: string;   // "YYYY-MM"  (not forwarded to this API; kept for signature symmetry)
  toMonth: string;   // "YYYY-MM"  (not forwarded to this API)
}

// ─── Filter mapping ───────────────────────────────────────────────────────────
/**
 * websiteFiltersToGraphApiParams
 * ──────────────────────────────
 * Translates the website's single-value filter state into the multi-value
 * query params expected by the Offer Intelligence API (/api/dashboard).
 *
 * The graph_api uses:
 *   region[]  city[]  oem[]  model[]
 *
 * Note on tmlModel:
 *   Unlike the Map API (which needs the full competitive set to draw city
 *   circles), the graph_api uses the Tata model name alone in model[] to
 *   detect "competitor view" and pick the right competitor segment.
 *   Sending only the Tata model name is the correct and intended usage per
 *   the API README's filter-mapping table.
 */
function websiteFiltersToGraphApiParams(
  region: string,
  city: string,
  oem: string,
  tmlModel: string,
  fromMonth: string,
  toMonth: string,
): { params: URLSearchParams; body: any } {
  const params = new URLSearchParams();
  const body: any = {};

  if (region && region !== 'all') body.region = [region];
  if (city && city !== 'all') body.city = [city];
  if (oem && oem !== 'all') body.oem = [oem];
  if (tmlModel && tmlModel !== 'all') body.model = [tmlModel];

  // Handle Date Range (Periods)
  if (fromMonth && toMonth) {
    const periods: string[] = [];
    let [cy, cm] = fromMonth.split('-').map(Number);
    const [endY, endM] = toMonth.split('-').map(Number);
    while (cy * 100 + cm <= endY * 100 + endM) {
      periods.push(`${cy}-${String(cm).padStart(2, '0')}`);
      cm++;
      if (cm > 12) { cm = 1; cy++; }
    }
    if (periods.length) body.period = periods;
  }

  return { params, body };
}

// ─── Chart.js CDN loader ──────────────────────────────────────────────────────
// Loaded once; subsequent calls return the cached promise.
let chartJsLoadPromise: Promise<void> | null = null;

function loadChartJs(): Promise<void> {
  if (chartJsLoadPromise) return chartJsLoadPromise;
  chartJsLoadPromise = new Promise<void>((resolve, reject) => {
    if ((window as any).Chart) { resolve(); return; }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js';
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return chartJsLoadPromise;
}

// ─── Skeleton / Loading ───────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-3 py-2 animate-pulse">
      <div className="h-3 w-24 bg-gray-200 rounded mb-3" />
      <div className="h-8 w-20 bg-gray-200 rounded mb-2" />
      <div className="h-3 w-32 bg-gray-200 rounded" />
    </div>
  );
}

function SkeletonChart() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 animate-pulse">
      <div className="h-4 w-40 bg-gray-200 rounded mb-4" />
      <div className="h-48 bg-gray-100 rounded" />
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  display: string;
  subLabel: string;
  accent: string;  // Tailwind colour class e.g. 'text-orange-600'
  bgAccent: string;  // e.g. 'bg-orange-50'
  icon: React.ReactNode;
}

function KpiCard({ label, display, subLabel, accent, bgAccent, icon }: KpiCardProps) {
  return (
    <div className={`rounded-xl border border-gray-100 shadow-sm px-3 py-2 ${bgAccent} flex flex-col gap-1`}>
      <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold uppercase tracking-wide">
        {icon}
        {label}
      </div>
      <div className={`text-2xl font-bold ${accent}`}>{display}</div>
      <div className="text-xs text-gray-500 leading-snug">{subLabel}</div>
    </div>
  );
}

// ─── Chart wrapper (renders a Chart.js canvas) ────────────────────────────────

interface ChartPanelProps {
  title: string;
  payload: ChartPayload;
  type: 'line' | 'bar';
  chartKey: string; // forces re-mount when filters change
}

function ChartPanel({ title, payload, type, chartKey }: ChartPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  // Load Chart.js then flag ready
  useEffect(() => {
    loadChartJs().then(() => setReady(true)).catch(console.error);
  }, []);

  // Destroy previous instance and re-create whenever data or type changes
  useEffect(() => {
    if (!ready || !canvasRef.current) return;
    const Chart = (window as any).Chart;
    if (!Chart) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    const isLine = type === 'line';

    const customPlugins: any[] = [];
    if (!isLine) {
      customPlugins.push({
        id: 'topLabels',
        afterDatasetsDraw(chart: any) {
          const { ctx } = chart;
          chart.data.datasets.forEach((dataset: any, i: number) => {
            const meta = chart.getDatasetMeta(i);
            if (!meta.hidden) {
              meta.data.forEach((element: any, index: number) => {
                const dataString = dataset.data[index] !== null ? dataset.data[index].toString() : '';
                if (!dataString) return;

                ctx.fillStyle = '#64748b';
                ctx.font = 'bold 11px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';

                const position = element.tooltipPosition ? element.tooltipPosition() : { x: element.x, y: element.y };
                ctx.fillText(dataString, position.x, position.y - 4);
              });
            }
          });
        }
      });
    }

    // For bar charts, strip OEM brand prefixes and wrap long names
    let processedLabels: any[] = payload.labels;
    if (!isLine) {
      // Use full_labels if available (non-truncated), otherwise fall back to labels
      const sourceLabels = (payload.full_labels && payload.full_labels.length > 0)
        ? payload.full_labels
        : payload.labels;
      console.log('[BarChart] Raw labels:', JSON.stringify(payload.labels));
      console.log('[BarChart] Full labels:', JSON.stringify(payload.full_labels));
      processedLabels = sourceLabels.map((label: any) => {
        const raw = Array.isArray(label) ? label.join(' ') : String(label);
        // Strip brand prefix — also handle trailing … (truncated labels)
        const name = raw
          .replace(/^(Maruti Suzuki|Maruti|Suzuki|Tata|Hyundai|Toyota|Kia|Mahindra|Honda|Renault|Volkswagen|Skoda|MG|Nissan|Jeep)[\s…]+/i, '')
          .trim();
        // If nothing left after stripping (label was fully truncated), keep original minus brand
        if (!name || name === '…') {
          // Try to get something meaningful - strip just the first brand word
          const fallback = raw.replace(/^(Maruti Suzuki|Maruti|Suzuki|Tata|Hyundai|Toyota|Kia|Mahindra|Honda|Renault|Volkswagen|Skoda|MG|Nissan|Jeep)\s*/i, '').replace(/…$/, '').trim();
          return fallback || raw;
        }
        const words = name.split(' ');
        return words.length > 1 ? words : name;
      });
      console.log('[BarChart] Processed labels:', JSON.stringify(processedLabels));
    }

    chartRef.current = new Chart(ctx, {
      type,
      data: {
        labels:   processedLabels,
        datasets: payload.datasets,
      },
      plugins: customPlugins,
      options: {
        layout: {
          padding: { top: 20 }
        },
        responsive: true,
        maintainAspectRatio: true,
        animation: { duration: 400 },
        elements: {
          point: {
            backgroundColor: function (context: any) {
              return context.dataset.borderColor;
            }
          }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: { size: 11 },
              usePointStyle: true,
            },
          },
          tooltip: {
            enabled: isLine,
            mode: isLine ? 'index' : 'nearest',
            intersect: isLine ? false : true,
            callbacks: {
              label: (ctx: any) => {
                const v = ctx.parsed.y ?? ctx.parsed;
                if (v == null) return `${ctx.dataset.label}: —`;
                return isLine
                  ? `${ctx.dataset.label}: ₹${parseFloat(Number(v).toFixed(2))}L`
                  : `${ctx.dataset.label}: ${v}`;
              },
            },
          },
        },
        scales: {
          x: {
            offset: true,
            grid: { color: 'rgba(0,0,0,0.04)' },
            ticks: {
              font: { size: 11 },
              maxRotation: 0,
              minRotation: 0,
              autoSkip: false,
            },
          },
          y: {
            grace: '10%',
            min: 0,
            grid: { color: 'rgba(0,0,0,0.04)' },
            ticks: {
              maxTicksLimit: 6,
              font: { size: 11 },
              callback: isLine
                ? (v: number) => `₹${parseFloat(Number(v).toFixed(2))}L`
                : (v: number) => v,
            },
            title: {
              display: true,
              text: payload.y_label ?? '',
              font: { size: 11 },
              color: '#94a3b8',
            },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, chartKey]);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{title}</h4>
      {!ready ? (
        <div className="h-48 bg-gray-50 rounded animate-pulse" />
      ) : (
        <canvas ref={canvasRef} style={{ maxHeight: 220 }} />
      )}
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function OfferIntelligenceDashboard({
  region,
  city,
  oem,
  tmlModel,
  fromMonth,
  toMonth,
}: OfferIntelligenceDashboardProps) {

  // ── Local state ─────────────────────────────────────────────────────────────
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // chartKey changes whenever filters change → forces ChartPanel to re-mount
  // and re-create the Chart.js instance with fresh data.
  const [chartKey, setChartKey] = useState('');

  // ── API call ─────────────────────────────────────────────────────────────────
  /**
   * fetchDashboard
   * ──────────────
   * Builds query params from current website filter state using
   * websiteFiltersToGraphApiParams(), calls GET /api/dashboard, and stores the
   * response in local state.
   *
   * Called on mount and whenever any filter prop changes.
   */
  const fetchDashboard = useCallback(async () => {
    if (tmlModel === 'all') {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    // Build params using the same filter-mapping pattern as LeafletMapComponent
    const { params, body } = websiteFiltersToGraphApiParams(region, city, oem, tmlModel, fromMonth, toMonth);
    const qs = params.toString();
    const url = `${BASE_URL}/api/graph-data${qs ? `?${qs}` : ''}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`API error ${res.status}: ${res.statusText}`);
      const json: DashboardPayload = await res.json();

      // Override Y-axis label for bar chart
      if (json.charts?.offer_volume_comparison) {
        json.charts.offer_volume_comparison.y_label = 'Count of Dealer Points';
      }

      // Set distinct color schemes for Line and Bar charts
      if (json.charts) {
        const lineColors = ['#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#ec4899', '#06b6d4'];
        let lineIdx = 0;
        json.charts.max_offer_trend?.datasets?.forEach(ds => {
          if (ds.isTata || ds.label.toLowerCase().includes('tata')) {
            ds.borderColor = '#2563eb'; // blue-600
            ds.backgroundColor = '#3b82f6'; // blue-500
          } else {
            ds.borderColor = lineColors[lineIdx % lineColors.length];
            ds.backgroundColor = lineColors[lineIdx % lineColors.length];
            lineIdx++;
          }
          if (ds.borderColor) {
            ds.pointBackgroundColor = ds.borderColor;
          }
        });

        json.charts.offer_volume_comparison?.datasets?.forEach(ds => {
          const getMonthColor = (label: string): string => {
            const lbl = label.toLowerCase();
            if (lbl.includes('jan')) return '#7dd3fc'; // light blue
            if (lbl.includes('feb')) return '#f9a8d4'; // light pink
            if (lbl.includes('mar')) return '#86efac'; // light green
            if (lbl.includes('apr')) return '#f5c885ff'; // light yellow
            if (lbl.includes('may')) return '#d8b4fe'; // light purple
            if (lbl.includes('jun')) return '#ca9b69ff'; // light orange
            if (lbl.includes('jul')) return '#6ee7b7'; // light emerald
            if (lbl.includes('aug')) return '#fca5a5'; // light red
            if (lbl.includes('sep')) return '#c4b5fd'; // light violet
            if (lbl.includes('oct')) return '#bef264'; // light lime
            if (lbl.includes('nov')) return '#93c5fd'; // deeper light blue
            if (lbl.includes('dec')) return '#f1f897ff'; // light zinc
            return '#cbd5e1'; // fallback
          };
          const color = getMonthColor(ds.label);
          ds.borderColor = color;
          ds.backgroundColor = color;
          // Constrain bar width to prevent crowding the Y-axis
          (ds as any).maxBarThickness = 45;
        });
      }

      setData(json);
      // Update chartKey to trigger re-render of Chart.js instances
      setChartKey(`${region}-${city}-${oem}-${tmlModel}-${Date.now()}`);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [region, city, oem, tmlModel, fromMonth, toMonth]);

  // Re-fetch whenever any filter changes (mirrors LeafletMapComponent's useEffect)
  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // ── KPI extraction ────────────────────────────────────────────────────────────
  // The API returns different KPI keys depending on view_mode.
  // We normalise to a common 3-card structure here.
  const kpiCards = (() => {
    if (!data) return null;
    if (data.view_mode === 'competitor') {
      const k = data.kpis as KpisCompetitor;
      return [
        {
          label: `Tata ${data.active_model || ''} Max Offer`.trim().replace(/\s+/g, ' '),
          display: k.tata_max_offer.display,
          subLabel: k.tata_max_offer.sub_label,
          accent: 'text-blue-600',
          bgAccent: 'bg-blue-50',
          iconType: 'trend',
        },
        {
          label: `${k.comp_max_offer.best_model || 'Competitor'} Max Offer`,
          display: k.comp_max_offer.display,
          subLabel: k.comp_max_offer.sub_label,
          accent: 'text-blue-600',
          bgAccent: 'bg-blue-50',
          iconType: 'bar',
        },
        {
          label: 'Competitors Tracked',
          display: k.competitors_tracked.display,
          subLabel: k.competitors_tracked.sub_label,
          accent: 'text-blue-600',
          bgAccent: 'bg-blue-50',
          iconType: 'bar',
        },
      ];
    } else {
      const k = data.kpis as KpisCustom;
      return [
        {
          label: 'Max Offer',
          display: k.max_offer.display,
          subLabel: k.max_offer.sub_label,
          accent: 'text-blue-600',
          bgAccent: 'bg-blue-50',
          iconType: 'trend',
        },
        {
          label: 'OEMs Tracked',
          display: k.oems_tracked.display,
          subLabel: k.oems_tracked.sub_label,
          accent: 'text-emerald-600',
          bgAccent: 'bg-emerald-50',
          iconType: 'bar',
        },
        {
          label: 'Models Tracked',
          display: k.models_tracked.display,
          subLabel: k.models_tracked.sub_label,
          accent: 'text-indigo-600',
          bgAccent: 'bg-indigo-50',
          iconType: 'bar',
        },
      ];
    }
  })();

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <Accordion type="single" collapsible defaultValue="" className="w-full">
      <AccordionItem value="dashboard" className="bg-gradient-to-br from-white to-indigo-50 rounded-xl shadow-sm border border-indigo-100 overflow-hidden mb-0">
        <AccordionTrigger className="lg:px-6 px-2 py-2 bg-[#d7deff] hover:bg-[#cdd6ff] text-black/70 border-none data-[state=open]:bg-[#d7deff]">
          <div className="flex items-center justify-between w-full pr-4 gap-2">
            <div className="flex items-center gap-3">
              <span className="bg-white/20 p-2 rounded-lg text-black/70">
                <BarChart2 className="w-4 h-4" />
              </span>
              <div className="font-semibold lg:text-sm text-[10px] text-black/70 uppercase">
                MARKET INSIGHTS
              </div>
            </div>
          </div>
        </AccordionTrigger>

        <AccordionContent className="p-0 border-none bg-transparent">
          <div className="p-4 space-y-4">

            {tmlModel === 'all' ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500 bg-white/50 rounded-xl border border-dashed border-indigo-100">
                <BarChart2 className="w-8 h-8 text-indigo-200 mb-3" />
                <p className="text-sm font-medium">Please select a TML Model</p>
                <p className="text-xs text-slate-400 mt-1">Select a model from the dropdown above to view market intelligence insights</p>
              </div>
            ) : (
              <>
                {/* ── Error state ── */}
                {error && !loading && (
                  <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="font-semibold">Dashboard unavailable</p>
                      <p className="text-xs text-red-500 mt-0.5">{error}</p>
                    </div>
                    <button
                      onClick={fetchDashboard}
                      className="ml-auto text-xs font-semibold bg-red-100 hover:bg-red-200 text-red-700 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* ── Loading state — skeleton KPI cards ── */}
                {loading && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <SkeletonCard /><SkeletonCard /><SkeletonCard />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <SkeletonChart /><SkeletonChart />
                    </div>
                    <div className="flex items-center justify-center gap-2 text-gray-400 text-xs py-2">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Loading offer intelligence…
                    </div>
                  </>
                )}

                {/* ── Loaded state ── */}
                {!loading && !error && data && (
                  <>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {kpiCards?.map(card => (
                        <KpiCard
                          key={card.label}
                          label={card.label}
                          display={card.display}
                          subLabel={card.subLabel}
                          accent={card.accent}
                          bgAccent={card.bgAccent}
                          icon={
                            card.iconType === 'trend'
                              ? <TrendingUp className="w-3 h-3" />
                              : <BarChart2 className="w-3 h-3" />
                          }
                        />
                      ))}
                    </div>

                    {/* Charts */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <ChartPanel
                        key={`trend-${chartKey}`}
                        chartKey={`trend-${chartKey}`}
                        title="Max Offer"
                        payload={data.charts.max_offer_trend}
                        type="line"
                      />
                      <ChartPanel
                        key={`vol-${chartKey}`}
                        chartKey={`vol-${chartKey}`}
                        title="Offer Volume Comparison"
                        payload={data.charts.offer_volume_comparison}
                        type="bar"
                      />
                    </div>
                  </>
                )}
              </>
            )}

          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
