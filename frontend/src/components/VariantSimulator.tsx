import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import BASE_URL from '../util';
import {
  FaFlask, FaCheckCircle, FaTimesCircle, FaExclamationTriangle, FaCar, FaCogs,
  FaRupeeSign, FaTrophy, FaChevronDown, FaChevronUp, FaBalanceScale,
  FaPlay, FaSpinner, FaTag, FaInfoCircle, FaFileDownload, FaLightbulb,
  FaArrowUp, FaArrowDown, FaMinus,
  FaCheckSquare, FaRegSquare
} from "react-icons/fa";
import { SiTata } from "react-icons/si";

// ───── INTERFACES ─────
interface VariantSimulatorProps {
  vehicleType: string;
}

interface FeatureItem {
  feature: string;
  category: string;
  value: any;
  has_feature: boolean;
}

interface SandboxFeature {
  feature: string;
  category: string;
  weight: number;
  possible_values: string[];
}

interface Competitor {
  oem: string;
  model: string;
  variants: string[];
  base_variant: string;
  base_price: number | null;
  prices: Record<string, number>;
  features: FeatureItem[];
}

interface SimInitData {
  tata_model: string;
  tata_variant: string;
  tata_base_price: number | null;
  tata_features: FeatureItem[];
  competitors: Competitor[];
  sandbox: SandboxFeature[];
}

interface CategoryBreakdown {
  category: string;
  sim_score: number;
  rival_score: number;
  winner: string;
}

interface ScoreBreakdown {
  featureScore: number;
  priceScore: number;
  segmentFitScore: number;
  uniquenessScore: number;
}

interface CompetitorResult {
  name: string;
  brand: string;
  price: number | null;
  score: number;
  delta: number;
  youWin: boolean;
}

interface MarketProjection {
  shareGain: number;
  projectedMonthlySales: number;
  competitiveAdvantage: string;
  monthlyProjection: number[];
  topCompetitorName: string;
  topCompetitorMonthlyProjection: number[];
}

interface Recommendation {
  type: 'success' | 'warning' | 'info';
  message: string;
}

interface SimResult {
  simulated_score: number;
  rival_score: number;
  sim_feature_count: number;
  rival_feature_count: number;
  base_price: number | null;
  rival_price: number | null;
  effective_price: number | null;
  sim_price_per_feature: number | null;
  rival_price_per_feature: number | null;
  verdict: string;
  status: 'win' | 'loss' | 'tie';
  category_breakdown: CategoryBreakdown[];
  sim_features_present: number;
  sim_features_absent: number;
  rival_features_present: number;
  rival_features_absent: number;
  // V2 enhanced fields
  variant_name?: string;
  total_score?: number;
  score_breakdown?: ScoreBreakdown;
  competitor_results?: CompetitorResult[];
  market_projection?: MarketProjection;
  recommendations?: Recommendation[];
}

const DIM_COLORS: Record<string, string> = {
  'Safety': '#2171c7',
  'ADAS Feature': '#e85d04',
  'Comfort & Convenience': '#1a8c5e',
  'Advance Internet Feature': '#6e44d4',
  'Entertainment & Communication': '#c0700a',
  'Exterior': '#2e7d6e',
  'Interior': '#6b4a10',
  'Charging': '#0891b2',
  'Dimensions & Capacity': '#5a67d8',
  'Engine & Transmission': '#9c4221',
  'Fuel & Performance': '#2b6cb0',
  'Suspension, Steering & Brakes': '#702459'
};

// ───── ANIMATED SCORE GAUGE ─────
const ScoreGauge: React.FC<{ score: number }> = ({ score }) => {
  const [offset, setOffset] = useState(314);
  const circumference = 2 * Math.PI * 50; // ~314

  useEffect(() => {
    const target = circumference - (score / 100) * circumference;
    let start: number | null = null;
    const startOffset = circumference;
    const duration = 1500;

    const animate = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setOffset(startOffset - (startOffset - target) * eased);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [score, circumference]);

  const strokeColor = score >= 80 ? '#16a34a' : score >= 60 ? '#ca8a04' : '#dc2626';

  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label={`Variant score: ${score} out of 100`}>
        <circle cx="60" cy="60" r="50" fill="none" stroke="#e5e7eb" strokeWidth="10" />
        <circle
          cx="60" cy="60" r="50" fill="none"
          stroke={strokeColor} strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
          style={{ transition: 'none' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-gray-800">{score}</span>
        <span className="text-sm text-gray-400">/100</span>
      </div>
    </div>
  );
};

// ───── MAIN COMPONENT ─────
const VariantSimulator: React.FC<VariantSimulatorProps> = ({ vehicleType }) => {
  // Step 1: TATA selection
  const [tataModels, setTataModels] = useState<string[]>([]);
  const [tataModel, setTataModel] = useState('');

  // Step 2: Init data from backend
  const [initData, setInitData] = useState<SimInitData | null>(null);
  const [initLoading, setInitLoading] = useState(false);

  // Step 3: Rival selection
  const [selectedRivalIdx, setSelectedRivalIdx] = useState<number>(0);
  const [rivalVariant, setRivalVariant] = useState('');

  // Step 4: Feature sandbox state
  const [checkedFeatures, setCheckedFeatures] = useState<Set<string>>(new Set());
  const [baseFeatures, setBaseFeatures] = useState<Set<string>>(new Set());
  const [featureValues, setFeatureValues] = useState<Record<string, string>>({});
  const [expandedCat, setExpandedCat] = useState<string | null>(null);

  // Step 5: Target price, variant name & simulation
  const [targetPrice, setTargetPrice] = useState<number | ''>('');
  const [variantName, setVariantName] = useState('');
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load TATA models on mount
  useEffect(() => {
    axios.post<string[]>(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType })
      .then(res => setTataModels(res.data)).catch(console.error);
    setTataModel(''); setInitData(null); setSimResult(null);
  }, [vehicleType]);

  // Load init data when model is selected
  useEffect(() => {
    let isMounted = true;
    if (tataModel) {
      setInitLoading(true);
      setSimResult(null);
      axios.post<SimInitData>(`${BASE_URL}/simulator-init`, {
        vehicle_type: vehicleType,
        tata_model: tataModel,
        tata_variant: ''
      }).then(res => {
        if (!isMounted) return;
        setInitData(res.data);
        const baseFeatSet = new Set<string>();
        const valMap: Record<string, string> = {};
        res.data.tata_features.forEach(f => {
          if (f.has_feature) {
            baseFeatSet.add(f.feature);
            if (f.value !== true && f.value !== null) {
              valMap[f.feature] = String(f.value);
            }
          }
        });
        setBaseFeatures(new Set(baseFeatSet));
        setCheckedFeatures(new Set(baseFeatSet));
        setFeatureValues(valMap);
        if (res.data.competitors.length > 0) {
          setSelectedRivalIdx(0);
          setRivalVariant(res.data.competitors[0].base_variant || '');
        }
        const cats = Array.from(new Set(res.data.sandbox.map(f => f.category)));
        setExpandedCat(cats.length > 0 ? cats[0] : null);
      }).catch(err => {
        if (!isMounted) return;
        console.error(err);
        setError("Failed to load simulator data. Check backend.");
      }).finally(() => {
        if (isMounted) setInitLoading(false);
      });
    } else {
      setInitData(null);
    }
    return () => { isMounted = false; };
  }, [tataModel, vehicleType]);

  // Auto-set rival variant when competitor changes
  useEffect(() => {
    if (initData && initData.competitors[selectedRivalIdx]) {
      setRivalVariant(initData.competitors[selectedRivalIdx].base_variant || '');
      setSimResult(null);
    }
  }, [selectedRivalIdx, initData]);

  const toggleFeature = (feat: string) => {
    const next = new Set(checkedFeatures);
    if (next.has(feat)) next.delete(feat); else next.add(feat);
    setCheckedFeatures(next);
  };

  const setFeatureValue = (feat: string, val: string) => {
    setFeatureValues(prev => ({ ...prev, [feat]: val }));
  };

  const toggleCategory = (cat: string) => {
    setExpandedCat(prev => prev === cat ? null : cat);
  };

  const handleResetSandbox = () => {
    setCheckedFeatures(new Set(baseFeatures));
  };

  const handleSimulate = async () => {
    if (!initData || !initData.competitors[selectedRivalIdx]) return;
    const rival = initData.competitors[selectedRivalIdx];
    setError(null); setSimLoading(true);

    const addedFeatures = Array.from(checkedFeatures).filter(f => !baseFeatures.has(f));
    const removedFeatures = Array.from(baseFeatures).filter(f => !checkedFeatures.has(f));

    try {
      const res = await axios.post<SimResult>(`${BASE_URL}/simulate-variant-v2`, {
        vehicle_type: vehicleType,
        tata_model: tataModel,
        tata_variant: initData.tata_variant,
        rival_oem: rival.oem,
        rival_model: rival.model,
        rival_variant: rivalVariant,
        added_features: addedFeatures,
        removed_features: removedFeatures,
        feature_value_overrides: featureValues,
        target_price: targetPrice || null,
        variant_name: variantName || `${tataModel} Prototype`
      });
      setSimResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || "Simulation failed.");
    } finally {
      setSimLoading(false);
    }
  };

  // Group sandbox features by category
  const groupedSandbox = useMemo(() => {
    if (!initData) return {};
    const groups: Record<string, SandboxFeature[]> = {};
    initData.sandbox.forEach(f => {
      if (!groups[f.category]) groups[f.category] = [];
      groups[f.category].push(f);
    });
    return groups;
  }, [initData]);

  const selectedRival = initData?.competitors[selectedRivalIdx];

  const getCatColorSafe = (cat: string) => {
    const norm = Object.keys(DIM_COLORS).find(k => k.toLowerCase() === cat.toLowerCase());
    return norm ? DIM_COLORS[norm] : '#3B82F6';
  };

  const handleExportReport = () => {
    if (!simResult) return;
    const data = JSON.stringify(simResult, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `simulation_report_${variantName || 'variant'}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  // ───── SCORE COLOR HELPER ─────
  const getScoreColor = (val: number, max: number) => {
    const pct = val / max;
    if (pct >= 0.75) return 'text-green-600 font-semibold';
    if (pct >= 0.5) return 'text-yellow-600 font-semibold';
    return 'text-red-500 font-semibold';
  };

  // ───── RENDER ─────
  return (
    <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] animate-fadeInUp flex flex-col">

      {/* ═══════ HEADER ═══════ */}
      <div className="bg-white border-b border-gray-100 p-6 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-3 text-gray-800">
            <FaFlask className="text-blue-500" />
            "What-If" Variant Simulator & Planner
          </h2>
          <p className="text-gray-500 mt-1 text-sm">Design a virtual variant and test it against the competition before it goes to production.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleExportReport}
            disabled={!simResult}
            className={`flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold transition-colors ${simResult ? 'text-gray-600 hover:bg-gray-50' : 'opacity-50 cursor-not-allowed text-gray-400'}`}
            aria-label="Export report">
            <FaFileDownload /> Export Report
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-3 flex items-center gap-2 text-sm border-b border-red-200">
          <FaExclamationTriangle /> {error}
        </div>
      )}

      {/* ═══════ STEP 1: SELECT TATA MODEL ═══════ */}
      <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-white">
        <div className="flex items-center gap-3 mb-3">
          <span className="bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">1</span>
          <FaCar className="text-blue-500" />
          <h3 className="font-bold text-gray-800 text-sm">Select TATA Base Model</h3>
        </div>
        <div className="flex gap-4 flex-wrap">
          <select value={tataModel} onChange={e => setTataModel(e.target.value)}
            className="flex-1 min-w-[200px] p-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 outline-none font-medium text-gray-700">
            <option value="">-- Select TATA Model --</option>
            {tataModels.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          {tataModel && initData?.tata_variant && (
            <div className="flex items-center gap-2 bg-blue-50 text-blue-800 px-4 py-2 rounded-xl font-bold text-sm border border-blue-100">
              <FaInfoCircle /> Auto-Selected Base: {initData.tata_variant}
            </div>
          )}
          {tataModel && initData?.tata_base_price && (
            <div className="flex items-center gap-2 bg-blue-100 text-blue-800 px-4 py-2 rounded-xl font-bold text-sm">
              <FaRupeeSign /> Base Price: Rs.{initData.tata_base_price} Lakhs
            </div>
          )}
        </div>
      </div>

      {/* LOADING STATE */}
      {initLoading && (
        <div className="flex justify-center items-center h-40 flex-col flex-1">
          <SiTata className="animate-spin text-5xl text-blue-600 mb-3" />
          <p className="text-gray-500 font-semibold">Loading competitor data & features...</p>
        </div>
      )}

      {/* ═══════ MAIN CONTENT: TWO-PANEL LAYOUT ═══════ */}
      {tataModel && initData && !initLoading && (
        <div className="flex flex-col lg:flex-row flex-1 min-h-0">

          {/* ═══════ LEFT PANEL: CONFIGURATOR ═══════ */}
          <div className="lg:w-1/2 w-full p-5 border-r border-gray-100 bg-gray-50/30 flex flex-col gap-4 overflow-y-auto" style={{ maxHeight: '900px', scrollbarWidth: 'thin' }}>

            {/* STEP 2: COMPETITOR SELECTION */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">2</span>
                <FaBalanceScale className="text-blue-500" />
                <h3 className="font-bold text-gray-800 text-sm">Select Primary Competitor</h3>
                <span className="text-xs text-blue-600 font-bold ml-auto">({initData.competitors.length} mapped)</span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {initData.competitors.map((comp, idx) => (
                  <button key={idx}
                    onClick={() => setSelectedRivalIdx(idx)}
                    className={`px-3 py-2 rounded-lg font-semibold text-xs transition-all border-2 ${idx === selectedRivalIdx
                        ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'
                      }`}>
                    {comp.model}
                    {comp.base_price && <span className="ml-1 opacity-70">Rs.{comp.base_price}L</span>}
                  </button>
                ))}
              </div>
              {selectedRival && (
                <div className="mt-2 flex items-center gap-3">
                  <span className="text-xs text-gray-500 font-medium">Variant:</span>
                  <select value={rivalVariant} onChange={e => { setRivalVariant(e.target.value); setSimResult(null); }}
                    className="p-1.5 border-2 border-gray-200 rounded-lg text-xs font-medium focus:border-blue-400 outline-none text-gray-700">
                    {selectedRival.variants.map(v => (
                      <option key={v} value={v}>{v} {selectedRival.prices[v] ? `(Rs.${selectedRival.prices[v]}L)` : ''}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* STEP 3: FEATURE SANDBOX */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">3</span>
                  <FaCogs className="text-blue-500" />
                  <h3 className="font-bold text-gray-800 text-sm">Feature Sandbox</h3>
                  <span className="text-xs text-gray-500 ml-1 font-medium">
                    {checkedFeatures.size} selected
                    {checkedFeatures.size - baseFeatures.size > 0 ? ` · +${checkedFeatures.size - baseFeatures.size} added` : ''}
                    {Array.from(baseFeatures).filter(f => !checkedFeatures.has(f)).length > 0 ? ` · -${Array.from(baseFeatures).filter(f => !checkedFeatures.has(f)).length} removed` : ''}
                  </span>
                </div>
                <button
                  onClick={handleResetSandbox}
                  disabled={!(checkedFeatures.size !== baseFeatures.size || Array.from(checkedFeatures).some(f => !baseFeatures.has(f)))}
                  className={`text-xs font-bold px-3 py-1 rounded-lg transition-colors border ${(checkedFeatures.size !== baseFeatures.size || Array.from(checkedFeatures).some(f => !baseFeatures.has(f)))
                      ? 'text-red-600 bg-red-50 hover:bg-red-100 border-red-200'
                      : 'text-gray-400 bg-gray-100 border-gray-200 cursor-not-allowed opacity-60'
                    }`}>
                  Reset
                </button>
              </div>
              <p className="text-xs text-gray-400 mb-2 font-medium">Check/uncheck features for your prototype variant.</p>

              <div className="max-h-[350px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
                {Object.entries(groupedSandbox).map(([cat, features]) => {
                  const hex = getCatColorSafe(cat);
                  const r = parseInt(hex.slice(1, 3), 16);
                  const g = parseInt(hex.slice(3, 5), 16);
                  const b = parseInt(hex.slice(5, 7), 16);
                  const catBg = `rgba(${r}, ${g}, ${b}, 0.1)`;
                  return (
                    <div key={cat} className="mb-1.5">
                      <button onClick={() => toggleCategory(cat)}
                        style={{ backgroundColor: catBg, color: hex }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg font-bold text-xs transition-colors border border-transparent hover:border-gray-200">
                        <span>{cat.toUpperCase()} ({features.length})</span>
                        {expandedCat === cat ? <FaChevronUp className="text-xs" /> : <FaChevronDown className="text-xs" />}
                      </button>
                      {expandedCat === cat && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1 py-1.5 px-0.5">
                          {features.map(f => {
                            const isBase = baseFeatures.has(f.feature);
                            const isChecked = checkedFeatures.has(f.feature);
                            const wasAdded = isChecked && !isBase;
                            const wasRemoved = !isChecked && isBase;
                            return (
                              <div key={f.feature}
                                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border transition-colors cursor-pointer text-xs ${wasAdded ? 'bg-green-50 border-green-300' :
                                    wasRemoved ? 'bg-red-50 border-red-200 opacity-60' :
                                      isChecked ? 'bg-blue-50 border-blue-200 shadow-sm' :
                                        'bg-white border-gray-200 hover:border-gray-300'
                                  }`}
                                onClick={() => toggleFeature(f.feature)}>
                                {isChecked ? <FaCheckSquare className="text-blue-600 text-sm flex-shrink-0" /> : <FaRegSquare className="text-gray-300 text-sm flex-shrink-0" />}
                                <span className={`flex-1 truncate ${isChecked ? 'text-gray-800 font-semibold' : 'text-gray-500 font-medium'}`} title={f.feature}>
                                  {f.feature}
                                </span>
                                {isBase && isChecked && <span className="text-[9px] bg-blue-200 text-blue-800 px-1 py-0.5 rounded font-bold flex-shrink-0">BASE</span>}
                                {wasAdded && <span className="text-[9px] bg-green-200 text-green-800 px-1 py-0.5 rounded font-bold flex-shrink-0">+NEW</span>}
                                {wasRemoved && <span className="text-[9px] bg-red-200 text-red-800 px-1 py-0.5 rounded font-bold flex-shrink-0">REMOVED</span>}
                                {f.possible_values.length > 0 && isChecked && (
                                  <select
                                    value={featureValues[f.feature] || ''}
                                    onChange={e => { e.stopPropagation(); setFeatureValue(f.feature, e.target.value); }}
                                    onClick={e => e.stopPropagation()}
                                    className="text-[10px] border border-gray-300 rounded px-1 py-0.5 bg-white flex-shrink-0 max-w-[70px] shadow-sm font-medium text-gray-700 outline-none focus:border-blue-500">
                                    <option value="">--</option>
                                    {f.possible_values.map(v => <option key={v} value={v}>{v}</option>)}
                                  </select>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 4: TARGET PRICE */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">4</span>
                <FaRupeeSign className="text-blue-500" />
                <h3 className="font-bold text-gray-800 text-sm">Set Target Ex-Showroom Price</h3>
              </div>
              <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                <span className="px-3 py-2 bg-gray-50 text-gray-500 text-sm border-r border-gray-300">Rs.</span>
                <input type="number" value={targetPrice}
                  onChange={e => setTargetPrice(e.target.value ? parseFloat(e.target.value) : '')}
                  className="flex-1 px-3 py-2 outline-none text-sm text-gray-800 font-bold" placeholder="e.g. 10.5" step="0.1" />
                <span className="px-3 py-2 bg-gray-50 text-gray-500 text-sm border-l border-gray-300">Lakhs</span>
              </div>
              {initData.tata_base_price && (
                <p className="text-xs text-gray-400 mt-1">Base variant price: Rs.{initData.tata_base_price}L</p>
              )}
            </div>

            {/* STEP 5: VARIANT NAME */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">5</span>
                <FaTag className="text-blue-500" />
                <h3 className="font-bold text-gray-800 text-sm">Name Your Variant</h3>
              </div>
              <input type="text" value={variantName}
                onChange={e => setVariantName(e.target.value)}
                maxLength={40}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={`e.g. ${tataModel} Smart Plus`} />
              <p className="text-xs text-gray-400 text-right mt-1">{variantName.length} / 40</p>
            </div>

            {/* RUN SIMULATION BUTTON */}
            <button onClick={handleSimulate} disabled={simLoading || !selectedRival}
              className="w-full py-3 rounded-xl font-bold text-sm bg-blue-600 text-white hover:bg-blue-700 transition-all shadow-[0_4px_10px_rgba(37,99,235,0.2)] hover:shadow-[0_6px_15px_rgba(37,99,235,0.3)] flex justify-center items-center gap-2 disabled:opacity-50 disabled:shadow-none">
              {simLoading ? (
                <><FaSpinner className="animate-spin text-lg" /> Calculating...</>
              ) : (
                <><FaPlay className="text-sm" /> Run Simulation</>
              )}
            </button>
          </div>

          {/* ═══════ RIGHT PANEL: RESULTS ═══════ */}
          <div className="lg:w-1/2 w-full p-6 bg-white flex flex-col gap-6 overflow-y-auto" style={{ maxHeight: '900px', scrollbarWidth: 'thin' }}>

            {/* Loading skeleton */}
            {simLoading && (
              <div className="flex flex-col gap-4 animate-pulse">
                <div className="h-40 w-40 rounded-full bg-gray-200 mx-auto"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto"></div>
                <div className="h-32 bg-gray-200 rounded"></div>
                <div className="h-48 bg-gray-200 rounded"></div>
              </div>
            )}

            {/* Empty state */}
            {!simResult && !simLoading && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-20">
                <FaFlask className="text-7xl text-gray-200 mb-4" />
                <h3 className="text-lg font-semibold text-gray-300 mb-2">No Simulation Run Yet</h3>
                <p className="text-sm text-gray-300 max-w-xs">Configure your variant on the left and click Run Simulation to see competitive analysis here.</p>
              </div>
            )}

            {/* ═══════ SIMULATION RESULTS ═══════ */}
            {simResult && !simLoading && (
              <div className="flex flex-col gap-6 animate-fadeIn">

                {/* Verdict Banner */}
                <div className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-base uppercase tracking-wide border shadow-sm ${simResult.status === 'win' ? 'bg-green-50 text-green-700 border-green-200' :
                    simResult.status === 'loss' ? 'bg-red-50 text-red-700 border-red-200' :
                      'bg-yellow-50 text-yellow-700 border-yellow-200'
                  }`}>
                  {simResult.status === 'win' && <FaTrophy className="text-xl" />}
                  {simResult.status === 'loss' && <FaExclamationTriangle className="text-xl" />}
                  {simResult.status === 'tie' && <FaBalanceScale className="text-xl" />}
                  {simResult.verdict}
                </div>

                {/* ── 1. SCORE GAUGE + BREAKDOWN ── */}
                {simResult.total_score !== undefined && simResult.score_breakdown && (
                  <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                    <ScoreGauge score={simResult.total_score} />
                    <p className="text-center text-sm text-gray-500 mt-2 mb-5">Simulated Variant Score</p>

                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="text-xs text-gray-400 uppercase">
                          <th className="text-left py-1 font-semibold">Score Dimension</th>
                          <th className="text-center py-1 font-semibold">Your Score</th>
                          <th className="text-center py-1 font-semibold">Max</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { label: 'Feature Completeness', val: simResult.score_breakdown.featureScore, max: 40 },
                          { label: 'Price Competitiveness', val: simResult.score_breakdown.priceScore, max: 30 },
                          { label: 'Segment Fit', val: simResult.score_breakdown.segmentFitScore, max: 20 },
                          { label: 'Uniqueness Factor', val: simResult.score_breakdown.uniquenessScore, max: 10 },
                        ].map(row => (
                          <tr key={row.label} className="border-t border-gray-100">
                            <td className="py-1.5 text-gray-700 font-medium">{row.label}</td>
                            <td className={`py-1.5 text-center ${getScoreColor(row.val, row.max)}`}>{row.val}</td>
                            <td className="py-1.5 text-center text-gray-400">{row.max}</td>
                          </tr>
                        ))}
                        <tr className="border-t-2 border-gray-300 font-bold">
                          <td className="py-2 text-gray-800">Total</td>
                          <td className="py-2 text-center text-gray-800">{simResult.total_score}</td>
                          <td className="py-2 text-center text-gray-400">100</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* ── LEGACY SCORE CARDS (sim vs rival) ── */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl p-4 border-2 border-blue-100 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-blue-50 rounded-bl-full -z-10"></div>
                    <div className="text-xs text-blue-600 font-bold mb-1 uppercase tracking-wider">Your Prototype</div>
                    <div className="text-3xl font-black text-gray-800">{simResult.simulated_score}</div>
                    <div className="text-xs text-gray-500 mt-1 font-medium">{simResult.sim_feature_count} features</div>
                    {simResult.effective_price && <div className="text-sm font-bold text-gray-700 mt-1">Rs.{simResult.effective_price}L</div>}
                  </div>
                  <div className="bg-white rounded-xl p-4 border-2 border-red-100 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-red-50 rounded-bl-full -z-10"></div>
                    <div className="text-xs text-red-500 font-bold mb-1 uppercase tracking-wider">Rival ({selectedRival?.model})</div>
                    <div className="text-3xl font-black text-gray-800">{simResult.rival_score}</div>
                    <div className="text-xs text-gray-500 mt-1 font-medium">{simResult.rival_feature_count} features</div>
                    {simResult.rival_price && <div className="text-sm font-bold text-gray-700 mt-1">Rs.{simResult.rival_price}L</div>}
                  </div>
                </div>

                {/* ── 2. COMPETITOR COMPARISON TABLE + CHART ── */}
                {simResult.competitor_results && simResult.competitor_results.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <FaBalanceScale className="text-blue-600" />
                      <h3 className="font-semibold text-gray-700">Head-to-Head Comparison</h3>
                    </div>

                    <div className="overflow-auto max-h-[220px]">
                      <table className="w-full text-xs border-collapse relative">
                        <thead className="sticky top-0 bg-white z-10 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
                          <tr className="text-gray-400 uppercase border-b border-gray-200">
                            <th className="text-left py-2 font-semibold">Variant</th>
                            <th className="text-center py-2 font-semibold">Price</th>
                            <th className="text-center py-2 font-semibold">Score</th>
                            <th className="text-center py-2 font-semibold">vs. Yours</th>
                            <th className="text-center py-2 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {/* Your variant row */}
                          <tr className="bg-blue-50 border-b border-gray-100 font-semibold">
                            <td className="py-2 px-1 text-blue-800">{simResult.variant_name || variantName || 'Your Variant'}</td>
                            <td className="py-2 text-center text-blue-800">{simResult.effective_price ? `Rs.${simResult.effective_price}L` : 'N/A'}</td>
                            <td className="py-2 text-center text-blue-800">{simResult.total_score}</td>
                            <td className="py-2 text-center text-gray-400">—</td>
                            <td className="py-2 text-center text-gray-400">—</td>
                          </tr>
                          {simResult.competitor_results.map((c, i) => (
                            <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="py-2 px-1 text-gray-700 font-medium">{c.name}</td>
                              <td className="py-2 text-center text-gray-600">{c.price ? `Rs.${c.price}L` : 'N/A'}</td>
                              <td className="py-2 text-center text-gray-600">{c.score}</td>
                              <td className="py-2 text-center">
                                {c.delta > 0 ? (
                                  <span className="text-green-600 font-semibold flex items-center justify-center gap-1"><FaArrowUp className="text-[10px]" /> +{c.delta}</span>
                                ) : c.delta < 0 ? (
                                  <span className="text-red-500 font-semibold flex items-center justify-center gap-1"><FaArrowDown className="text-[10px]" /> {c.delta}</span>
                                ) : (
                                  <span className="text-gray-400 flex items-center justify-center gap-1"><FaMinus className="text-[10px]" /> Tied</span>
                                )}
                              </td>
                              <td className="py-2 text-center">
                                {c.youWin ? (
                                  <span className="text-green-600 flex items-center justify-center gap-1"><FaCheckCircle className="text-[10px]" /> You Win</span>
                                ) : (
                                  <span className="text-red-500 flex items-center justify-center gap-1"><FaTimesCircle className="text-[10px]" /> They Lead</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}



                {/* ── CATEGORY BREAKDOWN ── */}
                <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                  <h4 className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-3 border-b border-gray-100 pb-2">
                    Category Breakdown (vs. {selectedRival?.model})
                  </h4>
                  <div className="space-y-2">
                    {simResult.category_breakdown.map(cb => {
                      const total = Math.max(cb.sim_score + cb.rival_score, 1);
                      const simPct = (cb.sim_score / total) * 100;
                      return (
                        <div key={cb.category} className="bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-gray-700 font-bold uppercase">{cb.category}</span>
                            <span className={`font-bold ${cb.winner === 'prototype' ? 'text-green-600' : cb.winner === 'rival' ? 'text-red-600' : 'text-yellow-600'}`}>
                              {cb.sim_score} vs {cb.rival_score}
                            </span>
                          </div>
                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden flex">
                            <div className="bg-blue-500 h-full transition-all duration-500" style={{ width: `${simPct}%` }}></div>
                            <div className="bg-red-400 h-full transition-all duration-500" style={{ width: `${100 - simPct}%` }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── 4. PLANNER INSIGHTS ── */}
                {simResult.recommendations && simResult.recommendations.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <FaLightbulb className="text-yellow-500" />
                      <h3 className="font-semibold text-gray-700">Planner Insights</h3>
                    </div>
                    <div className="flex flex-col gap-3">
                      {simResult.recommendations.map((rec, i) => (
                        <div key={i} className={`flex items-start gap-3 p-3 rounded-r-lg border-l-4 ${rec.type === 'success' ? 'bg-green-50 border-green-500' :
                            rec.type === 'warning' ? 'bg-yellow-50 border-yellow-500' :
                              'bg-blue-50 border-blue-500'
                          }`}>
                          {rec.type === 'success' && <FaCheckCircle className="text-green-500 mt-0.5 flex-shrink-0" />}
                          {rec.type === 'warning' && <FaExclamationTriangle className="text-yellow-500 mt-0.5 flex-shrink-0" />}
                          {rec.type === 'info' && <FaInfoCircle className="text-blue-500 mt-0.5 flex-shrink-0" />}
                          <p className={`text-sm ${rec.type === 'success' ? 'text-green-800' :
                              rec.type === 'warning' ? 'text-yellow-800' :
                                'text-blue-800'
                            }`}>{rec.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty state when nothing is selected */}
      {!initData && !initLoading && (
        <div className="flex flex-col items-center justify-center py-20 opacity-50 bg-gray-50/50">
          <SiTata className="text-6xl text-blue-300 mb-4" />
          <p className="text-gray-500 font-medium text-lg">Select a TATA Model above to start building your prototype.</p>
        </div>
      )}
    </div>
  );
};

export default VariantSimulator;
