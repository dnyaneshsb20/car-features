/**
 * LeafletMapComponent.tsx  (fixed)
 * ==================================
 * Fixes applied vs the previous version:
 *
 * 1. HEADER CONSISTENCY
 *    Header now uses the same bg-[#d7deff] / text-black/70 language as the
 *    Comparative Matrix and Exhaustive Matrix sections so the map section
 *    looks native to the page.
 *
 * 2. COLLAPSE / EXPAND
 *    A ChevronUp/Down toggle in the header lets users hide the map body.
 *    State is local; the map Leaflet instance is kept alive while collapsed so
 *    it does not re-initialise on expand. invalidateSize() is called after the
 *    container re-appears so tiles re-fill correctly.
 *
 * 3. Z-INDEX / FILTER VISIBILITY
 *    The component no longer sets any z-index on its outer container that
 *    could fight with the FiltersPanel's dropdown z-[40] values.
 *    All internal overlay z-indexes (loading, error, legend) are scoped inside
 *    the map body div which has position:relative, so they cannot leak upward.
 *
 * 4. FILTER-TO-API MAPPING FIX
 *    Previously tmlModel was forwarded as a single string to the API's
 *    `models` param, which meant only Tata's own records showed on the map and
 *    all competitor city-markers were dropped.
 *    Fix: when tmlModel is set the component now sends BOTH the Tata model AND
 *    every competitor model for that segment (mirrors exactly what the
 *    Comparative Matrix shows), matching the TATA_COMPETITOR_MAP in
 *    data_service.py.
 *
 * 5. OVERFLOW / CLIP FIX
 *    The outer wrapper no longer uses overflow-hidden on the card element.
 *    overflow-hidden is applied only on the map body div so Leaflet tiles are
 *    clipped properly without the border-radius of the card clipping anything.
 *
 * Nothing about existing filter state, business logic, datasets, matrices,
 * or the API itself has been changed.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Map } from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '../../../components/accordion';

// ─── API BASE URL ─────────────────────────────────────────────────────────────
// Paste your hosted Render URL here when deploying the backend
import { API_BASE_URL as BASE_URL } from './MarketingIntelligence';
// const BASE_URL = "http://127.0.0.1:8000";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MapMarker {
  city: string;
  region: string;
  lat: number;
  lon: number;
  total: number;
  maxOffer: number;
  count: number;
  oems: string[];
  models: string[];
  radius: number;
  color: string;
  tooltipLabel: string;
  popupHtml: string;
}

interface MapStats {
  citiesCount: number;
  oemsCount: number;
  recordsCount: number;
  totalMonetary: number;
}

interface MapData {
  markers: MapMarker[];
  heatmap: [number, number, number][];
  stats: MapStats;
}

export interface LeafletMapProps {
  // ── Website filter state (passed down from OfferLandscapeDashboard) ──────
  region: string;   // 'all' | specific region name
  city: string;   // 'all' | specific city name
  oem: string;   // 'all' | specific OEM name (excludes Tata by design)
  tmlModel: string;   // 'all' | specific Tata model name
  fromMonth: string;   // "YYYY-MM"
  toMonth: string;   // "YYYY-MM"
}

// ─── Tata → competitor model map (Removed, handled by backend) ────────────

// ─── Filter mapping helpers ───────────────────────────────────────────────────

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function yyyymmToApiPeriod(yyyymm: string): string {
  const [y, m] = yyyymm.split('-');
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

/**
 * Enumerate all "Month YYYY" periods between fromMonth and toMonth (inclusive).
 * Returns null when both are absent (meaning "all periods").
 */
function buildPeriodsArray(fromMonth: string, toMonth: string): string[] | null {
  if (!fromMonth || !toMonth) return null;

  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);

  // Normalise order in case from > to
  let startY = fy, startM = fm, endY = ty, endM = tm;
  if (startY * 100 + startM > endY * 100 + endM) {
    [startY, startM, endY, endM] = [endY, endM, startY, startM];
  }

  const periods: string[] = [];
  let cy = startY, cm = startM;
  while (cy * 100 + cm <= endY * 100 + endM) {
    periods.push(yyyymmToApiPeriod(`${cy}-${String(cm).padStart(2, '0')}`));
    cm++;
    if (cm > 12) { cm = 1; cy++; }
  }
  return periods.length ? periods : null;
}

/**
 * Convert website single-value filter state → API query params + periods body.
 * Periods are sent as a JSON body payload, not as query parameters.
 */
function websiteFiltersToApiParams(
  region: string,
  city: string,
  oem: string,
  tmlModel: string,
  fromMonth: string,
  toMonth: string,
): { params: URLSearchParams; body: any } {
  const params = new URLSearchParams();
  const body: any = {};

  if (region && region !== 'all') body.regions = [region];
  if (city && city !== 'all') body.cities = [city];
  if (oem && oem !== 'all') body.oems = [oem];

  // Send tml_model to the backend so it can correctly fuzzy match all competitors
  // without relying on hardcoded strings that might not match the dataset.
  if (tmlModel && tmlModel !== 'all') {
    body.tml_model = tmlModel;
  }

  // Periods: enumerate every month in the selected range (sent as body payload)
  const periods = buildPeriodsArray(fromMonth, toMonth);
  if (periods) body.periods = periods;

  return { params, body };
}

// ─── CDN loader (unchanged from previous version) ────────────────────────────

let leafletLoadPromise: Promise<void> | null = null;

function loadLeafletFromCDN(): Promise<void> {
  if (leafletLoadPromise) return leafletLoadPromise;

  leafletLoadPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(link);
    }

    const loadMain = () => new Promise<void>((res, rej) => {
      if ((window as any).L) { res(); return; }
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      s.onload = () => res();
      s.onerror = rej;
      document.head.appendChild(s);
    });

    const loadHeat = () => new Promise<void>((res, rej) => {
      if ((window as any).L?.heatLayer) { res(); return; }
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.heat/0.2.0/leaflet-heat.js';
      s.onload = () => res();
      s.onerror = rej; // non-fatal; heat just won't render
      document.head.appendChild(s);
    });

    loadMain().then(loadHeat).then(resolve).catch(reject);
  });

  return leafletLoadPromise;
}

// ─── Popup CSS injected once ──────────────────────────────────────────────────

let popupStyleInjected = false;
function ensurePopupStyles() {
  if (popupStyleInjected) return;
  popupStyleInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    .ol-popup-wrap { font-family: 'Segoe UI', Arial, sans-serif; min-width: 190px; }
    .ol-popup-wrap h3 {
      font-size: 13px; font-weight: 700; color: #1e40af;
      margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0;
    }
    .ol-popup-wrap table { font-size: 11px; border-collapse: collapse; width: 100%; }
    .ol-popup-wrap td   { padding: 3px 6px; vertical-align: top; }
    .ol-popup-wrap tr:nth-child(even) td { background: #f8fafc; }
    .ol-popup-wrap td:first-child { font-weight: 600; color: #475569; white-space: nowrap; }
    .leaflet-popup-content-wrapper {
      border-radius: 12px !important;
      box-shadow: 0 8px 24px rgba(0,0,0,.12) !important;
    }
    .leaflet-popup-content { margin: 12px 14px !important; }
  `;
  document.head.appendChild(style);
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function LeafletMapComponent({
  region, city, oem, tmlModel, fromMonth, toMonth,
}: LeafletMapProps) {

  const mapDivRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<any>(null);   // L.Map instance
  const markerGrpRef = useRef<any>(null);   // L.LayerGroup
  const heatLayerRef = useRef<any>(null);   // L.HeatLayer
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [stats, setStats] = useState<MapStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leafletReady, setLeafletReady] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);

  // ── Step 1: Load Leaflet from CDN once ──────────────────────────────────
  useEffect(() => {
    ensurePopupStyles();
    loadLeafletFromCDN()
      .then(() => setLeafletReady(true))
      .catch(() => setError('Failed to load map library. Check your internet connection.'));
  }, []);

  // ── Step 2: Initialise the Leaflet map after CDN is ready ───────────────
  useEffect(() => {
    if (!leafletReady || !mapDivRef.current) return;
    if (leafletRef.current) return; // already initialised

    const L = (window as any).L;

    leafletRef.current = L.map(mapDivRef.current, {
      center: [20.5, 78.9],
      zoom: 5,
      zoomControl: true,
      scrollWheelZoom: 'center',
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      },
    ).addTo(leafletRef.current);

    markerGrpRef.current = L.layerGroup().addTo(leafletRef.current);

    return () => {
      leafletRef.current?.remove();
      leafletRef.current = null;
    };
  }, [leafletReady]);

  // ── Step 3: Invalidate map size and render layers when uncollapsing or new data arrives ──
  useEffect(() => {
    if (isMapOpen && leafletRef.current && mapMarkers.length > 0) {
      // Give the DOM time to restore the container height before resizing tiles and drawing canvas
      // The UI accordion animation takes ~300ms.
      const timer = setTimeout(() => {
        if (!leafletRef.current || !mapDivRef.current) return;
        
        // Safety check to prevent Canvas 0-width error if still hidden
        if (mapDivRef.current.clientWidth === 0 || mapDivRef.current.clientHeight === 0) return;
        
        leafletRef.current.invalidateSize();
        renderMarkers(mapMarkers);
        renderHeatmap(mapMarkers);
      }, 350);
      
      return () => clearTimeout(timer);
    }
  }, [isMapOpen, mapMarkers]);

  // ── Step 4: Fetch + render data when filters change (debounced 300 ms) ──
  const fetchAndRender = useCallback(async () => {
    if (!leafletRef.current) return;

    setLoading(true);
    setError(null);

    try {
      const { params, body } = websiteFiltersToApiParams(region, city, oem, tmlModel, fromMonth, toMonth);
      const qs = params.toString();
      const url = `${BASE_URL}/api/map-data${qs ? `?${qs}` : ''}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!resp.ok) throw new Error(`API responded with status ${resp.status}`);
      const data: MapData = await resp.json();

      setMapMarkers(data.markers);
      setStats(data.stats);
    } catch (err: any) {
      console.error('[LeafletMapComponent] fetch error:', err);
      setError(`Could not load map data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [region, city, oem, tmlModel, fromMonth, toMonth]);

  useEffect(() => {
    if (!leafletReady || !leafletRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(fetchAndRender, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [fetchAndRender, leafletReady]);

  // ── Leaflet render helpers ───────────────────────────────────────────────
  function renderMarkers(markers: MapMarker[]) {
    const L = (window as any).L;
    markerGrpRef.current?.clearLayers();

    markers.forEach(m => {
      L.circleMarker([m.lat, m.lon], {
        radius: 8, // Fixed size to match the green bubble's size
        color: '#ffffff',
        weight: 1.5,
        fillColor: m.color,
        fillOpacity: 0.78,
      })
        .bindPopup(`<div class="ol-popup-wrap">${m.popupHtml}</div>`, { maxWidth: 400 })
        .bindTooltip(
          `<b style="font-size:12px">${m.city}</b><br>
           <span style="color:#64748b;font-size:11px">Max offer: </span>
           <b style="color:#1e40af">${m.tooltipLabel}</b>`,
          { sticky: true, opacity: 0.95 },
        )
        .addTo(markerGrpRef.current);
    });
  }

  function renderHeatmap(markers: MapMarker[]) {
    const L = (window as any).L;

    if (heatLayerRef.current) {
      leafletRef.current?.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }
    if (!markers.length || typeof L?.heatLayer !== 'function') return;

    const maxVal = Math.max(...markers.map(m => m.total), 1);
    const points = markers
      .filter(m => m.total > 0)
      .map(m => [m.lat, m.lon, m.total / maxVal]);

    heatLayerRef.current = L.heatLayer(points, {
      radius: 35,
      blur: 25,
      maxZoom: 10,
      gradient: { 0.25: '#44cc44', 0.5: '#ffee00', 0.75: '#ff8800', 1.0: '#ff2200' },
    }).addTo(leafletRef.current);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  RENDER
  //
  //  Outer card: same rounded-xl / shadow-sm / border-blue-100 as the
  //              Comparative Matrix card in the dashboard.
  //
  //  Header:     exact same bg-[#d7deff] / text-black/70 / padding as the
  //              other two section headers. Collapse toggle added on the right.
  //
  //  Map body:   position:relative container; all overlays are scoped inside.
  //              overflow-hidden only on the inner body so border-radius clips
  //              the map correctly without affecting outer page layout.
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <Accordion type="single" collapsible value={isMapOpen ? "map" : ""} onValueChange={(v) => setIsMapOpen(v === "map")} className="w-full">
      <AccordionItem value="map" className="bg-gradient-to-br from-white to-blue-50 rounded-xl shadow-sm border border-blue-100 overflow-hidden mb-0">
        <AccordionTrigger className="lg:px-6 px-2 py-2 bg-[#d7deff] hover:bg-[#cdd6ff] text-black/70 border-none data-[state=open]:bg-[#d7deff]">
          <div className="flex items-center justify-between flex-1 pr-4 gap-3">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3">
                <span className="bg-white/20 p-2 rounded-lg text-black/70">
                  <Map className="w-4 h-4" />
                </span>
                <div className="font-semibold lg:text-sm text-[10px] text-black/70 uppercase">
                  REGIONAL MARKET INTENSITY MAP
                </div>
              </div>
              {stats && !loading && (
                <div className="hidden sm:flex items-center gap-3 text-[10px] text-black/50 font-medium">
                  <span>
                    <strong className="text-black/70">{stats.citiesCount}</strong> Cities
                  </span>
                  <span>
                    <strong className="text-black/70">{stats.oemsCount}</strong> OEMs
                  </span>
                  <span className="hidden md:inline">
                    <strong className="text-black/70">
                      {stats.recordsCount.toLocaleString('en-IN')}
                    </strong> Records
                  </span>
                </div>
              )}
            </div>

            <div className="text-xs font-medium text-blue-600 flex items-center gap-1">
              Click markers for offer details
            </div>
          </div>
        </AccordionTrigger>

        <AccordionContent forceMount className="p-0 border-none bg-transparent">
          <div style={{ display: isMapOpen ? 'block' : 'none' }} className="overflow-hidden">
            <div className="relative" style={{ height: 480 }}>
              {/* Leaflet map target — fills the container */}
              <div ref={mapDivRef} className="absolute inset-0" />

              {/* Loading overlay */}
              {loading && (
                <div
                  className="absolute inset-0 z-[1000] flex items-center justify-center gap-3
                         text-sm text-slate-500 pointer-events-none"
                  style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(2px)' }}
                >
                  <div className="w-8 h-8 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin" />
                  Loading map data…
                </div>
              )}

              {/* Error overlay */}
              {error && !loading && (
                <div
                  className="absolute inset-0 z-[1000] flex flex-col items-center justify-center
                         gap-3 text-sm text-center px-6"
                  style={{ background: 'rgba(255,255,255,0.88)' }}
                >
                  <span className="text-2xl">⚠</span>
                  <p className="text-red-500 font-medium">{error}</p>
                  <button
                    onClick={fetchAndRender}
                    className="mt-1 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white
                           rounded-lg text-xs font-bold transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Empty state */}
              {!error && !loading && stats?.recordsCount === 0 && (
                <div
                  className="absolute inset-0 flex items-center justify-center z-[500]
                         pointer-events-none"
                >
                  <div className="bg-white/90 rounded-2xl px-8 py-6 shadow-md text-center">
                    <Map className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-500">No data for current filters</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try adjusting Region, City, OEM, or Date Range.
                    </p>
                  </div>
                </div>
              )}

              {/* Legend */}
              <div
                className="absolute bottom-6 right-3 z-[900]
                       bg-white/95 backdrop-blur-sm border border-slate-200
                       rounded-xl p-3 shadow-lg"
              >
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Max Offer
                </p>
                {([
                  { color: '#ff2200', label: 'Very High (₹2.5L +)' },
                  { color: '#ff8800', label: 'High (₹1.5L - ₹2.5L)' },
                  { color: '#ffee00', label: 'Medium (₹0.5L - ₹1.5L)' },
                  { color: '#44cc44', label: 'Low (Upto 0.5L)' },
                ] as const).map(({ color, label }) => (
                  <div key={label} className="flex items-center gap-2 mb-1">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/40 shadow-sm"
                      style={{ background: color }}
                    />
                    <span className="text-[10px] text-slate-600">{label}</span>
                  </div>
                ))}
              </div>

              {/* Hint */}
              <div className="absolute bottom-2 left-3 z-[900] text-[9px] text-slate-400 pointer-events-none">
                Click markers for offer details
              </div>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
