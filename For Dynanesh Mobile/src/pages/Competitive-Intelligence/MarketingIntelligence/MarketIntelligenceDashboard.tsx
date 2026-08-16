/*  */import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
import { BarChart2, TrendingUp, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react-native';
import Svg, { Polyline, Circle, Text as SvgText, Line as SvgLine, G } from 'react-native-svg';

const BASE_URL = 'https://market-intelligence-api-lhna.onrender.com';
const SCREEN_WIDTH = Dimensions.get('window').width;

// ── Types ────────────────────────────────────────────────────────────────────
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
  isTata?: boolean;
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
interface Props {
  region: string; city: string; oem: string; tmlModel: string;
  fromMonth: string; toMonth: string;
  onFetchDashboard?: (fn: () => void) => void;
}

// ── SVG Line Chart ───────────────────────────────────────────────────────────
function SvgLineChart({ payload, title }: { payload: ChartPayload; title: string }) {
  if (!payload?.labels?.length || !payload?.datasets?.length) return null;

  const labels = payload.labels;
  const datasets = payload.datasets;

  const chartWidth = SCREEN_WIDTH - 82; // Exact available width (SCREEN_WIDTH - 32 page padding - 24 dashboard padding - 26 chart padding)
  const chartHeight = 160;
  const paddingTop = 20;
  const paddingBottom = 30;
  const paddingLeft = 30; // Reduced to utilize more space for the graph while fitting labels
  const paddingRight = 10;

  const drawWidth = chartWidth - paddingLeft - paddingRight;
  const drawHeight = chartHeight - paddingTop - paddingBottom;

  // Find Min/Max Y
  let maxY = 0;
  datasets.forEach(ds => {
    ds.data.forEach(v => {
      if (v != null && v > maxY) maxY = v;
    });
  });
  // Add some top margin to max
  maxY = Math.ceil(maxY * 1.2);
  if (maxY === 0) maxY = 10;

  // Space points evenly across width, with offset so it doesn't start exactly on Y axis
  const stepX = drawWidth / labels.length;
  const getX = (i: number) => paddingLeft + (stepX / 2) + (i * stepX);

  const getY = (val: number) => {
    return paddingTop + drawHeight - (val / maxY) * drawHeight;
  };

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', padding: 12, marginBottom: 10 }}>
      {title ? <Text style={{ fontSize: 10, fontWeight: '700', color: '#6b7280', letterSpacing: 1, marginBottom: 8 }}>{title.toUpperCase()}</Text> : null}
      
      <View>
        <Svg width={chartWidth} height={chartHeight}>
          {/* Y Axis Grid Lines */}
          {[0, 0.5, 1].map((ratio, i) => {
            const y = paddingTop + drawHeight * (1 - ratio);
            const val = maxY * ratio;
            return (
              <G key={`grid-${i}`}>
                <SvgLine x1={paddingLeft} y1={y} x2={chartWidth - paddingRight} y2={y} stroke="#f3f4f6" strokeWidth="1" />
                <SvgText x={paddingLeft - 5} y={y + 4} fontSize="9" fill="#9ca3af" textAnchor="end">
                  {val > 0 ? `₹${val.toFixed(0)}L` : '0'}
                </SvgText>
              </G>
            );
          })}

          {/* X Axis Labels */}
          {labels.map((label, i) => {
            const x = getX(i);
            return (
              <SvgText key={`label-${i}`} x={x} y={chartHeight - 10} fontSize="9" fill="#9ca3af" textAnchor="middle">
                {String(label).slice(0, 6)}
              </SvgText>
            );
          })}

            {/* Lines and Points */}
            {datasets.map((ds, di) => {
              const points: string[] = [];
              const validDataPoints: { x: number; y: number; val: number }[] = [];
              
              ds.data.forEach((val, i) => {
                if (val != null) {
                  const x = getX(i);
                  const y = getY(val);
                  points.push(`${x},${y}`);
                  validDataPoints.push({ x, y, val });
                }
              });

              const color = ds.borderColor ?? '#94a3b8';
              const isTata = String(ds.label).toLowerCase().includes('tata');

              return (
                <G key={`line-${di}`}>
                  {points.length > 1 && (
                    <Polyline 
                      points={points.join(' ')} 
                      fill="none" 
                      stroke={color} 
                      strokeWidth="2" 
                      strokeDasharray={isTata ? undefined : "5 5"} 
                    />
                  )}
                  {validDataPoints.map((pt, pi) => (
                    <G key={`pt-${di}-${pi}`}>
                      <Circle cx={pt.x} cy={pt.y} r="3" fill="#fff" stroke={color} strokeWidth="2" />
                    </G>
                  ))}
                </G>
              );
            })}
          </Svg>
        </View>

      {/* Legend */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {datasets.map((ds, di) => (
          <View key={di} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ds.borderColor ?? '#94a3b8', marginRight: 4 }} />
            <Text style={{ fontSize: 9, color: '#475569' }}>
              {String(ds.label).replace(/Tata\s+/i, '')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Stacked Bar Chart ────────────────────────────────────────────────────────
function BarChartView({ payload, title }: { payload: ChartPayload; title: string }) {
  if (!payload?.labels?.length) return null;

  const labels = payload.labels;
  const datasets = payload.datasets ?? [];

  // Compute stacked totals per label — bars are stacked so we need the max TOTAL, not max individual value
  const stackedTotals = labels.map((_, li) =>
    datasets.reduce((sum, ds) => sum + (ds.data[li] ?? 0), 0)
  );
  const rawMax = Math.max(...stackedTotals, 1);
  
  let niceStep = 10;
  if (rawMax < 100) niceStep = 10;
  else if (rawMax < 500) niceStep = 50;
  else if (rawMax < 1000) niceStep = 100;
  else if (rawMax < 5000) niceStep = 500;
  else if (rawMax < 10000) niceStep = 1000;
  else niceStep = 5000;

  const maxVal = Math.ceil(rawMax / niceStep) * niceStep;
  const PLOT_H = 150;
  const yAxisWidth = Math.max(28, String(maxVal).length * 8 + 4);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(r => Math.round(maxVal * r));

  // Web-version label logic: use full_labels if available, strip brand prefix, split words
  const sourceLabels = (payload.full_labels && payload.full_labels.length > 0)
    ? payload.full_labels
    : payload.labels;
  const processedLabels = sourceLabels.map((label: any) => {
    const raw = Array.isArray(label) ? label.join(' ') : String(label);
    const name = raw
      .replace(/^(Maruti Suzuki|Maruti|Suzuki|Tata|Hyundai|Toyota|Kia|Mahindra|Honda|Renault|Volkswagen|Skoda|MG|Nissan|Jeep)[\s…]+/i, '')
      .replace(/…$/, '')
      .trim();
    if (!name) return raw;
    return name;
  });

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', paddingTop: 10, paddingBottom: 10, paddingHorizontal: 8, marginBottom: 10 }}>
      {title ? <Text style={{ fontSize: 10, fontWeight: '700', color: '#6b7280', letterSpacing: 1, marginBottom: 10 }}>{title.toUpperCase()}</Text> : null}

      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {/* Y Axis labels */}
        <View style={{ width: yAxisWidth, height: PLOT_H, justifyContent: 'space-between', alignItems: 'flex-end', paddingRight: 4 }}>
          {[...yTicks].reverse().map((v, i) => (
            <Text key={i} style={{ fontSize: 8, color: '#9ca3af', lineHeight: 10 }}>{v}</Text>
          ))}
        </View>

        {/* Fixed-height chart area */}
        <View style={{ flex: 1, height: PLOT_H, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: '#cbd5e1', position: 'relative' }}>
          {/* Grid lines at 25/50/75/100% */}
          {[0.25, 0.5, 0.75, 1].map((r, i) => (
            <View key={i} style={{ position: 'absolute', left: 0, right: 0, bottom: Math.round(r * PLOT_H), height: 1, backgroundColor: r === 1 ? '#e2e8f0' : '#f1f5f9' }} />
          ))}

          {/* Bars — absolute fill, grow from bottom */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', paddingHorizontal: 4 }}>
            {labels.map((label, li) => {
              const total = stackedTotals[li];
              const totalBarH = total > 0 ? Math.max(3, (total / maxVal) * PLOT_H) : 3;
              return (
                <View key={li} style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ fontSize: 8, fontWeight: '700', color: '#475569', marginBottom: 2, textAlign: 'center' }}>
                    {total > 0 ? total : ''}
                  </Text>
                  <View style={{ width: 22, height: totalBarH, overflow: 'hidden', borderRadius: 3, justifyContent: 'flex-end' }}>
                    {datasets.map((ds, di) => {
                      const v = ds.data[li] ?? 0;
                      if (!v) return null;
                      const segH = Math.max(1, (v / maxVal) * PLOT_H);
                      return <View key={di} style={{ width: '100%', height: segH, backgroundColor: ds.backgroundColor ?? ds.borderColor ?? '#93c5fd' }} />;
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* X Axis labels */}
      <View style={{ flexDirection: 'row', marginLeft: yAxisWidth + 1, marginTop: 6, justifyContent: 'space-evenly' }}>
        {processedLabels.map((label: string, li: number) => (
          <View key={li} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 8, color: '#64748b', textAlign: 'center' }} numberOfLines={2}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {datasets.slice(0, 8).map((ds, di) => (
          <View key={di} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: ds.backgroundColor ?? ds.borderColor ?? '#94a3b8', marginRight: 4 }} />
            <Text style={{ fontSize: 9, color: '#6b7280' }}>{ds.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, display, subLabel, color, bg, icon }: { label: string; display: string; subLabel: string; color: string; bg: string; icon: any }) {
  const Icon = icon;
  return (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 8, padding: 8, borderWidth: 1, borderColor: color + '33' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
        <Icon size={10} color={color} />
        <Text style={{ fontSize: 7.5, fontWeight: '700', color: '#6b7280', marginLeft: 3 }}>{label.toUpperCase()}</Text>
      </View>
      <Text style={{ fontSize: 14, fontWeight: '800', color }}>{display}</Text>
      <Text style={{ fontSize: 8, color: '#9ca3af', marginTop: 1 }}>{subLabel}</Text>
    </View>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function MarketIntelligenceDashboard({ region, city, oem, tmlModel, fromMonth, toMonth }: Props) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'trend' | 'volume'>('trend');

  const fetchDashboard = useCallback(async () => {
    if (tmlModel === 'all') {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const body: any = {};
      if (region && region !== 'all') body.region = [region];
      if (city && city !== 'all') body.city = [city];
      if (oem && oem !== 'all') body.oem = [oem];
      if (tmlModel && tmlModel !== 'all') body.model = [tmlModel];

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

      const resp = await fetch(`${BASE_URL}/api/graph-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error(`API error ${resp.status}`);
      const json: DashboardPayload = await resp.json();

      // Apply colors to datasets
      const lineColors = ['#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#ec4899', '#06b6d4'];
      const monthColors: Record<string, string> = {
        jan: '#7dd3fc', feb: '#f9a8d4', mar: '#86efac', apr: '#fde68a',
        may: '#d8b4fe', jun: '#fdba74', jul: '#6ee7b7', aug: '#fca5a5',
        sep: '#c4b5fd', oct: '#bef264', nov: '#93c5fd', dec: '#fef08a',
      };
      let lineIdx = 0;
      json.charts?.max_offer_trend?.datasets?.forEach(ds => {
        if (ds.isTata || ds.label.toLowerCase().includes('tata')) {
          ds.borderColor = '#2563eb'; ds.backgroundColor = '#3b82f6';
        } else {
          ds.borderColor = lineColors[lineIdx % lineColors.length];
          ds.backgroundColor = lineColors[lineIdx % lineColors.length];
          lineIdx++;
        }
      });
      json.charts?.offer_volume_comparison?.datasets?.forEach(ds => {
        const lbl = ds.label.toLowerCase();
        const key = Object.keys(monthColors).find(k => lbl.includes(k));
        const color = key ? monthColors[key] : '#cbd5e1';
        ds.borderColor = color; ds.backgroundColor = color;
      });

      setData(json);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [region, city, oem, tmlModel, fromMonth, toMonth]);

  useEffect(() => {
    const t = setTimeout(fetchDashboard, 300);
    return () => clearTimeout(t);
  }, [fetchDashboard]);

  // KPI extraction
  const kpiCards = (() => {
    if (!data) return null;
    if (data.view_mode === 'competitor') {
      const k = data.kpis as KpisCompetitor;
      return [
        { label: `Tata ${data.active_model || ''} Max Offer`, display: k.tata_max_offer.display, subLabel: k.tata_max_offer.sub_label, color: '#2563eb', bg: '#eff6ff', icon: TrendingUp },
        { label: `${k.comp_max_offer.best_model || 'Competitor'} Max Offer`, display: k.comp_max_offer.display, subLabel: k.comp_max_offer.sub_label, color: '#dc2626', bg: '#fef2f2', icon: BarChart2 },
        { label: 'Competitors Tracked', display: k.competitors_tracked.display, subLabel: k.competitors_tracked.sub_label, color: '#7c3aed', bg: '#f5f3ff', icon: BarChart2 },
      ];
    } else {
      const k = data.kpis as KpisCustom;
      return [
        { label: 'Max Offer', display: k.max_offer.display, subLabel: k.max_offer.sub_label, color: '#2563eb', bg: '#eff6ff', icon: TrendingUp },
        { label: 'OEMs Tracked', display: k.oems_tracked.display, subLabel: k.oems_tracked.sub_label, color: '#16a34a', bg: '#f0fdf4', icon: BarChart2 },
        { label: 'Models Tracked', display: k.models_tracked.display, subLabel: k.models_tracked.sub_label, color: '#7c3aed', bg: '#f5f3ff', icon: BarChart2 },
      ];
    }
  })();

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden', marginBottom: 12 }}>
      {/* Section Header */}
      <TouchableOpacity onPress={() => setIsOpen(!isOpen)} activeOpacity={0.7} style={{ backgroundColor: '#d7deff', paddingHorizontal: 12, paddingVertical: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <BarChart2 size={16} color="#1e293b" />
            <Text style={{ fontWeight: '700', fontSize: 13, color: '#1e293b', marginLeft: 6 }}>MARKET INSIGHTS</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {isOpen ? <ChevronUp size={16} color="#475569" /> : <ChevronDown size={16} color="#475569" />}
          </View>
        </View>
      </TouchableOpacity>

      {isOpen && (
      <View style={{ padding: 12 }}>
        {tmlModel === 'all' && (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <BarChart2 size={32} color="#c7d2fe" />
            <Text style={{ color: '#6b7280', fontSize: 13, marginTop: 8, textAlign: 'center' }}>Select a TML Model to view market insights</Text>
          </View>
        )}

        {tmlModel !== 'all' && loading && (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <ActivityIndicator color="#2563eb" />
            <Text style={{ color: '#9ca3af', fontSize: 12, marginTop: 8 }}>Loading offer intelligence…</Text>
          </View>
        )}

        {tmlModel !== 'all' && error && !loading && (
          <View style={{ backgroundColor: '#fef2f2', borderRadius: 8, padding: 12, flexDirection: 'row', alignItems: 'flex-start' }}>
            <AlertCircle size={16} color="#dc2626" />
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={{ color: '#dc2626', fontWeight: '700', fontSize: 12 }}>Dashboard unavailable</Text>
              <Text style={{ color: '#ef4444', fontSize: 11, marginTop: 2 }}>{error}</Text>
            </View>
            <TouchableOpacity onPress={fetchDashboard} style={{ backgroundColor: '#fee2e2', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={{ color: '#dc2626', fontWeight: '700', fontSize: 11 }}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {tmlModel !== 'all' && !loading && !error && data && (
          <>
            {/* KPI Cards */}
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16, width: '100%' }}>
              {kpiCards?.map(card => (
                <KpiCard key={card.label} {...card} />
              ))}
            </View>

            {/* Tabs for Charts */}
            <View style={{ flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 8, padding: 4, marginBottom: 12 }}>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: activeTab === 'trend' ? '#fff' : 'transparent', borderRadius: 6, elevation: activeTab === 'trend' ? 2 : 0, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: activeTab === 'trend' ? 0.1 : 0, shadowRadius: 1 }}
                onPress={() => setActiveTab('trend')}
              >
                <Text style={{ fontSize: 10, fontWeight: '700', color: activeTab === 'trend' ? '#2563eb' : '#64748b' }}>MAX OFFER TREND</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: activeTab === 'volume' ? '#fff' : 'transparent', borderRadius: 6, elevation: activeTab === 'volume' ? 2 : 0, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: activeTab === 'volume' ? 0.1 : 0, shadowRadius: 1 }}
                onPress={() => setActiveTab('volume')}
              >
                <Text style={{ fontSize: 10, fontWeight: '700', color: activeTab === 'volume' ? '#2563eb' : '#64748b' }}>OFFER VOLUME COMPARISON</Text>
              </TouchableOpacity>
            </View>

            {/* Active Chart */}
            {activeTab === 'trend' && data.charts?.max_offer_trend && (
              <SvgLineChart
                payload={data.charts.max_offer_trend}
                title=""
              />
            )}
            {activeTab === 'volume' && data.charts?.offer_volume_comparison && (
              <BarChartView
                payload={data.charts.offer_volume_comparison}
                title=""
              />
            )}
          </>
        )}
      </View>
      )}
    </View>
  );
}
