import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import LocationDetailsModal from './LocationDetailsModal';
import { SAMPLE_DATA } from '../../data/heat-map-data';

// Custom pin icon with bubble
const createCustomPinIcon = (color: string, newsCount: number) => {
  return L.divIcon({
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="1.5">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
          <circle cx="12" cy="10" r="3" fill="white" stroke="${color}" stroke-width="2"/>
        </svg>
        <div style="
          background: white;
          border: 2px solid ${color};
          border-radius: 50%;
          padding: 4px 8px;
          font-size: 12px;
          font-weight: 600;
          color: #1a1a1a;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
          min-width: 40px;
          text-align: center;
          margin-top: -8px;
        ">
          ${newsCount}
        </div>
      </div>
    `,
    iconSize: [32, 56],
    iconAnchor: [16, 56],
    popupAnchor: [0, -56],
    className: 'custom-map-pin',
  });
};

// Component to handle zoom/popups
function ZoomHandler({ onZoomChange, onPopupStateChange }: {
  onZoomChange: (zoom: number, center: [number, number]) => void;
  onPopupStateChange: (isOpen: boolean) => void;
}) {
  const map = useMap();
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const handleZoomOrMove = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        const center = map.getCenter();
        onZoomChange(map.getZoom(), [center.lat, center.lng]);
      }, 300);
    };

    const handlePopupOpen = () => onPopupStateChange(true);
    const handlePopupClose = () => onPopupStateChange(false);

    map.on('zoomend', handleZoomOrMove);
    map.on('moveend', handleZoomOrMove);
    map.on('popupopen', handlePopupOpen);
    map.on('popupclose', handlePopupClose);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      map.off('zoomend', handleZoomOrMove);
      map.off('moveend', handleZoomOrMove);
      map.off('popupopen', handlePopupOpen);
      map.off('popupclose', handlePopupClose);
    };
  }, [map, onZoomChange, onPopupStateChange]);

  return null;
}

// Main HeatMap component
export default function HeatMap({ mode }: { mode: 'risk' | 'opportunity' }) {
  const [zoom, setZoom] = useState(2);
  const [dataLevel, setDataLevel] = useState<'world' | 'country' | 'state' | 'city'>('world');
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  
  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{
    name: string;
    coordinates: [number, number];
    newsCount: number;
    avgScore: number;
    type: 'country' | 'state' | 'city';
  } | null>(null);

  // Get color based on score
  const getColor = useCallback((score: number) => {
    if (mode === 'risk') {
      if (score >= 80) return '#820401'; // Critical
      if (score >= 60) return '#DE542C'; // High
      if (score >= 30) return '#EE9A2A'; // Medium
      return '#E7E34E'; // Low
    } else {
      if (score >= 80) return '#005000'; // Outstanding
      if (score >= 60) return '#007601'; // Excellent
      if (score >= 30) return '#00a000'; // Good
      return '#a6f601'; // Fair
    }
  }, [mode]);

  // Filter data based on zoom level
  const getFilteredData = useCallback(() => {
    if (dataLevel === 'world') {
      return SAMPLE_DATA.countries.map(country => ({
        name: country.name,
        coordinates: country.capital.coordinates as [number, number],
        newsCount: country.newsCount,
        avgScore: country.avgScore,
        type: 'country' as const,
        id: country.name,
      }));
    } else if (dataLevel === 'country' && selectedCountry) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      return country?.states.map(state => ({
        name: state.name,
        coordinates: state.capital.coordinates as [number, number],
        newsCount: state.newsCount,
        avgScore: state.avgScore,
        type: 'state' as const,
        id: state.name,
      })) || [];
    } else if (dataLevel === 'state' && selectedState) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      const state = country?.states.find(s => s.name === selectedState);
      return state?.cities.map(city => ({
        name: city.name,
        coordinates: city.coordinates as [number, number],
        newsCount: city.newsCount,
        avgScore: city.avgScore,
        type: 'city' as const,
        id: city.name,
      })) || [];
    }
    return [];
  }, [dataLevel, selectedCountry, selectedState]);

  const filteredData = useMemo(getFilteredData, [getFilteredData]);

  // Handle zoom/pan changes
  const handleViewChange = useCallback((newZoom: number, newCenter: [number, number]) => {
    const newLevel = newZoom < 5 ? 'world' : newZoom < 8 ? 'country' : 'state';
    setZoom(newZoom);
    setDataLevel(newLevel);

    // Auto-select country/state if zoomed in
    if (newLevel === 'country') {
      const country = SAMPLE_DATA.countries.find(c =>
        Math.abs(c.capital.coordinates[0] - newCenter[0]) < 5 &&
        Math.abs(c.capital.coordinates[1] - newCenter[1]) < 5
      );
      if (country) setSelectedCountry(country.name);
    } else if (newLevel === 'state' && selectedCountry) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      const state = country?.states.find(s =>
        Math.abs(s.capital.coordinates[0] - newCenter[0]) < 2 &&
        Math.abs(s.capital.coordinates[1] - newCenter[1]) < 2
      );
      if (state) setSelectedState(state.name);
    }
  }, [selectedCountry]);

  // Handle marker click
  const handleMarkerClick = useCallback((location: typeof filteredData[0]) => {
    setSelectedLocation(location);
    setModalOpen(true);
  }, []);

  // Close modal
  const handleCloseModal = useCallback(() => {
    setModalOpen(false);
    setSelectedLocation(null);
  }, []);

  return (
    <div className="relative w-full h-full rounded-lg overflow-hidden">
      <MapContainer
        center={[20, 0]}
        zoom={2}
        style={{ width: '100%', height: '100%' }}
        scrollWheelZoom={true}
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />

        {/* Render pins with bubbles */}
        {filteredData.map((location) => {
          const color = getColor(location.avgScore); // Use avgScore instead of newsCount
          const pinIcon = createCustomPinIcon(color, location.newsCount);

          return (
            <Marker 
              key={`${location.id}-${dataLevel}`} 
              position={location.coordinates} 
              icon={pinIcon}
              eventHandlers={{
                click: () => handleMarkerClick(location)
              }}
            >
            </Marker>
          );
        })}

        <ZoomHandler
          onZoomChange={handleViewChange}
          onPopupStateChange={setIsPopupOpen}
        />
      </MapContainer>

      {/* Legend */}
      {!isPopupOpen && (
        <div className="absolute bottom-4 right-4 bg-white/90 p-3 rounded-lg shadow-lg border" style={{ zIndex: 10 }}>
          <h4 className="font-semibold mb-2 text-sm">{mode === 'risk' ? 'Risk Impact' : 'Opportunity Potential'}</h4>
          <div className="space-y-1">
            {mode === 'risk' ? (
              <>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#E7E34E] border border-[#E7E34E]"></div>
                  <span className="text-xs">Low (0-30)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#EE9A2A] border border-[#EE9A2A]"></div>
                  <span className="text-xs">Medium (30-60)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#DE542C] border border-[#DE542C]"></div>
                  <span className="text-xs">High (60-80)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#820401] border border-[#820401]"></div>
                  <span className="text-xs">Critical (80-100)</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#a6f601] border border-[#a6f601]"></div>
                  <span className="text-xs">Fair (0-30)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#00a000] border border-[#00a000]"></div>
                  <span className="text-xs">Good (30-60)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#007601] border border-[#007601]"></div>
                  <span className="text-xs">Excellent (60-80)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#005000] border border-[#005000]"></div>
                  <span className="text-xs">Outstanding (80-100)</span>
                </div>
              </>
            )}
          </div>
          <div className="mt-2 pt-2 border-t text-xs space-y-1">
            <div>Zoom: {zoom.toFixed(1)}</div>
            <div>Level: {dataLevel}</div>
          </div>
        </div>
      )}

      {/* Location Details Modal */}
      <LocationDetailsModal
        isOpen={modalOpen}
        onClose={handleCloseModal}
        locationData={selectedLocation}
        mode={mode}
      />
    </div>
  );
}