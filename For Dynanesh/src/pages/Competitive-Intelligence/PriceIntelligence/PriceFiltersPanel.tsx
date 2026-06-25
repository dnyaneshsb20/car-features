import { useState, useRef, useEffect } from 'react';
import { MapPin, Car, ChevronDown, Calendar, Droplet, Factory, LayoutGrid } from 'lucide-react';
import { createPortal } from 'react-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

interface Props {
  zone: string;
  setZone: (v: string) => void;
  zones: string[];

  region: string;
  setRegion: (v: string) => void;
  regions: string[];

  segment: string;
  setSegment: (v: string) => void;
  segments: string[];

  fuel: string;
  setFuel: (v: string) => void;
  fuels: string[];

  tmlModel: string;
  setTmlModel: (v: string) => void;
  tmlModels: string[];

  offerMonth: string;
  setOfferMonth: (v: string) => void;

  oem: string;
  setOem: (v: string) => void;
  oems: string[];
}

export default function PriceFiltersPanel({
  zone, setZone, zones,
  region, setRegion, regions,
  segment, setSegment, segments,
  fuel, setFuel, fuels,
  tmlModel, setTmlModel, tmlModels,
  offerMonth, setOfferMonth,
  oem, setOem, oems,
}: Props) {
  const [open, setOpen] = useState(false);
  const [tempMonth, setTempMonth] = useState<Date | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  // Format stored offerMonth (e.g. "Feb'26") for display
  const displayMonth = offerMonth && offerMonth !== 'all' ? offerMonth : 'Select Month';

  // Update portal position when opening
  useEffect(() => {
    if (open && panelRef.current) {
      const rect = panelRef.current.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 8,
        left: rect.left - 60,
      });
    }
  }, [open]);

  // Close on outside click or Escape
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!panelRef.current) return;
      const target = e.target as Node;
      if (!panelRef.current.contains(target)) {
        const modal = document.getElementById('price-month-modal');
        if (modal && !modal.contains(target)) setOpen(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const formatMonth = (date: Date) => {
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${monthNames[date.getMonth()]}'${String(date.getFullYear()).slice(2)}`;
  };

  return (
    <div className="p-2 transition-shadow duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-2">

        {/* Tata Model */}
        <div className="group">
          <div className="relative">
            <select
              value={tmlModel}
              onChange={e => setTmlModel(e.target.value)}
              title={tmlModel === 'all' ? 'Select Model' : tmlModel}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-indigo-500
                         focus:ring-2 focus:ring-indigo-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-indigo-300 hover:shadow-md
                         truncate"
            >
              <option value="all">Select Model</option>
              {tmlModels.filter(m => m !== 'all').map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <Car className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Zone */}
        <div className="group">
          <div className="relative">
            <select
              value={zone}
              onChange={e => setZone(e.target.value)}
              title={zone === 'all' ? 'All Zones' : zone}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-blue-500
                         focus:ring-2 focus:ring-blue-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-blue-300 hover:shadow-md
                         truncate"
            >
              {zones.map(z => (
                <option key={z} value={z}>
                  {z === 'all' ? 'All Zones' : z}
                </option>
              ))}
            </select>
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Region */}
        <div className="group">
          <div className="relative">
            <select
              value={region}
              onChange={e => setRegion(e.target.value)}
              title={region === 'all' ? 'All Regions' : region}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-blue-500
                         focus:ring-2 focus:ring-blue-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-blue-300 hover:shadow-md
                         truncate"
            >
              {regions.map(r => (
                <option key={r} value={r}>
                  {r === 'all' ? 'All Regions' : r}
                </option>
              ))}
            </select>
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Segment */}
        <div className="group">
          <div className="relative">
            <select
              value={segment}
              onChange={e => setSegment(e.target.value)}
              title={segment === 'all' ? 'All Segments' : segment}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-blue-500
                         focus:ring-2 focus:ring-blue-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-blue-300 hover:shadow-md
                         truncate"
            >
              {segments.map(s => (
                <option key={s} value={s}>
                  {s === 'all' ? 'All Segments' : s}
                </option>
              ))}
            </select>
            <LayoutGrid className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* OEM */}
        <div className="group">
          <div className="relative">
            <select
              value={oem}
              onChange={e => setOem(e.target.value)}
              title={oem === 'all' ? 'All OEMs' : oem}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-amber-500
                         focus:ring-2 focus:ring-amber-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-amber-300 hover:shadow-md
                         truncate"
            >
              <option value="all">All OEMs</option>
              {oems
                .filter(o => o !== 'all' && o.toLowerCase() !== 'tata')
                .map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
            </select>
            <Factory className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Fuel Type */}
        <div className="group">
          <div className="relative">
            <select
              value={fuel}
              onChange={e => setFuel(e.target.value)}
              title={fuel === 'all' ? 'All Fuel Types' : fuel}
              className="w-full px-4 py-1 pl-10 pr-8 bg-white border-2 border-blue-100
                         rounded-xl text-blue-900 text-sm font-medium focus:border-emerald-500
                         focus:ring-2 focus:ring-emerald-200 focus:outline-none
                         transition-all duration-200 appearance-none
                         hover:border-emerald-300 hover:shadow-md
                         truncate"
            >
              {fuels.map(f => (
                <option key={f} value={f}>
                  {f === 'all' ? 'All Fuel Types' : f}
                </option>
              ))}
            </select>
            <Droplet className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Offer Month — portal-based picker matching MarketingFiltersPanel date range style */}
        <div className="group relative" ref={panelRef}>
          <button
            type="button"
            title={offerMonth && offerMonth !== 'all' ? offerMonth : 'Select Month'} // ✅ ADD this
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(prev => !prev);
            }}
            className={`w-full flex items-center gap-3 bg-white border-2 rounded-xl px-3 py-1 text-sm font-medium transition-all duration-200
              ${open
                ? 'border-blue-500 ring-2 ring-blue-500/10 shadow-sm'
                : 'border-blue-100 hover:border-blue-300 hover:shadow-md'
              }`}
          >
            <Calendar className={`w-5 h-5 ${open ? 'text-blue-600' : 'text-blue-500'}`} />
            <span className="flex-1 text-left text-blue-900 text-sm truncate">
              {displayMonth}
            </span>
            <ChevronDown className={`w-5 h-5 text-blue-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && createPortal(
            <div
              id="price-month-modal"
              className="fixed w-[230px] bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 z-[9999]"
              style={{ top: `${position.top}px`, left: `${position.left}px` }}
            >
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-blue-600" />
                <h3 className="font-semibold text-slate-800 text-sm">Select Month</h3>
              </div>

              <DatePicker
                selected={tempMonth}
                onChange={(date: Date | null) => setTempMonth(date)}
                dateFormat="MMM''yy"
                showMonthYearPicker
                placeholderText="Select month"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm shadow-sm outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition"
              />

              <div className="h-px bg-slate-100 my-4" />

              <div className="flex gap-2">
                <button
                  className="flex-1 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:to-blue-600 shadow-md shadow-blue-200 transition active:scale-95"
                  onClick={() => {
                    if (!tempMonth) return;
                    setOfferMonth(formatMonth(tempMonth));
                    setOpen(false);
                  }}
                >
                  Apply
                </button>
                <button
                  className="flex-1 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-600 hover:bg-slate-50 transition active:scale-95"
                  onClick={() => {
                    setTempMonth(null);
                    setOfferMonth('all');
                    setOpen(false);
                  }}
                >
                  Reset
                </button>
              </div>
            </div>,
            document.body
          )}
        </div>

      </div>
    </div>
  );
}
