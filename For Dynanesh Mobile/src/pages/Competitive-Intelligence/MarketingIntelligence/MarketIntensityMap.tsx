import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, ScrollView } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { MapPin, X, ChevronDown, ChevronUp } from 'lucide-react-native';

const BASE_URL = 'https://market-intelligence-api-lhna.onrender.com';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function yyyymmToApiPeriod(yyyymm: string): string {
  const [y, m] = yyyymm.split('-');
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

function buildPeriodsArray(fromMonth: string, toMonth: string): string[] | null {
  if (!fromMonth || !toMonth) return null;
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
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

interface OemOfferRow {
  oem: string;
  model: string;
  min_offer?: number;
  max_offer: number;
  min_label?: string;
  offer_label: string;
  record_count: number;
  rank?: number;
}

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
  popupHtml?: string;          // HTML table from API (same as web)
  oem_offer_rows?: OemOfferRow[];
  top_model?: string;
  top_oem?: string;
  periods_covered?: string[];
  popup_rows?: { oem: string; model: string; min_offer: string; max_offer: string }[];
}

interface MapStats {
  citiesCount: number;
  oemsCount: number;
  recordsCount: number;
  totalMonetary: number;
}

interface Props {
  region: string; city: string; oem: string; tmlModel: string;
  fromMonth: string; toMonth: string;
}

// Column widths — adjusted to reduce gap between Model Name and Min Offer
const COL_OEM = 95;
const COL_MODEL = 85;
const COL_MIN = 70;
const COL_MAX = 70;

// Parse the API's popupHtml HTML string to extract table rows
function parsePopupHtml(html: string): { oem: string; model: string; minOffer: string; maxOffer: string }[] {
  if (!html) return [];
  const rows: { oem: string; model: string; minOffer: string; maxOffer: string }[] = [];
  // Match every <tr>...</tr> block
  const trMatches = html.match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) ?? [];
  trMatches.forEach(tr => {
    // Extract all <td> cell values (strip inner HTML tags)
    const cells = (tr.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) ?? [])
      .map(td => td.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());
    // Expect exactly 4 cols: OEM, Model, MinOffer, MaxOffer
    if (cells.length >= 4) {
      rows.push({ oem: cells[0], model: cells[1], minOffer: cells[2], maxOffer: cells[3] });
    } else if (cells.length === 3) {
      // Some rows: OEM, Model, MaxOffer (no min)
      rows.push({ oem: cells[0], model: cells[1], minOffer: '—', maxOffer: cells[2] });
    }
  });
  return rows;
}

// Web-style popup card — fixed height, frozen header, scrollable rows
function MarkerPopup({ marker, onClose }: { marker: MapMarker; onClose: () => void }) {
  const oemScrollRef = React.useRef<ScrollView>(null);
  
  // Priority: popupHtml (from API, same as web) → popup_rows → oem_offer_rows → raw oems
  let rows: { oem: string; model: string; minOffer: string; maxOffer: string }[] = [];

  if (marker.popupHtml && marker.popupHtml.length > 0) {
    rows = parsePopupHtml(marker.popupHtml);
  }
  if (rows.length === 0 && marker.popup_rows && marker.popup_rows.length > 0) {
    marker.popup_rows.forEach(r => rows.push({
      oem: r.oem, model: r.model,
      minOffer: r.min_offer, maxOffer: r.max_offer,
    }));
  }
  if (rows.length === 0 && marker.oem_offer_rows && marker.oem_offer_rows.length > 0) {
    marker.oem_offer_rows.forEach(r => rows.push({
      oem: r.oem, model: r.model,
      minOffer: r.min_label ?? (r.min_offer != null ? `₹${r.min_offer.toFixed(2)}L` : '—'),
      maxOffer: r.offer_label,
    }));
  }
  if (rows.length === 0 && marker.oems && marker.oems.length > 0) {
    marker.oems.forEach(o => rows.push({ oem: o, model: '—', minOffer: '—', maxOffer: marker.tooltipLabel }));
  }


  return (
    <View style={{
      position: 'absolute',
      top: 8, left: 8, right: 8,
      backgroundColor: '#ffffff',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#e2e8f0',
      elevation: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 8,
      // Fixed height: header + col-header + 5 rows max
      maxHeight: 300,
      overflow: 'hidden',
    }}>
      {/* Popup Header: City name + X */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 10,
      }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#1e40af' }}>{marker.city}</Text>
        <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
          <X size={18} color="#6b7280" />
        </TouchableOpacity>
      </View>

      {/* Table */}
      <View style={{ flex: 1, flexDirection: 'row' }}>
        
        {/* Frozen Left Column (OEM) */}
        <View style={{ width: COL_OEM, borderRightWidth: 1, borderRightColor: '#e5e7eb' }}>
          {/* Header */}
          <View style={{
            paddingLeft: 12,
            paddingRight: 4,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderTopWidth: 1,
            borderColor: '#e5e7eb',
            backgroundColor: '#f9fafb',
            height: 34,
            justifyContent: 'center'
          }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#374151' }}>OEM</Text>
          </View>
          {/* Scrollable Data */}
          <ScrollView
            ref={oemScrollRef}
            style={{ maxHeight: 180 }}
            showsVerticalScrollIndicator={false}
            scrollEnabled={false} // Driven by the right side scroll
          >
            {rows.length > 0 ? rows.map((row, i) => (
              <View key={i} style={{
                paddingLeft: 12,
                paddingRight: 4,
                paddingVertical: 9,
                backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb',
                borderBottomWidth: 1,
                borderBottomColor: '#f3f4f6',
                height: 36,
                justifyContent: 'center'
              }}>
                <Text style={{ fontSize: 11, color: '#374151', fontWeight: row.oem.toLowerCase().includes('tata') ? '700' : '400' }} numberOfLines={1}>{row.oem}</Text>
              </View>
            )) : (
              <View style={{ padding: 16, alignItems: 'center', height: 36 }}>
                <Text style={{ fontSize: 12, color: '#9ca3af' }}>No data</Text>
              </View>
            )}
          </ScrollView>
        </View>

        {/* Scrollable Right Columns */}
        <ScrollView horizontal={true} showsHorizontalScrollIndicator={true} bounces={false} style={{ flex: 1 }}>
          <View>
            {/* Header */}
            <View style={{
              flexDirection: 'row',
              paddingLeft: 4,
              paddingRight: 12,
              paddingVertical: 8,
              borderBottomWidth: 1,
              borderTopWidth: 1,
              borderColor: '#e5e7eb',
              backgroundColor: '#f9fafb',
              height: 34,
              alignItems: 'center'
            }}>
              <Text style={{ width: COL_MODEL, fontSize: 11, fontWeight: '700', color: '#374151' }}>Model Name</Text>
              <Text style={{ width: COL_MIN, fontSize: 11, fontWeight: '700', color: '#374151', textAlign: 'center' }}>Min Offer</Text>
              <Text style={{ width: COL_MAX, fontSize: 11, fontWeight: '700', color: '#374151', textAlign: 'center' }}>Max Offer</Text>
            </View>

            {/* Data Rows */}
            <ScrollView
              style={{ maxHeight: 180 }}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
              scrollEventThrottle={16}
              onScroll={(e) => {
                // Sync frozen column scroll
                oemScrollRef.current?.scrollTo({ y: e.nativeEvent.contentOffset.y, animated: false });
              }}
            >
              {rows.length > 0 && rows.map((row, i) => (
                <View key={i} style={{
                  flexDirection: 'row',
                  paddingLeft: 4,
                  paddingRight: 12,
                  paddingVertical: 9,
                  backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb',
                  borderBottomWidth: 1,
                  borderBottomColor: '#f3f4f6',
                  height: 36,
                  alignItems: 'center'
                }}>
                  <Text style={{ width: COL_MODEL, fontSize: 11, color: '#374151' }} numberOfLines={1}>{row.model}</Text>
                  <Text style={{ width: COL_MIN, fontSize: 11, color: '#374151', textAlign: 'center' }} numberOfLines={1}>{row.minOffer}</Text>
                  <Text style={{ width: COL_MAX, fontSize: 11, color: '#374151', textAlign: 'center' }} numberOfLines={1}>{row.maxOffer}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}


export default function MarketIntensityMap({ region, city, oem, tmlModel, fromMonth, toMonth }: Props) {
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [stats, setStats] = useState<MapStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedMarker(null);
    try {
      const body: any = {};
      if (region && region !== 'all') body.regions = [region];
      if (city && city !== 'all') body.cities = [city];
      if (oem && oem !== 'all') body.oems = [oem];
      if (tmlModel && tmlModel !== 'all') body.tml_model = tmlModel;
      const periods = buildPeriodsArray(fromMonth, toMonth);
      if (periods) body.periods = periods;

      const resp = await fetch(`${BASE_URL}/api/map-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error(`API ${resp.status}`);
      const data = await resp.json();
      setMarkers(data.markers ?? []);
      setStats(data.stats ?? null);
    } catch (e: any) {
      setError('Could not load map data. Check connection.');
    } finally {
      setLoading(false);
    }
  }, [region, city, oem, tmlModel, fromMonth, toMonth]);

  useEffect(() => {
    const t = setTimeout(fetchData, 400);
    return () => clearTimeout(t);
  }, [fetchData]);

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden', marginBottom: 12 }}>
      {/* Section Header */}
      <TouchableOpacity onPress={() => setIsOpen(!isOpen)} activeOpacity={0.7} style={{ backgroundColor: '#d7deff', paddingHorizontal: 12, paddingVertical: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <MapPin size={16} color="#1e293b" />
            <Text style={{ fontWeight: '700', fontSize: 13, color: '#1e293b', marginLeft: 6 }}>MARKET INTENSITY MAP</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {isOpen ? <ChevronUp size={16} color="#475569" /> : <ChevronDown size={16} color="#475569" />}
          </View>
        </View>
        {isOpen && (
          <Text style={{ fontSize: 10, color: '#64748b', marginTop: 2, marginLeft: 22 }}>Tap markers for offer details</Text>
        )}
      </TouchableOpacity>

      {/* Map Container */}
      {isOpen && (
        <View style={{ height: 320, position: 'relative' }}>
        {loading && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
            <ActivityIndicator color="#2563eb" size="large" />
            <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 8 }}>Loading map data...</Text>
          </View>
        )}
        {error && !loading && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', zIndex: 10, padding: 16 }}>
            <Text style={{ color: '#dc2626', fontSize: 13, textAlign: 'center' }}>{error}</Text>
            <TouchableOpacity onPress={fetchData} style={{ marginTop: 10, backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        <MapView
          style={{ flex: 1 }}
          initialRegion={{ latitude: 22.5, longitude: 80.0, latitudeDelta: 40, longitudeDelta: 40 }}
          showsUserLocation={false}
          onPress={() => setSelectedMarker(null)}
        >
          {markers.map((m, idx) => (
            <Marker
              key={`${m.city}-${idx}`}
              coordinate={{ latitude: m.lat, longitude: m.lon }}
              onPress={() => setSelectedMarker(m)}
            >
              <View style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: m.color,
                borderWidth: 2,
                borderColor: '#ffffff',
                elevation: 5,
              }} />
            </Marker>
          ))}
        </MapView>

        {/* Colour legend (bottom-right, same as web) */}
        <View style={{
          position: 'absolute', bottom: 10, right: 8,
          backgroundColor: 'rgba(255,255,255,0.95)',
          borderRadius: 10, padding: 8,
          borderWidth: 1, borderColor: '#e2e8f0',
          elevation: 4,
        }}>
          <Text style={{ fontSize: 8, fontWeight: '700', color: '#94a3b8', marginBottom: 4, letterSpacing: 0.5 }}>MAX OFFER</Text>
          {[
            { color: '#ff2200', label: 'Very High (₹2.5L+)' },
            { color: '#ff8800', label: 'High (₹1.5–2.5L)' },
            { color: '#ffee00', label: 'Medium (₹0.5–1.5L)' },
            { color: '#44cc44', label: 'Low (Upto ₹0.5L)' },
          ].map(({ color, label }) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginRight: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }} />
              <Text style={{ fontSize: 9, color: '#475569' }}>{label}</Text>
            </View>
          ))}
        </View>

        {/* Popup overlay when marker is tapped */}
        {selectedMarker && (
          <MarkerPopup marker={selectedMarker} onClose={() => setSelectedMarker(null)} />
        )}
      </View>
      )}

      {/* Stats Row */}
      {isOpen && stats && (
        <View style={{ flexDirection: 'row', padding: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' }}>
          {[
            { label: 'Cities', value: stats.citiesCount },
            { label: 'OEMs', value: stats.oemsCount },
            { label: 'Records', value: stats.recordsCount },
          ].map((s) => (
            <View key={s.label} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#1e40af' }}>{s.value}</Text>
              <Text style={{ fontSize: 10, color: '#9ca3af' }}>{s.label}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
