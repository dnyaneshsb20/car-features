import { MapPin, Building2, Car, Factory, ChevronDown, Calendar } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

interface Props {
  region: string;
  setRegion: (v: string) => void;
  regions: string[];
  city: string;
  setCity: (v: string) => void;
  cities: string[];
  oem: string;
  setOem: (v: string) => void;
  allOems: string[];
  tmlModel: string;
  setTmlModel: (v: string) => void;
  tmlModels: string[];
  syncTime: string;
  onRefresh: () => void;
  fromMonth: string;
  setFromMonth: (v: string) => void;
  toMonth: string;
  setToMonth: (v: string) => void;
}

// ✅ MOVE parseMonth OUTSIDE the component entirely — pure function
const parseMonth = (val: string | undefined): Date | null => {
  if (!val) return null;
  const [year, month] = val.split('-').map(Number);
  if (!year || !month) return null;
  return new Date(year, month - 1, 1);
};

export default function MarketingFiltersPanel({
  region, setRegion, regions,
  city, setCity, cities,
  oem, setOem, allOems,
  tmlModel, setTmlModel, tmlModels,
  fromMonth, setFromMonth,
  toMonth, setToMonth,
}: Props) {
  const [open, setOpen] = useState(false);
  const [tempFrom, setTempFrom] = useState<Date | null>(() => parseMonth(fromMonth));
  const [tempTo, setTempTo] = useState<Date | null>(() => parseMonth(toMonth));
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const formatMonthPretty = (val: string) => {
    if (!val) return '';
    const [y, m] = val.split('-');
    const d = new Date(Number(y), Number(m) - 1);
    return d
      .toLocaleString('en-IN', { month: 'short', year: '2-digit' })
      .toUpperCase();
  };

  // ✅ FIX 1: sync tempFrom/tempTo when props change externally
  useEffect(() => {
    setTempFrom(parseMonth(fromMonth));
    setTempTo(parseMonth(toMonth));
  }, [fromMonth, toMonth]);

  // Update position when opening
  useEffect(() => {
    if (open && panelRef.current) {
      const rect = panelRef.current.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 8,
        left: rect.left - 20
      });
    }
  }, [open]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!panelRef.current) return;
      const target = e.target as Node;
      
      // Check if click is outside both button and modal
      if (!panelRef.current.contains(target)) {
        const modal = document.getElementById('date-range-modal');
        if (modal && !modal.contains(target)) {
          setOpen(false);
        }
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

  // ✅ FIX 2: add maxDate to both DatePickers
  const today = new Date();

  return (
    <div className="p-2 transition-shadow duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2">
        {/* Tata Model Filter */}
        <div className="group">
          <div className="relative">
            <select
              value={tmlModel}
              onChange={e => setTmlModel(e.target.value)}
              className="w-full px-4 py-1 pl-10 bg-white border-2 border-blue-100 
                       rounded-xl text-blue-900 text-sm font-medium focus:border-indigo-500 
                       focus:ring-2 focus:ring-indigo-200 focus:outline-none 
                       transition-all duration-200 appearance-none
                       hover:border-indigo-300 hover:shadow-md"
            >
              <option value="all" className="py-2">Select Model</option>
              {tmlModels.filter(m => m !== 'all').map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <Car className="absolute left-3 top-1/2 transform -translate-y-1/2 
                           w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 
                                 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Region Filter */}
        <div className="group">
          <div className="relative">
            <select
              value={region}
              onChange={e => setRegion(e.target.value)}
              className="w-full px-4 text-sm py-1 pl-10 bg-white border-2 border-blue-100 
                        rounded-xl text-blue-900 font-medium focus:border-blue-500 
                        focus:ring-2 focus:ring-blue-200 focus:outline-none 
                        transition-all duration-200 appearance-none
                        hover:border-blue-300 hover:shadow-md"
            >
              {regions.map(r => (
                <option
                  key={r}
                  value={r}
                  className="py-2 text-sm"
                >
                  {r === 'all' ? 'All Regions' : `${r}`}
                </option>
              ))}
            </select>
            <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 
                            w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 
                                  w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* City Filter */}
        <div className="group">
          <div className="relative">
            <select
              value={city}
              onChange={e => setCity(e.target.value)}
              className="w-full px-4 text-sm py-1 pl-10 bg-white border-2 border-blue-100 
                       rounded-xl text-blue-900 font-medium focus:border-emerald-500 
                       focus:ring-2 focus:ring-emerald-200 focus:outline-none 
                       transition-all duration-200 appearance-none
                       hover:border-emerald-300 hover:shadow-md"
            >
              {cities.map(c => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Cities' : c}
                </option>
              ))}
            </select>
            <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 
                               w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 
                                 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Competitor OEM Filter */}
        <div className="group">
          <div className="relative">
            <select
              value={oem}
              onChange={e => setOem(e.target.value)}
              className="w-full px-4 py-1 pl-10 bg-white border-2 border-blue-100 
                       rounded-xl text-blue-900 text-sm font-medium focus:border-amber-500 
                       focus:ring-2 focus:ring-amber-200 focus:outline-none 
                       transition-all duration-200 appearance-none
                       hover:border-amber-300 hover:shadow-md"
            >
              <option value="all" className="py-2">All OEMs</option>
              {allOems
                .filter(o => o !== 'all' && o.toLowerCase() !== 'tata')
                .map(o => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))
              }
            </select>
            <Factory className="absolute left-3 top-1/2 transform -translate-y-1/2 
                              w-5 h-5 text-blue-500 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 
                                 w-5 h-5 text-blue-400 pointer-events-none" />
          </div>
        </div>

        {/* Date Range Filter */}
        <div className="group relative" ref={panelRef}>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(prev => !prev);
            }}
            className={`w-full flex items-center gap-3 bg-white border-2 rounded-xl px-3 py-1 text-xs font-medium transition-all duration-200 
              ${open ? 'border-blue-500 ring-2 ring-blue-500/10 shadow-sm' : 'border-blue-100 hover:border-blue-300 hover:shadow-md'}`}
          >
            <Calendar className={`w-5 h-5 ${open ? 'text-blue-600' : 'text-blue-500'}`} />
            <span className="flex-1 text-left text-blue-900 text-sm truncate">
              {fromMonth && toMonth
                ? `${formatMonthPretty(fromMonth)} - ${formatMonthPretty(toMonth)}`
                : "Select Range"}
            </span>
            <ChevronDown className={`w-5 h-5 text-blue-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </button>

          {/* Render modal using Portal */}
          {open && createPortal(
            <div
              id="date-range-modal"
              className="fixed w-[230px] bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 z-30"
              style={{ top: `${position.top}px`, left: `${position.left}px` }}
            >
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-blue-600" />
                <h3 className="font-semibold text-slate-800 text-sm">
                  Select Range
                </h3>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block mb-1 text-[11px] font-medium text-slate-500">From</label>
                  <DatePicker
                    selected={tempFrom}
                    onChange={(date: Date | null) => setTempFrom(date)}
                    dateFormat="yyyy-MM"
                    showMonthYearPicker
                    maxDate={today}  // ✅ FIX 2: prevent future month selection
                    placeholderText="Select month"
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm shadow-sm outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-[11px] font-medium text-slate-500">To</label>
                  <DatePicker
                    selected={tempTo}
                    onChange={(date: Date | null) => setTempTo(date)}
                    dateFormat="yyyy-MM"
                    showMonthYearPicker
                    maxDate={today}  // ✅ FIX 2: prevent future month selection
                    placeholderText="Select month"
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm shadow-sm outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition"
                  />
                </div>
              </div>

              <div className="h-px bg-slate-100 my-4" />

              <button
                className="w-full py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:to-blue-600 shadow-md shadow-blue-200 transition active:scale-95"
                onClick={() => {
                  if (!tempFrom || !tempTo) return;

                  const formatMonth = (d: Date) =>
                    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

                  if (tempFrom > tempTo) {
                    setFromMonth(formatMonth(tempTo));
                    setToMonth(formatMonth(tempFrom));
                  } else {
                    setFromMonth(formatMonth(tempFrom));
                    setToMonth(formatMonth(tempTo));
                  }

                  setOpen(false);
                }}
              >
                Apply Range
              </button>
            </div>,
            document.body
          )}
        </div>
      </div>
    </div>
  );
}
