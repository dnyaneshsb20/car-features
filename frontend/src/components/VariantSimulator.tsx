import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../util';
import { SiTata, SiRenault, SiNissan, SiToyota, SiKia, SiMahindra, SiSkoda, SiVolkswagen, SiJeep, SiHonda, SiHyundai, SiMg, SiSuzuki, SiCitroen } from "react-icons/si";
import { FaFlask, FaCar, FaExclamationTriangle, FaChartLine, FaSave, FaCheckCircle } from 'react-icons/fa';
import { MdCompareArrows } from 'react-icons/md';

// ─────────────────────────────────────────────────────────────────────────────
// TypeScript Interfaces
// ─────────────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const OEM_ICONS: { [key: string]: any } = {
  tata: SiTata,
  renault: SiRenault,
  nissan: SiNissan,
  toyota: SiToyota,
  kia: SiKia,
  mahindra: SiMahindra,
  skoda: SiSkoda,
  volkswagen: SiVolkswagen,
  jeep: SiJeep,
  honda: SiHonda,
  hyundai: SiHyundai,
  mg: SiMg,
  marutisuzuki: SiSuzuki,
  maruti: SiSuzuki,
  citroen: SiCitroen,
};

const getOEMIcon = (brandName?: string) => {
  if (!brandName) return FaCar;
  const normalized = brandName.toLowerCase().replace(/\s+/g, '');
  return OEM_ICONS[normalized] || FaCar;
};


interface TataModel {
  id: number;
  name: string;
  min_price?: number;
  max_price?: number;
}

interface TataFeature {
  feature_name: string;
  category: string;
  feature_type: 'boolean' | 'value';
  feature_value: boolean | string;
  is_in_base: boolean;
  options?: string[];
}

interface CompetitorModel {
  id: number;
  name: string;
  brand: string;
}

interface CompetitorVariant {
  id: number;
  name: string;
  price_lakhs: number | null;
}

interface CompetitorFeature {
  feature_name: string;
  category: string;
  feature_type: 'boolean' | 'value';
  feature_value: boolean | string;
}

interface SimulatePayload {
  tata_model_id: number;
  competitor_variant_id: number;
  custom_features: Record<string, boolean | string>;
  variant_name: string;
  variant_price: number;
}

interface SimulateResult {
  tata_score: number;
  tata_category_scores: Record<string, number>;
  tata_feature_count: number;
  competitor_score: number;
  competitor_category_scores: Record<string, number>;
  competitor_feature_count: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Category ordering + badge colors (matching existing app style)
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_ORDER = [
  'safety', 'comfort & convenience', 'exterior', 'interior',
  'entertainment & communication', 'engine & transmission',
  'advance internet feature', 'adas feature',
  'fuel & performance', 'suspension, steering & brakes',
  'dimensions & capacity', 'charging',
];

const DIM_COLORS: Record<string, string> = {
  'safety': '#2171c7',
  'adas feature': '#e85d04',
  'comfort & convenience': '#1a8c5e',
  'advance internet feature': '#6e44d4',
  'entertainment & communication': '#c0700a',
  'exterior': '#2e7d6e',
  'interior': '#6b4a10',
  'charging': '#0891b2',
  'dimensions & capacity': '#5a67d8',
  'engine & transmission': '#9c4221',
  'fuel & performance': '#2b6cb0',
  'suspension, steering & brakes': '#702459',
};

function getCategoryStyle(cat: string): React.CSSProperties {
  const hex = DIM_COLORS[cat] || '#1f2937';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return {
    backgroundColor: `rgba(${r}, ${g}, ${b}, 0.12)`,
    color: hex,
  };
}

function getCategoryLabel(cat: string): string {
  return cat
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// ─────────────────────────────────────────────────────────────────────────────
// Format Feature Name
// ─────────────────────────────────────────────────────────────────────────────
function formatFeatureName(name: string): string {
  return name;
}

// ─────────────────────────────────────────────────────────────────────────────
// Group features by category respecting CATEGORY_ORDER
// ─────────────────────────────────────────────────────────────────────────────

function groupByCategory<T extends { category: string }>(
  features: T[]
): { category: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const f of features) {
    const existing = map.get(f.category) || [];
    existing.push(f);
    map.set(f.category, existing);
  }
  const ordered: { category: string; items: T[] }[] = [];
  for (const cat of CATEGORY_ORDER) {
    if (map.has(cat)) {
      ordered.push({ category: cat, items: map.get(cat)! });
      map.delete(cat);
    }
  }
  // Any remaining categories not in CATEGORY_ORDER
  for (const [cat, items] of map.entries()) {
    ordered.push({ category: cat, items });
  }
  return ordered;
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

const VariantSimulator = ({ vehicleType = 'ICE' }: { vehicleType?: string }) => {
  // ── Section 1 state: dropdowns ──
  const [tataModels, setTataModels] = useState<TataModel[]>([]);
  const [competitorModels, setCompetitorModels] = useState<CompetitorModel[]>([]);
  const [competitorVariants, setCompetitorVariants] = useState<CompetitorVariant[]>([]);

  const [selectedTataModelId, setSelectedTataModelId] = useState<number | null>(null);
  const [selectedCompModelId, setSelectedCompModelId] = useState<number | null>(null);
  const [selectedCompVariantId, setSelectedCompVariantId] = useState<number | null>(null);

  // ── Section 2 state: features ──
  const [tataFeatures, setTataFeatures] = useState<TataFeature[]>([]);
  const [compFeatures, setCompFeatures] = useState<CompetitorFeature[]>([]);
  const [customFeatures, setCustomFeatures] = useState<Record<string, boolean | string>>({});
  const [initialFeatures, setInitialFeatures] = useState<Record<string, boolean | string>>({});

  // ── Section 3 state: variant details ──
  const [variantName, setVariantName] = useState<string>('');
  const [variantPrice, setVariantPrice] = useState<string>('');

  // ── Section 4 state: results ──
  const [result, setResult] = useState<SimulateResult | null>(null);

  // ── Loading / error states ──
  const [loadingModels, setLoadingModels] = useState<boolean>(false);
  const [loadingCompModels, setLoadingCompModels] = useState<boolean>(false);
  const [loadingCompVariants, setLoadingCompVariants] = useState<boolean>(false);
  const [loadingFeatures, setLoadingFeatures] = useState<boolean>(false);
  const [loadingSimulate, setLoadingSimulate] = useState<boolean>(false);
  const [savingSimulate, setSavingSimulate] = useState<boolean>(false);
  const [savedSimulate, setSavedSimulate] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const fetchTataModels = async () => {
    setLoadingModels(true);
    setError('');
    resetFromTata();
    try {
      const res = await axios.post(`${BASE_URL}/first-dropdown`, { type: 'tata-models', vehicle_type: vehicleType });
      setTataModels(res.data);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load Tata models');
    } finally {
      setLoadingModels(false);
    }
  };

  // ── Fetch Tata models on mount ──
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTataModels();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleType]);

  const fetchCompetitorModels = async (tataModelName: string) => {
    setLoadingCompModels(true);
    setError('');
    resetFromComp();
    try {
      const res = await axios.post(`${BASE_URL}/second-dropdown`, { type: 'competitor-models', type_name: tataModelName, vehicle_type: vehicleType });
      setCompetitorModels(res.data);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load competitor models');
    } finally {
      setLoadingCompModels(false);
    }
  };

  const fetchCompetitorVariants = async (modelId: number) => {
    setLoadingCompVariants(true);
    setError('');
    resetFromVariant();
    try {
      const res = await axios.post(`${BASE_URL}/third-dropdown`, { module: 'digital_lab', action: 'competitor-variants', model_id: modelId, vehicle_type: vehicleType });
      setCompetitorVariants(res.data);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load competitor variants');
    } finally {
      setLoadingCompVariants(false);
    }
  };

  const fetchFeatures = async (tataModelId: number, compVariantId: number) => {
    setLoadingFeatures(true);
    setError('');
    setResult(null);
    try {
      const res = await axios.post(`${BASE_URL}/features`, { tata_model_id: tataModelId, comp_variant_id: compVariantId });
      const tFeats: TataFeature[] = res.data.tata_features;
      const cFeats: CompetitorFeature[] = res.data.comp_features;
      setTataFeatures(tFeats);
      setCompFeatures(cFeats);

      // Initialize custom features: pre-check base features
      const initial: Record<string, boolean | string> = {};
      for (const f of tFeats) {
        const key = `${f.category}|${f.feature_name}`;
        if (f.is_in_base) {
          initial[key] = f.feature_value;
        } else {
          initial[key] = f.feature_type === 'boolean' ? false : '';
        }
      }
      setCustomFeatures(initial);
      setInitialFeatures({ ...initial }); // snapshot for change-detection
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load features');
    } finally {
      setLoadingFeatures(false);
    }
  };

  // ── Reset helpers ──
  function resetFromTata() {
    setSelectedTataModelId(null);
    setCompetitorModels([]);
    setSelectedCompModelId(null);
    setCompetitorVariants([]);
    setSelectedCompVariantId(null);
    setTataFeatures([]);
    setCompFeatures([]);
    setCustomFeatures({});
    setInitialFeatures({});
    setVariantName('');
    setVariantPrice('');
    setResult(null);
  };

  function resetFromComp() {
    setSelectedCompModelId(null);
    setCompetitorVariants([]);
    setSelectedCompVariantId(null);
    setTataFeatures([]);
    setCompFeatures([]);
    setCustomFeatures({});
    setInitialFeatures({});
    setVariantName('');
    setVariantPrice('');
    setResult(null);
  };

  function resetFromVariant() {
    setSelectedCompVariantId(null);
    setTataFeatures([]);
    setCompFeatures([]);
    setCustomFeatures({});
    setInitialFeatures({});
    setVariantName('');
    setVariantPrice('');
    setResult(null);
  };

  // ── Handlers ──
  const handleTataModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) {
      resetFromTata();
      return;
    }
    const id = parseInt(val);
    setSelectedTataModelId(id);
    resetFromComp();
    const selectedModel = tataModels.find(m => m.id === id);
    if (selectedModel) {
      fetchCompetitorModels(selectedModel.name);
    }
  };

  const handleCompModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) {
      resetFromComp();
      return;
    }
    const id = parseInt(val);
    setSelectedCompModelId(id);
    resetFromVariant();
    fetchCompetitorVariants(id);
  };

  const handleCompVariantChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) {
      resetFromVariant();
      return;
    }
    const id = parseInt(val);
    setSelectedCompVariantId(id);
    if (selectedTataModelId) {
      fetchFeatures(selectedTataModelId, id);
    }
  };

  const handleFeatureToggle = (featCategory: string, featureName: string, checked: boolean) => {
    const key = `${featCategory}|${featureName}`;
    setCustomFeatures((prev) => {
      const feat = tataFeatures.find((f) => f.feature_name === featureName && f.category === featCategory);
      if (feat && feat.feature_type === 'value') {
        return { ...prev, [key]: checked ? (feat.feature_value || (feat.options?.[0] || '')) : '' };
      }
      return { ...prev, [key]: checked };
    });
  };

  const handleFeatureValueChange = (featCategory: string, featureName: string, value: string) => {
    const key = `${featCategory}|${featureName}`;
    setCustomFeatures((prev) => ({ ...prev, [key]: value }));
  };

  const handleSimulate = async () => {
    if (!variantName.trim()) {
      setError('Please enter a variant name');
      return;
    }
    if (!variantPrice || parseFloat(variantPrice) <= 0) {
      setError('Please enter a valid price');
      return;
    }
    if (!selectedTataModelId || !selectedCompVariantId) return;

    setLoadingSimulate(true);
    setError('');
    setResult(null);

    // Reset saved state
    setSavedSimulate(false);

    const payload: SimulatePayload = {
      tata_model_id: selectedTataModelId,
      competitor_variant_id: selectedCompVariantId,
      custom_features: customFeatures,
      variant_name: variantName.trim(),
      variant_price: parseFloat(variantPrice),
    };

    try {
      const res = await axios.post(`${BASE_URL}/simulate`, payload);
      setResult(res.data);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Simulation failed');
    } finally {
      setLoadingSimulate(false);
    }
  };

  // ── Derived data ──
  const selectedTataModel = tataModels.find((m) => m.id === selectedTataModelId);
  const selectedCompVariant = competitorVariants.find((v) => v.id === selectedCompVariantId);
  const selectedCompModel = competitorModels.find((m) => m.id === selectedCompModelId);
  const allSelected = selectedTataModelId && selectedCompModelId && selectedCompVariantId;
  const tataGrouped = groupByCategory(tataFeatures);
  const compGrouped = groupByCategory(compFeatures);

  const handleSaveVariant = async () => {
    if (!result || !selectedTataModelId || !selectedCompVariantId) return;

    try {
      setSavingSimulate(true);
      setError('');

      const savePayload = {
        tata_model_id: selectedTataModelId,
        competitor_variant_id: selectedCompVariantId,
        variant_name: variantName || 'Custom Variant',
        variant_price: Number(variantPrice),
        tata_score: result.tata_score,
        competitor_score: result.competitor_score,
      };

      const res = await axios.post(`${BASE_URL}/save`, savePayload);
      if (res.data.success) {
        setSavedSimulate(true);
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      console.error('Error saving variant:', err);
      setError('Failed to save variant.');
    } finally {
      setSavingSimulate(false);
    }
  };

  return (
    <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 animate-fadeInUp h-fit p-6 relative">
      {/* HEADER */}
      <div className="flex flex-col mb-4 gap-2 border-b border-gray-100 pb-3 relative">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-3">
          <FaFlask className="text-blue-500" />
          Digital Laboratory
        </h2>
        <p className="text-gray-500 text-[15px]">
          Design a custom Tata variant by toggling features, then simulate its competitive score against any rival.
        </p>
      </div>

      {/* ERROR */}
      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200 flex items-center gap-3 mb-6">
          <FaExclamationTriangle className="text-xl shrink-0" />
          {error}
          <button
            onClick={() => setError('')}
            className="ml-auto text-red-400 hover:text-red-600 font-bold text-lg"
          >
            ×
          </button>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 1 — Progressive Dropdowns
          ═══════════════════════════════════════════════════════════════════ */}
      <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[20px] p-[25px] flex gap-5 flex-wrap items-end shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)]">
        {/* Tata Model */}
        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <SiTata className="text-[18px] text-blue-600" />
            Select Tata Model
          </label>
          <select
            value={selectedTataModelId ?? ''}
            onChange={handleTataModelChange}
            disabled={loadingModels}
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">
              {loadingModels ? 'Loading...' : '— Select Tata Model —'}
            </option>
            {tataModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* Competitor Model */}
        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <FaCar className="text-[18px] text-blue-600" />
            Select Competitor Model
          </label>
          <select
            value={selectedCompModelId ?? ''}
            onChange={handleCompModelChange}
            disabled={!selectedTataModelId || loadingCompModels}
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">
              {loadingCompModels ? 'Loading...' : '— Select Competitor Model —'}
            </option>
            {competitorModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.brand} — {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* Competitor Variant */}
        <div className="flex-1 min-w-[200px]">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
            <MdCompareArrows className="text-[18px] text-blue-600" />
            Select Competitor Variant
          </label>
          <select
            value={selectedCompVariantId ?? ''}
            onChange={handleCompVariantChange}
            disabled={!selectedCompModelId || loadingCompVariants}
            className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">
              {loadingCompVariants ? 'Loading...' : '— Select Competitor Variant —'}
            </option>
            {competitorVariants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} {v.price_lakhs != null ? `(₹${v.price_lakhs} L)` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Loading features */}
      {loadingFeatures && (
        <div className="flex justify-center items-center h-64 flex-col mt-8">
          <SiTata className="text-6xl text-blue-600 animate-[spin_2s_linear_infinite] mb-4" />
          <p className="text-gray-500 font-semibold animate-pulse">Loading features...</p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 2 — Feature Comparison Cards
          ═══════════════════════════════════════════════════════════════════ */}
      {allSelected && !loadingFeatures && tataFeatures.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 mt-8">
            {/* LEFT CARD — Tata (editable) */}
            <div className="bg-white border-2 border-blue-200 rounded-2xl shadow-sm flex flex-col">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-t-2xl flex items-center gap-3">
                <SiTata className="text-2xl" />
                <div>
                  <h3 className="font-bold text-lg">
                    TATA {selectedTataModel?.name || ''} {selectedTataModel?.min_price && selectedTataModel?.max_price ? `[₹${Number(selectedTataModel.min_price).toFixed(2)}L - ${Number(selectedTataModel.max_price).toFixed(2)}L]` : ''} — Custom Variant
                  </h3>
                  <p className="text-blue-100 text-xs">Toggle features to design your variant</p>
                </div>
              </div>
              <div className="h-[500px] overflow-y-auto p-5">
                {tataGrouped.map((group) => (
                  <div key={group.category} className="mb-5">
                    <span
                      className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-3"
                      style={getCategoryStyle(group.category)}
                    >
                      {getCategoryLabel(group.category)}
                    </span>
                    <div className="space-y-2">
                      {group.items.map((feat) => {
                        const key = `${feat.category}|${feat.feature_name}`;
                        const isChecked = !!customFeatures[key];
                        return (
                          <div
                            key={key}
                            className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-blue-50 transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) =>
                                handleFeatureToggle(feat.category, feat.feature_name, e.target.checked)
                              }
                              className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer shrink-0"
                            />
                            <span className="text-sm text-gray-800 flex-1">
                              {formatFeatureName(feat.feature_name)}
                            </span>
                            {/* Single-option value features: always-visible static badge */}
                            {feat.feature_type === 'value' &&
                              feat.options &&
                              feat.options.length === 1 && (
                                <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full whitespace-nowrap border border-gray-200">
                                  {isChecked
                                    ? (typeof customFeatures[key] === 'string' && customFeatures[key] ? customFeatures[key] : feat.options[0])
                                    : (typeof feat.feature_value === 'string' && feat.feature_value ? feat.feature_value : feat.options[0])}
                                </span>
                              )}
                            {/* Multi-option value features: dropdown only when checked */}
                            {feat.feature_type === 'value' &&
                              isChecked &&
                              feat.options &&
                              feat.options.length > 1 && (
                                <select
                                  value={
                                    typeof customFeatures[key] === 'string'
                                      ? (customFeatures[key] as string)
                                      : ''
                                  }
                                  onChange={(e) =>
                                    handleFeatureValueChange(feat.category, feat.feature_name, e.target.value)
                                  }
                                  className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:border-blue-500 max-w-[180px]"
                                >
                                  {feat.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              )}

                            {feat.is_in_base && (
                              <span className="text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full shrink-0">
                                BASE
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT CARD — Competitor (read-only) */}
            <div className="bg-white border-2 border-gray-200 rounded-2xl shadow-sm flex flex-col">
              <div className="bg-gradient-to-r from-gray-700 to-gray-800 text-white px-6 py-4 rounded-t-2xl flex items-center gap-3">
                {React.createElement(getOEMIcon(selectedCompModel?.brand), { className: "text-2xl" })}
                <div>
                  <h3 className="font-bold text-lg">
                    {selectedCompVariant?.name || 'Competitor'} {selectedCompVariant?.price_lakhs ? `[₹${Number(selectedCompVariant.price_lakhs).toFixed(2)}L]` : ''}
                  </h3>
                  <p className="text-gray-300 text-xs">Read-only — features as stored in database</p>
                </div>
              </div>
              <div className="h-[500px] overflow-y-auto p-5">
                {compGrouped.map((group) => (
                  <div key={group.category} className="mb-5">
                    <span
                      className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-3"
                      style={getCategoryStyle(group.category)}
                    >
                      {getCategoryLabel(group.category)}
                    </span>
                    <div className="space-y-2">
                      {group.items.map((feat) => {
                        const val = feat.feature_value;
                        const present = typeof val === 'string' ? !!val : val;
                        return (
                          <div
                            key={feat.feature_name}
                            className="flex items-center gap-3 py-2 px-3 rounded-lg"
                          >
                            <span
                              className={`text-lg shrink-0 ${
                                present ? 'text-green-500' : 'text-red-400'
                              }`}
                            >
                              {present ? '✓' : '✗'}
                            </span>
                            <span className="text-sm text-gray-800 flex-1">
                              {formatFeatureName(feat.feature_name)}
                            </span>
                            {feat.feature_type === 'value' && typeof val === 'string' && val && (
                              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-lg">
                                {val}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════════
              SECTION 3 — New Variant Details
              ═══════════════════════════════════════════════════════════════════ */}
          <div className="bg-gradient-to-br from-white to-[#f8f9fa] rounded-[20px] p-[25px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] mb-8">
            <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <FaFlask className="text-blue-500" />
              New Variant Details
            </h3>
            <div className="flex gap-5 flex-wrap items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
                  Variant Name
                </label>
                <input
                  type="text"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  placeholder={selectedTataModel ? `e.g. ${selectedTataModel.name} Smart` : 'e.g. Model Smart Plus'}
                  className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="flex items-center gap-2 text-[14px] font-semibold text-[#555] mb-2 uppercase tracking-[0.5px]">
                  Price (₹ Lakhs)
                </label>
                <input
                  type="number"
                  value={variantPrice}
                  onChange={(e) => setVariantPrice(e.target.value)}
                  placeholder="e.g. 9.8"
                  min="0"
                  step="0.01"
                  className="w-full p-[12px_16px] text-[15px] border-2 border-[#e0e0e0] rounded-[12px] bg-white transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]"
                />
              </div>
              <button
                onClick={handleSimulate}
                disabled={(() => {
                  if (loadingSimulate) return true;
                  if (!variantName.trim() || !variantPrice || parseFloat(variantPrice) <= 0) return true;
                  // Block if no feature was changed from the base snapshot
                  const hasChanged = Object.keys(customFeatures).some(
                    (k) => customFeatures[k] !== initialFeatures[k]
                  );
                  return !hasChanged;
                })()}
                title={(() => {
                  if (!variantName.trim()) return 'Enter a variant name first';
                  if (!variantPrice || parseFloat(variantPrice) <= 0) return 'Enter a valid price first';
                  const hasChanged = Object.keys(customFeatures).some(
                    (k) => customFeatures[k] !== initialFeatures[k]
                  );
                  if (!hasChanged) return 'Toggle at least one feature to create a custom variant';
                  return '';
                })()}
                className="px-8 py-3 rounded-xl font-bold text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:hover:scale-100 disabled:hover:shadow-md"
              >
                {loadingSimulate ? (
                  <span className="flex items-center gap-2">
                    <SiTata className="animate-spin" /> Simulating...
                  </span>
                ) : (
                  'Simulate'
                )}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 4 — Result Cards
          ═══════════════════════════════════════════════════════════════════ */}
      {result && (
        <>
          <div className="bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-l-4 border-blue-600 p-[15px_20px] rounded-[12px] mb-[30px] flex items-center justify-between animate-slideDown shadow-sm">
            {/* Left Side */}
            <div className="flex items-center gap-[15px]">
              <FaChartLine className="text-[28px] text-blue-600" />
              <h3 className="m-0 text-[18px] text-[#333] font-medium">
                Currently comparing{" "}
                <span className="text-blue-600 font-bold">
                  {variantName || 'Custom Variant'}
                </span>{" "}
                vs{" "}
                <span className="text-blue-600 font-bold">
                  {selectedCompVariant?.name || 'Competitor Variant'}
                </span>
              </h3>
            </div>

            {/* Right Side */}
            <button
              className={`border-none p-[8px_18px] rounded-[8px] text-[14px] font-semibold cursor-pointer flex items-center gap-[8px] transition-all duration-300 min-w-[120px] justify-center group ${
                savedSimulate
                  ? 'bg-gradient-to-br from-gray-500 to-gray-600 text-white cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-br from-blue-600 to-blue-700 text-white hover:-translate-y-[2px] hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)]'
              }`}
              onClick={handleSaveVariant}
              disabled={savingSimulate || savedSimulate}
            >
              {savingSimulate ? (
                <span className="flex items-center gap-2">
                  <FaSave className="animate-spin text-[18px]" /> Saving...
                </span>
              ) : savedSimulate ? (
                <>
                  <FaCheckCircle className="text-[18px]" /> Saved to DB
                </>
              ) : (
                <>
                  <FaSave className="text-[18px] transition-transform duration-300 group-hover:scale-110" /> Save Variant
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tata Score */}
          <div
            className={`bg-[#f8fafc] rounded-[16px] p-[18px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${
              result.tata_score >= result.competitor_score
                ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white'
                : 'border-[#e2e8f0]'
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1 min-w-0">
                <div className="h-7 mb-2">
                  {result.tata_score >= result.competitor_score && (
                    <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px] shadow-sm">
                      ★ Advantage
                    </div>
                  )}
                </div>
                <div className="text-[12px] text-[#6b7280] mb-1 truncate">
                  Tata {selectedTataModel?.name || 'Custom'}
                </div>
                <div className="text-[16px] font-bold text-[#1f2937] mb-1 leading-tight truncate">
                  {variantName || 'Custom Variant'}
                </div>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="text-[32px] font-extrabold text-[#1f2937]">{result.tata_score}</span>
                  <span className="text-[12px] text-[#94a3b8] font-bold">/100</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[18px] font-extrabold text-[#1f2937] mb-1">
                  {variantPrice ? `₹ ${variantPrice} Lakhs` : 'N/A'}
                </div>
                <div className="text-[10px] text-[#6b7280] leading-tight font-medium">
                  {result.tata_feature_count} features
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 mb-4">
              {Object.keys(result.tata_category_scores || {})
                .filter(dim => dim !== 'Charging' || vehicleType === 'EV')
                .sort((a, b) => {
                  const aInDim = a.toLowerCase() in DIM_COLORS;
                  const bInDim = b.toLowerCase() in DIM_COLORS;
                  if (aInDim && !bInDim) return -1;
                  if (!aInDim && bInDim) return 1;
                  return a.localeCompare(b);
                })
                .map((dim) => {
                  const dimLower = dim.toLowerCase();
                  const clr = DIM_COLORS[dimLower] || '#64748b';
                  const val = result.tata_category_scores[dim] ?? 0;
                  return (
                    <div key={dim} className="flex items-center gap-3">
                      <span className="text-[10px] font-bold text-[#6b7280] w-[130px] whitespace-nowrap truncate" title={dim}>{dim}</span>
                      <div className="flex-1 h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                        <div
                          className="h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]"
                          style={{ width: `${val}%`, backgroundColor: clr }}
                        ></div>
                      </div>
                      <span className="text-[10px] font-semibold text-[#94a3b8] w-[30px] text-right">{val}</span>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Competitor Score */}
          <div
            className={`bg-[#f8fafc] rounded-[16px] p-[18px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${
              result.competitor_score > result.tata_score
                ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white'
                : 'border-[#e2e8f0]'
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1 min-w-0">
                <div className="h-7 mb-2">
                  {result.competitor_score > result.tata_score && (
                    <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px] shadow-sm">
                      ★ Advantage
                    </div>
                  )}
                </div>
                <div className="text-[12px] text-[#6b7280] mb-1 truncate">
                  {selectedCompModel?.brand} {selectedCompModel?.name}
                </div>
                <div className="text-[16px] font-bold text-[#1f2937] mb-1 leading-tight truncate">
                  {selectedCompVariant?.name || 'Competitor Variant'}
                </div>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="text-[32px] font-extrabold text-[#1f2937]">{result.competitor_score}</span>
                  <span className="text-[12px] text-[#94a3b8] font-bold">/100</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[18px] font-extrabold text-[#1f2937] mb-1">
                  {selectedCompVariant?.price_lakhs ? `₹ ${selectedCompVariant.price_lakhs} Lakhs` : 'N/A'}
                </div>
                <div className="text-[10px] text-[#6b7280] leading-tight font-medium">
                  {result.competitor_feature_count} features
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 mb-4">
              {Object.keys(result.competitor_category_scores || {})
                .filter(dim => dim !== 'Charging' || vehicleType === 'EV')
                .sort((a, b) => {
                  const aInDim = a.toLowerCase() in DIM_COLORS;
                  const bInDim = b.toLowerCase() in DIM_COLORS;
                  if (aInDim && !bInDim) return -1;
                  if (!aInDim && bInDim) return 1;
                  return a.localeCompare(b);
                })
                .map((dim) => {
                  const dimLower = dim.toLowerCase();
                  const clr = DIM_COLORS[dimLower] || '#64748b';
                  const val = result.competitor_category_scores[dim] ?? 0;
                  return (
                    <div key={dim} className="flex items-center gap-3">
                      <span className="text-[10px] font-bold text-[#6b7280] w-[130px] whitespace-nowrap truncate" title={dim}>{dim}</span>
                      <div className="flex-1 h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                        <div
                          className="h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]"
                          style={{ width: `${val}%`, backgroundColor: clr }}
                        ></div>
                      </div>
                      <span className="text-[10px] font-semibold text-[#94a3b8] w-[30px] text-right">{val}</span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
};

export default VariantSimulator;
