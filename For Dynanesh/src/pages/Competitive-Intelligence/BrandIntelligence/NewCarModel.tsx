import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { BASE_URL, cachedPost } from './BrandIntelligence';

import {
  Car,
  CarFront,
  FlaskConical,
  Gauge,
  Layers,
  TrendingUp,
  Save,
  CheckCircle,
  Copy,
  RotateCcw,
  Search,
  Check,
  X,
  ShieldAlert,
  Award
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// TypeScript Interfaces
// ─────────────────────────────────────────────────────────────────────────────

interface CompetitorModel {
  id: number;
  name: string;
  brand: string;
  segment?: string;
  min_price?: number;
  max_price?: number;
}

interface CompetitorVariant {
  id: number;
  name: string;
  price_lakhs: number | null;
}

interface FeatureItem {
  feature_name: string;
  category: string;
  feature_type: 'boolean' | 'value';
  feature_value: boolean | string;
  is_in_base?: boolean;
  options?: string[];
}

interface AdvantageItem {
  feature_name: string;
  category: string;
  tata_value: string;
  competitor_value: string;
}

interface CategoryVerdict {
  tata_score: number;
  competitor_score: number;
  verdict: 'TATA_WINS' | 'COMPETITOR_WINS' | 'PARITY';
  delta: number;
}

interface SimulateResult {
  tata_score: number;
  tata_feature_score?: number;
  tata_price_score?: number;
  tata_category_scores: Record<string, number>;
  tata_feature_count: number;
  competitor_score: number;
  competitor_feature_score?: number;
  competitor_price_score?: number;
  competitor_category_scores: Record<string, number>;
  competitor_feature_count: number;
  competitor_variant_price?: number;
  price_diff?: number;
  price_diff_pct?: number;
  price_verdict?: string;
  overall_verdict?: string;
  tata_advantages?: AdvantageItem[];
  competitor_advantages?: AdvantageItem[];
  shared_features_count?: number;
  category_verdicts?: Record<string, CategoryVerdict>;
}

interface TemplateOption {
  id: number;
  name: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Category ordering + badge colors (matching application standard)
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
  const hex = DIM_COLORS[cat.toLowerCase()] || '#1f2937';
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

function groupByCategory<T extends { category: string }>(
  features: T[]
): { category: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const f of features) {
    const norm = f.category.toLowerCase().trim();
    const existing = map.get(norm) || [];
    existing.push(f);
    map.set(norm, existing);
  }
  const ordered: { category: string; items: T[] }[] = [];
  for (const cat of CATEGORY_ORDER) {
    if (map.has(cat)) {
      ordered.push({ category: cat, items: map.get(cat)! });
      map.delete(cat);
    }
  }
  for (const [cat, items] of map.entries()) {
    ordered.push({ category: cat, items });
  }
  return ordered;
}

// Helper to determine feature equipped status
const isFeatureEquipped = (val: any): boolean => {
  if (val === null || val === undefined) return false;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s !== '' && s !== '0' && s !== 'no' && s !== 'not available' && s !== 'n';
  }
  return Boolean(val);
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  vehicleType?: string;
}

export const NewCarModel: React.FC<Props> = ({ vehicleType = "ICE" }) => {
  // Concept Details (starts blank, user enters values)
  const [conceptName, setConceptName] = useState<string>('');
  const [targetPrice, setTargetPrice] = useState<string>('');

  // Benchmark Competitor Selection State
  const [segments, setSegments] = useState<string[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<string>('');
  const [competitorModels, setCompetitorModels] = useState<CompetitorModel[]>([]);
  const [selectedCompModelId, setSelectedCompModelId] = useState<number | null>(null);
  const [competitorVariants, setCompetitorVariants] = useState<CompetitorVariant[]>([]);
  const [selectedCompVariantId, setSelectedCompVariantId] = useState<number | null>(null);

  // Template Baseline State
  const [templateModels, setTemplateModels] = useState<TemplateOption[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);

  // Features State
  const [tataMasterFeatures, setTataMasterFeatures] = useState<FeatureItem[]>([]);
  const [compFeatures, setCompFeatures] = useState<FeatureItem[]>([]);
  const [customFeatures, setCustomFeatures] = useState<Record<string, boolean | string>>({});
  const [searchFeature, setSearchFeature] = useState<string>('');

  // Live Advantages & Disadvantages Filters
  const [filterDisadvantagesOnly, setFilterDisadvantagesOnly] = useState<boolean>(false);
  const [filterAdvantagesOnly, setFilterAdvantagesOnly] = useState<boolean>(false);

  // Loading & Execution States
  const [loadingSegments, setLoadingSegments] = useState<boolean>(false);
  const [loadingModels, setLoadingModels] = useState<boolean>(false);
  const [loadingVariants, setLoadingVariants] = useState<boolean>(false);
  const [loadingFeatures, setLoadingFeatures] = useState<boolean>(false);
  const [loadingSimulate, setLoadingSimulate] = useState<boolean>(false);
  const [savingSimulate, setSavingSimulate] = useState<boolean>(false);
  const [savedSimulate, setSavedSimulate] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  // Simulation Results State
  const [result, setResult] = useState<SimulateResult | null>(null);

  // 1. Load Segments and Tata Template Models on Mount
  useEffect(() => {
    const initData = async () => {
      setLoadingSegments(true);
      setError('');
      try {
        const [segRes, tataRes] = await Promise.all([
          cachedPost(`${BASE_URL}/digital-lab/segments`, { vehicle_type: vehicleType }),
          cachedPost(`${BASE_URL}/first-dropdown`, { type: 'tata-models', vehicle_type: vehicleType })
        ]);
        if (segRes.data?.status === "success") {
          setSegments(segRes.data.segments || []);
        }
        if (Array.isArray(tataRes.data)) {
          setTemplateModels(tataRes.data.map((m: any) => ({ id: m.id, name: m.name })));
        }
      } catch (err: any) {
        setError(err.response?.data?.message || err.message || 'Failed to initialize metadata');
      } finally {
        setLoadingSegments(false);
      }
    };
    initData();
  }, [vehicleType]);

  // 2. Load Competitor Models when Segment or VehicleType changes
  useEffect(() => {
    const fetchModels = async () => {
      setLoadingModels(true);
      setError('');
      setSelectedCompModelId(null);
      setSelectedCompVariantId(null);
      setCompetitorVariants([]);
      setCompFeatures([]);
      setResult(null);
      try {
        const res = await cachedPost(`${BASE_URL}/digital-lab/competitor-models`, {
          vehicle_type: vehicleType,
          segment: selectedSegment || null
        });
        if (res.data?.status === "success") {
          setCompetitorModels(res.data.models || []);
        }
      } catch (err: any) {
        setError(err.response?.data?.message || err.message || 'Failed to load competitor models');
      } finally {
        setLoadingModels(false);
      }
    };
    fetchModels();
  }, [selectedSegment, vehicleType]);

  // 3. Load Competitor Variants when Competitor Model is chosen
  useEffect(() => {
    if (!selectedCompModelId) {
      setCompetitorVariants([]);
      setSelectedCompVariantId(null);
      return;
    }
    const fetchVariants = async () => {
      setLoadingVariants(true);
      setError('');
      setSelectedCompVariantId(null);
      setCompFeatures([]);
      setResult(null);
      try {
        const res = await cachedPost(`${BASE_URL}/third-dropdown`, {
          module: 'digital_lab',
          action: 'competitor-variants',
          model_id: selectedCompModelId,
          vehicle_type: vehicleType
        });
        setCompetitorVariants(res.data || []);
      } catch (err: any) {
        setError(err.response?.data?.message || err.message || 'Failed to load variants');
      } finally {
        setLoadingVariants(false);
      }
    };
    fetchVariants();
  }, [selectedCompModelId, vehicleType]);

  // 4. Load Features when Competitor Variant or Template changes
  useEffect(() => {
    if (!selectedCompVariantId) {
      setCompFeatures([]);
      return;
    }
    const fetchComparisonFeatures = async () => {
      setLoadingFeatures(true);
      setError('');
      setResult(null);
      try {
        const res = await cachedPost(`${BASE_URL}/digital-lab/new-model-features`, {
          competitor_variant_id: selectedCompVariantId,
          vehicle_type: vehicleType,
          template_model_id: selectedTemplateId || null
        });
        const tFeats: FeatureItem[] = res.data.tata_features || [];
        const cFeats: FeatureItem[] = res.data.comp_features || [];
        setTataMasterFeatures(tFeats);
        setCompFeatures(cFeats);

        // Pre-fill customFeatures based on template base features
        const initial: Record<string, boolean | string> = {};
        for (const f of tFeats) {
          const key = `${f.category.toLowerCase().trim()}|${f.feature_name}`;
          if (f.is_in_base) {
            initial[key] = f.feature_value;
          } else {
            initial[key] = f.feature_type === 'boolean' ? false : '';
          }
        }
        setCustomFeatures(initial);
      } catch (err: any) {
        setError(err.response?.data?.message || err.message || 'Failed to load features');
      } finally {
        setLoadingFeatures(false);
      }
    };
    fetchComparisonFeatures();
  }, [selectedCompVariantId, selectedTemplateId, vehicleType]);

  // Toggle Tata custom feature
  const handleFeatureToggle = (category: string, featureName: string, checked: boolean) => {
    const key = `${category.toLowerCase().trim()}|${featureName}`;
    setCustomFeatures((prev) => {
      const feat = tataMasterFeatures.find((f) => f.feature_name === featureName && f.category.toLowerCase().trim() === category.toLowerCase().trim());
      if (feat && feat.feature_type === 'value') {
        return { ...prev, [key]: checked ? (feat.feature_value || (feat.options?.[0] || '')) : '' };
      }
      return { ...prev, [key]: checked };
    });
  };

  // Change Value-based custom feature
  const handleFeatureValueChange = (category: string, featureName: string, value: string) => {
    const key = `${category.toLowerCase().trim()}|${featureName}`;
    setCustomFeatures((prev) => ({ ...prev, [key]: value }));
  };

  // Quick Action: Match Competitor Features (Clone)
  const handleMatchCompetitor = () => {
    if (!compFeatures || compFeatures.length === 0) return;
    const cloned: Record<string, boolean | string> = { ...customFeatures };
    for (const cf of compFeatures) {
      const val = cf.feature_value;
      const isEquipped = typeof val === 'string' ? (val.trim() !== '' && val !== '0' && val.toLowerCase() !== 'no') : Boolean(val);
      if (isEquipped) {
        const key = `${cf.category.toLowerCase().trim()}|${cf.feature_name}`;
        cloned[key] = val;
      }
    }
    setCustomFeatures(cloned);
  };

  // Quick Action: Clear all optional features
  const handleClearFeatures = () => {
    const cleared: Record<string, boolean | string> = {};
    for (const f of tataMasterFeatures) {
      const key = `${f.category.toLowerCase().trim()}|${f.feature_name}`;
      cleared[key] = f.is_in_base ? f.feature_value : (f.feature_type === 'boolean' ? false : '');
    }
    setCustomFeatures(cleared);
  };

  // Run Simulation
  const handleSimulate = async () => {
    if (!conceptName.trim()) {
      setError('Please enter a concept vehicle name');
      return;
    }
    if (!targetPrice || parseFloat(targetPrice) <= 0 || isNaN(parseFloat(targetPrice))) {
      setError('Please enter a valid target price');
      return;
    }
    if (!selectedCompVariantId) {
      setError('Please select a competitor variant to benchmark against');
      return;
    }
    if (selectedTemplateId) {
      const newCount = tataMasterFeatures.filter(
        (f) => !f.is_in_base && isFeatureEquipped(customFeatures[`${f.category.toLowerCase().trim()}|${f.feature_name}`])
      ).length;
      if (newCount === 0) {
        setError('Please configure and equip at least 1 new feature beyond the template base to create a new concept model');
        return;
      }
    } else {
      const equippedCount = Object.values(customFeatures).filter(isFeatureEquipped).length;
      if (equippedCount === 0) {
        setError('Please configure and equip at least 1 feature for the concept car before simulating');
        return;
      }
    }

    setLoadingSimulate(true);
    setError('');
    setResult(null);
    setSavedSimulate(false);

    try {
      const res = await axios.post(`${BASE_URL}/simulate`, {
        tata_model_id: 0,
        is_new_model: true,
        template_model_id: selectedTemplateId || null,
        competitor_variant_id: selectedCompVariantId,
        custom_features: customFeatures,
        variant_name: conceptName.trim(),
        variant_price: parseFloat(targetPrice)
      });
      setResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.response?.data?.message || err.message || 'Simulation benchmark failed');
    } finally {
      setLoadingSimulate(false);
    }
  };

  // Save Simulation
  const handleSaveSimulation = async () => {
    if (!result || !selectedCompVariantId) return;
    setSavingSimulate(true);
    try {
      const res = await axios.post(`${BASE_URL}/save`, {
        tata_model_id: 0,
        is_new_model: true,
        competitor_variant_id: selectedCompVariantId,
        variant_name: conceptName || 'Tata New Concept',
        variant_price: parseFloat(targetPrice),
        tata_score: result.tata_score,
        competitor_score: result.competitor_score
      });
      if (res.data?.success) {
        setSavedSimulate(true);
      }
    } catch (err: any) {
      setError('Failed to save simulation concept to database');
    } finally {
      setSavingSimulate(false);
    }
  };

  // Count of features currently equipped on Tata concept
  const equippedTataFeatureCount = useMemo(() => {
    return Object.values(customFeatures).filter(isFeatureEquipped).length;
  }, [customFeatures]);

  // Count of new / additional features equipped beyond the template baseline
  const newFeaturesBeyondBaseCount = useMemo(() => {
    let count = 0;
    for (const f of tataMasterFeatures) {
      if (!f.is_in_base) {
        const key = `${f.category.toLowerCase().trim()}|${f.feature_name}`;
        const val = customFeatures[key];
        if (isFeatureEquipped(val)) {
          count++;
        }
      }
    }
    return count;
  }, [tataMasterFeatures, customFeatures]);

  // Mandatory requirements validation for simulation
  const missingSimulateRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!conceptName || !conceptName.trim()) missing.push("Concept Car Name");
    if (!targetPrice || parseFloat(targetPrice) <= 0 || isNaN(parseFloat(targetPrice))) missing.push("Target Price");
    if (!selectedCompVariantId) missing.push("Competitor Variant");

    if (selectedTemplateId) {
      if (newFeaturesBeyondBaseCount === 0) {
        missing.push("At least 1 New Feature beyond template");
      }
    } else {
      if (equippedTataFeatureCount === 0) {
        missing.push("At least 1 Tata Feature");
      }
    }

    return missing;
  }, [conceptName, targetPrice, selectedCompVariantId, selectedTemplateId, newFeaturesBeyondBaseCount, equippedTataFeatureCount]);

  const isSimulateDisabled = missingSimulateRequirements.length > 0 || loadingSimulate;

  // Live counts for Tata Disadvantages and Advantages
  const { disadvantageCount, advantageCount } = useMemo(() => {
    let dis = 0;
    let adv = 0;
    if (!compFeatures || compFeatures.length === 0) return { disadvantageCount: 0, advantageCount: 0 };

    const compMap = new Map<string, any>();
    for (const cf of compFeatures) {
      const k = `${cf.category.toLowerCase().trim()}|${cf.feature_name.toLowerCase().trim()}`;
      compMap.set(k, cf.feature_value);
    }

    const tataEquippedSet = new Set<string>();
    for (const [k, val] of Object.entries(customFeatures)) {
      if (isFeatureEquipped(val)) {
        tataEquippedSet.add(k.toLowerCase().trim());
      }
    }

    // Disadvantages: competitor has it, Tata does not
    for (const cf of compFeatures) {
      if (isFeatureEquipped(cf.feature_value)) {
        const k = `${cf.category.toLowerCase().trim()}|${cf.feature_name.toLowerCase().trim()}`;
        if (!tataEquippedSet.has(k)) {
          dis++;
        }
      }
    }

    // Advantages: Tata has it, competitor does not
    for (const k of tataEquippedSet) {
      const compVal = compMap.get(k);
      if (!isFeatureEquipped(compVal)) {
        adv++;
      }
    }

    return { disadvantageCount: dis, advantageCount: adv };
  }, [compFeatures, customFeatures]);

  // Filtered Tata Features for UI
  const filteredTataFeatures = useMemo(() => {
    let list = tataMasterFeatures;
    if (searchFeature.trim()) {
      const q = searchFeature.toLowerCase().trim();
      list = list.filter(
        (f) => f.feature_name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
      );
    }

    if (filterDisadvantagesOnly) {
      list = list.filter((f) => {
        const cat = f.category.toLowerCase().trim();
        const fname = f.feature_name.toLowerCase().trim();
        const cf = compFeatures.find(
          (c) => c.category.toLowerCase().trim() === cat && c.feature_name.toLowerCase().trim() === fname
        );
        const compEquipped = isFeatureEquipped(cf?.feature_value);
        const tataVal = customFeatures[`${cat}|${f.feature_name}`];
        const tataEquipped = isFeatureEquipped(tataVal);
        return compEquipped && !tataEquipped;
      });
    }

    if (filterAdvantagesOnly) {
      list = list.filter((f) => {
        const cat = f.category.toLowerCase().trim();
        const fname = f.feature_name.toLowerCase().trim();
        const cf = compFeatures.find(
          (c) => c.category.toLowerCase().trim() === cat && c.feature_name.toLowerCase().trim() === fname
        );
        const compEquipped = isFeatureEquipped(cf?.feature_value);
        const tataVal = customFeatures[`${cat}|${f.feature_name}`];
        const tataEquipped = isFeatureEquipped(tataVal);
        return tataEquipped && !compEquipped;
      });
    }

    return list;
  }, [tataMasterFeatures, searchFeature, filterDisadvantagesOnly, filterAdvantagesOnly, compFeatures, customFeatures]);

  // Filtered Competitor Features for UI
  const filteredCompFeatures = useMemo(() => {
    let list = compFeatures;
    if (searchFeature.trim()) {
      const q = searchFeature.toLowerCase().trim();
      list = list.filter(
        (f) => f.feature_name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
      );
    }

    if (filterDisadvantagesOnly) {
      list = list.filter((cf) => {
        const cat = cf.category.toLowerCase().trim();
        const compEquipped = isFeatureEquipped(cf.feature_value);
        const tataVal = customFeatures[`${cat}|${cf.feature_name}`];
        const tataEquipped = isFeatureEquipped(tataVal);
        return compEquipped && !tataEquipped;
      });
    }

    if (filterAdvantagesOnly) {
      list = list.filter((cf) => {
        const cat = cf.category.toLowerCase().trim();
        const compEquipped = isFeatureEquipped(cf.feature_value);
        const tataVal = customFeatures[`${cat}|${cf.feature_name}`];
        const tataEquipped = isFeatureEquipped(tataVal);
        return tataEquipped && !compEquipped;
      });
    }

    return list;
  }, [compFeatures, searchFeature, filterDisadvantagesOnly, filterAdvantagesOnly, customFeatures]);

  const tataGrouped = useMemo(() => groupByCategory(filteredTataFeatures), [filteredTataFeatures]);
  const compGrouped = useMemo(() => groupByCategory(filteredCompFeatures), [filteredCompFeatures]);

  const selectedCompModel = competitorModels.find((m) => m.id === selectedCompModelId);
  const selectedCompVariant = competitorVariants.find((v) => v.id === selectedCompVariantId);

  return (
    <div className="space-y-3">
      {/* ERROR BANNER */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError('')} className="text-rose-400 hover:text-rose-700 font-bold ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. CONFIGURATION & BENCHMARK CONTROLS BAR */}
      <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              New Car Model Concept & Competitor Target Benchmark
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Greenfield Model Architecture Planner
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 items-end">
          {/* Concept Name */}
          <div className="md:col-span-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1 block">
              Concept Car Name
            </label>
            <input
              type="text"
              value={conceptName}
              onChange={(e) => setConceptName(e.target.value)}
              placeholder="e.g. Tata Sierra Concept"
              className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-slate-50/50 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:bg-white font-medium"
            />
          </div>

          {/* Target Price */}
          <div className="md:col-span-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1 block">
              Target Price (₹ Lakhs)
            </label>
            <input
              type="number"
              step="0.01"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="e.g. 17.50"
              className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-slate-50/50 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:bg-white font-medium"
            />
          </div>

          {/* Segment Filter */}
          <div className="md:col-span-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              Target Segment
            </label>
            <select
              value={selectedSegment}
              onChange={(e) => setSelectedSegment(e.target.value)}
              disabled={loadingSegments}
              className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-white hover:border-blue-400 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="">All Segments</option>
              {segments.map((seg) => (
                <option key={seg} value={seg}>{seg}</option>
              ))}
            </select>
          </div>

          {/* Competitor Benchmark Model */}
          <div className="md:col-span-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <CarFront className="w-3.5 h-3.5 text-blue-600" />
              Benchmark Competitor
            </label>
            <select
              value={selectedCompModelId ?? ''}
              onChange={(e) => setSelectedCompModelId(e.target.value ? parseInt(e.target.value) : null)}
              disabled={loadingModels || competitorModels.length === 0}
              className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-white hover:border-blue-400 focus:outline-none focus:border-blue-600 cursor-pointer disabled:bg-slate-100 disabled:opacity-60"
            >
              <option value="">Choose Competitor Car</option>
              {competitorModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand} - {m.name} {m.min_price ? `(₹${m.min_price.toFixed(1)}L+)` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Competitor Benchmark Variant */}
          <div className="md:col-span-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              Target Variant
            </label>
            <select
              value={selectedCompVariantId ?? ''}
              onChange={(e) => setSelectedCompVariantId(e.target.value ? parseInt(e.target.value) : null)}
              disabled={loadingVariants || competitorVariants.length === 0}
              className="w-full p-2 text-xs border border-slate-200 rounded-lg bg-white hover:border-blue-400 focus:outline-none focus:border-blue-600 cursor-pointer disabled:bg-slate-100 disabled:opacity-60"
            >
              <option value="">Choose Variant</option>
              {competitorVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} {v.price_lakhs ? `[₹${Number(v.price_lakhs).toFixed(2)}L]` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Template Selector Row & Disadvantage/Advantage Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Starting Baseline:</span>
              <select
                value={selectedTemplateId ?? ''}
                onChange={(e) => setSelectedTemplateId(e.target.value ? parseInt(e.target.value) : null)}
                className="p-1.5 text-xs border border-slate-200 rounded-md bg-white hover:border-blue-400 cursor-pointer"
              >
                <option value="">Tata Master Catalog (Fresh Blank Canvas)</option>
                {templateModels.map((t) => (
                  <option key={t.id} value={t.id}>Base on {t.name} Platform / Features</option>
                ))}
              </select>
            </div>

            {selectedCompVariant && (
              <div className="flex items-center gap-2 pl-2.5 border-l border-slate-200">
                <label className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer transition-all select-none ${
                  filterDisadvantagesOnly
                    ? 'bg-rose-100 border-rose-400 text-rose-900 ring-1 ring-rose-400'
                    : 'bg-rose-50/70 border-rose-200 text-rose-700 hover:bg-rose-100/50'
                }`}>
                  <input
                    type="checkbox"
                    checked={filterDisadvantagesOnly}
                    onChange={(e) => {
                      setFilterDisadvantagesOnly(e.target.checked);
                      if (e.target.checked) setFilterAdvantagesOnly(false);
                    }}
                    className="w-3.5 h-3.5 text-rose-600 rounded border-rose-300 focus:ring-rose-500 cursor-pointer"
                  />
                  <span>Disadvantages</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    filterDisadvantagesOnly ? 'bg-rose-700 text-white' : 'bg-rose-200 text-rose-800'
                  }`}>
                    {disadvantageCount}
                  </span>
                </label>

                <label className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer transition-all select-none ${
                  filterAdvantagesOnly
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900 ring-1 ring-emerald-400'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-700 hover:bg-emerald-100/50'
                }`}>
                  <input
                    type="checkbox"
                    checked={filterAdvantagesOnly}
                    onChange={(e) => {
                      setFilterAdvantagesOnly(e.target.checked);
                      if (e.target.checked) setFilterDisadvantagesOnly(false);
                    }}
                    className="w-3.5 h-3.5 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Advantages</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    filterAdvantagesOnly ? 'bg-emerald-700 text-white' : 'bg-emerald-200 text-emerald-800'
                  }`}>
                    {advantageCount}
                  </span>
                </label>
              </div>
            )}
          </div>

          {selectedCompVariant && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleMatchCompetitor}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 shadow-2xs"
                title="Equip all features currently equipped on the competitor variant"
              >
                <Copy className="w-3.5 h-3.5 text-blue-600" />
                Match Competitor Features
              </button>
              <button
                onClick={handleClearFeatures}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                Reset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. PLACEHOLDER OR COMPARISON GRID */}
      {!selectedCompVariantId ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto border border-blue-100 shadow-2xs">
            <CarFront className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-slate-800">
            Select a Benchmark Competitor Vehicle Above
          </h4>
        </div>
      ) : (
        <>
          {/* SEARCH BOX FOR TATA FEATURES */}
          <div className="flex items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchFeature}
                onChange={(e) => setSearchFeature(e.target.value)}
                placeholder="Search features (e.g. Sunroof, Airbag, Touchscreen, ADAS)..."
                className="w-full text-xs bg-transparent focus:outline-none text-slate-800 placeholder-slate-400"
              />
              {searchFeature && (
                <button onClick={() => setSearchFeature('')} className="text-slate-400 hover:text-slate-600 text-xs font-bold">
                  ×
                </button>
              )}
            </div>
            <div className="text-[11px] text-slate-500 font-medium">
              Equipped:{' '}
              {selectedTemplateId ? (
                newFeaturesBeyondBaseCount > 0 ? (
                  <strong className="text-blue-600">
                    {equippedTataFeatureCount} features ({newFeaturesBeyondBaseCount} new features added)
                  </strong>
                ) : (
                  <span className="text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {equippedTataFeatureCount} base features (add at least 1 new feature)
                  </span>
                )
              ) : equippedTataFeatureCount > 0 ? (
                <strong className="text-blue-600">{equippedTataFeatureCount} features configured</strong>
              ) : (
                <span className="text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  0 features (at least 1 required)
                </span>
              )}
            </div>
          </div>

          {/* TWO COLUMNS: TATA CONCEPT (EDITABLE) vs COMPETITOR (READ-ONLY) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* LEFT COLUMN: TATA NEW MODEL CONCEPT */}
            <div className="bg-white border-2 border-blue-500/40 rounded-xl shadow-2xs flex flex-col overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-blue-200" />
                  <div>
                    <h4 className="font-bold text-xs leading-tight">
                      {conceptName || 'Tata New Concept'}
                    </h4>
                    <p className="text-[11px] text-blue-100">
                      Target Price: ₹{targetPrice ? parseFloat(targetPrice).toFixed(2) : '0.00'} Lakhs
                    </p>
                  </div>
                </div>
                <span className="text-[10px] bg-blue-500/60 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold">
                  Customizable
                </span>
              </div>

              <div className="h-[460px] overflow-y-auto p-2.5 divide-y divide-slate-100">
                {loadingFeatures ? (
                  <div className="text-center py-16 text-slate-400 text-xs">Loading features catalog...</div>
                ) : (
                  tataGrouped.map((group) => (
                    <div key={group.category} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                          style={getCategoryStyle(group.category)}
                        >
                          {getCategoryLabel(group.category)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {group.items.filter((it) => !!customFeatures[`${it.category.toLowerCase().trim()}|${it.feature_name}`]).length} / {group.items.length}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {group.items.map((feat) => {
                          const key = `${feat.category.toLowerCase().trim()}|${feat.feature_name}`;
                          const isChecked = !!customFeatures[key];
                          const featCat = feat.category.toLowerCase().trim();
                          const featName = feat.feature_name.toLowerCase().trim();
                          const cf = compFeatures.find((c) => c.category.toLowerCase().trim() === featCat && c.feature_name.toLowerCase().trim() === featName);
                          const isCompEquipped = isFeatureEquipped(cf?.feature_value);
                          const isDisadvantage = filterDisadvantagesOnly && (isCompEquipped && !isChecked);
                          const isAdvantage = filterAdvantagesOnly && (isChecked && !isCompEquipped);

                          let rowClass = 'hover:bg-slate-50';
                          if (isDisadvantage) {
                            rowClass = 'bg-rose-50/70 border border-rose-200/90 hover:bg-rose-50';
                          } else if (isAdvantage) {
                            rowClass = 'bg-emerald-50/70 border border-emerald-200/90 hover:bg-emerald-50';
                          } else if (isChecked) {
                            rowClass = 'bg-blue-50/50 hover:bg-blue-50';
                          }

                          return (
                            <div
                              key={key}
                              className={`flex items-center gap-2 py-1 px-2 rounded-lg transition-colors ${rowClass}`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => handleFeatureToggle(feat.category, feat.feature_name, e.target.checked)}
                                className="w-3.5 h-3.5 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer shrink-0"
                              />
                              <span className={`text-xs flex-1 truncate ${
                                isDisadvantage
                                  ? 'text-rose-900 font-semibold'
                                  : isAdvantage
                                  ? 'text-emerald-900 font-semibold'
                                  : isChecked
                                  ? 'text-slate-900 font-medium'
                                  : 'text-slate-600'
                              }`}>
                                {feat.feature_name}
                              </span>

                              {isDisadvantage && (
                                <span className="text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-300 shrink-0">
                                  Missing in Tata
                                </span>
                              )}

                              {isAdvantage && (
                                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300 shrink-0">
                                  Tata Lead
                                </span>
                              )}

                              {feat.feature_type === 'value' && feat.options && feat.options.length > 1 && isChecked && (
                                <select
                                  value={typeof customFeatures[key] === 'string' ? (customFeatures[key] as string) : ''}
                                  onChange={(e) => handleFeatureValueChange(feat.category, feat.feature_name, e.target.value)}
                                  className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 bg-white focus:outline-none focus:border-blue-500 max-w-[140px]"
                                >
                                  {feat.options.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              )}

                              {feat.feature_type === 'value' && feat.options && feat.options.length === 1 && (
                                <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                                  {feat.options[0]}
                                </span>
                              )}

                              {feat.is_in_base && (
                                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded shrink-0 border border-emerald-200">
                                  BASE
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: BENCHMARK COMPETITOR (READ-ONLY) */}
            <div className="bg-white border-2 border-slate-200 rounded-xl shadow-2xs flex flex-col overflow-hidden">
              <div className="bg-gradient-to-r from-slate-700 to-slate-800 text-white px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CarFront className="w-4 h-4 text-slate-300" />
                  <div>
                    <h4 className="font-bold text-xs leading-tight">
                      {selectedCompModel?.brand} {selectedCompModel?.name} - {selectedCompVariant?.name}
                    </h4>
                    <p className="text-[11px] text-slate-300">
                      Market Price: {selectedCompVariant?.price_lakhs ? `₹${Number(selectedCompVariant.price_lakhs).toFixed(2)} Lakhs` : 'N/A'}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] bg-slate-600 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold">
                  Market Benchmark
                </span>
              </div>

              <div className="h-[460px] overflow-y-auto p-2.5 divide-y divide-slate-100">
                {compGrouped.map((group) => (
                  <div key={group.category} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                        style={getCategoryStyle(group.category)}
                      >
                        {getCategoryLabel(group.category)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {group.items.filter((it) => {
                          const v = it.feature_value;
                          return typeof v === 'string' ? (v.trim() !== '' && v !== '0' && v.toLowerCase() !== 'no') : Boolean(v);
                        }).length} equipped
                      </span>
                    </div>

                    <div className="space-y-1">
                      {group.items.map((feat) => {
                        const val = feat.feature_value;
                        const present = isFeatureEquipped(val);
                        const featCat = feat.category.toLowerCase().trim();
                        const tataVal = customFeatures[`${featCat}|${feat.feature_name}`];
                        const isTataEquipped = isFeatureEquipped(tataVal);
                        const isCompLead = filterDisadvantagesOnly && present && !isTataEquipped;

                        let compRowClass = 'hover:bg-slate-50';
                        if (isCompLead) {
                          compRowClass = 'bg-rose-50/70 border border-rose-200/90 hover:bg-rose-50';
                        }

                        return (
                          <div key={feat.feature_name} className={`flex items-center gap-2 py-1 px-2 rounded-lg transition-colors ${compRowClass}`}>
                            <span className={`text-xs shrink-0 font-bold ${present ? 'text-emerald-600' : 'text-slate-300'}`}>
                              {present ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                            </span>
                            <span className={`text-xs flex-1 truncate ${
                              isCompLead ? 'text-rose-900 font-semibold' : present ? 'text-slate-800' : 'text-slate-400'
                            }`}>
                              {feat.feature_name}
                            </span>

                            {isCompLead && (
                              <span className="text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-300 shrink-0">
                                Competitor Lead
                              </span>
                            )}

                            {feat.feature_type === 'value' && typeof val === 'string' && val && (
                              <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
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

          {/* SIMULATE ACTION BAR */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between flex-wrap gap-2.5">
            <div className="flex items-center gap-2.5">
              <Gauge className="w-5 h-5 text-blue-600" />
              <div>
                <h4 className="text-xs font-bold text-slate-800">
                  Ready to benchmark {conceptName || 'Tata Concept'} against {selectedCompModel?.name} {selectedCompVariant?.name}?
                </h4>
                <p className="text-[11px] text-slate-500">
                  Calculates competitive advantage, feature edge, price ratio, and segment win probability.
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <button
                onClick={handleSimulate}
                disabled={isSimulateDisabled}
                className={`px-6 py-2.5 rounded-lg font-bold text-xs transition-all shadow-sm flex items-center gap-2 ${
                  isSimulateDisabled
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300 shadow-none'
                    : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer active:scale-95'
                }`}
                title={
                  missingSimulateRequirements.length > 0
                    ? `Required to simulate: ${missingSimulateRequirements.join(', ')}`
                    : 'Run competitive simulation'
                }
              >
                {loadingSimulate ? (
                  <>
                    <Car className="w-4 h-4 animate-spin" />
                    <span>Simulating Concept...</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="w-4 h-4" />
                    <span>Simulate Competitive Benchmark</span>
                  </>
                )}
              </button>
              {missingSimulateRequirements.length > 0 && (
                <div className="text-[10px] text-amber-700 font-medium bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200 shadow-2xs">
                  Required: {missingSimulateRequirements.join(' • ')}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* 3. SIMULATION RESULTS SECTION */}
      {result && (
        <div className="space-y-3 animate-fadeIn">
          {/* TOP VERDICT BANNER */}
          <div className="bg-white rounded-xl border border-blue-200 p-3.5 shadow-2xs flex items-center justify-between flex-wrap gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-xl border ${
                result.tata_score >= result.competitor_score ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-amber-50 border-amber-200 text-amber-600'
              }`}>
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    result.overall_verdict === 'TATA_STRATEGIC_EDGE'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : result.overall_verdict === 'COMPETITOR_EDGE'
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-blue-100 text-blue-800 border border-blue-300'
                  }`}>
                    {result.overall_verdict === 'TATA_STRATEGIC_EDGE' ? 'Tata Strategic Win' : result.overall_verdict === 'COMPETITOR_EDGE' ? 'Competitor Edge' : 'Competitive Parity'}
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {conceptName} vs {selectedCompModel?.name} {selectedCompVariant?.name}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tata Concept scores <strong className="text-slate-800">{result.tata_score}/100</strong> vs Competitor <strong className="text-slate-800">{result.competitor_score}/100</strong>.
                  {result.price_diff !== undefined && (
                    <span className="ml-1">
                      {result.price_diff > 0 ? `Tata is ₹${result.price_diff.toFixed(2)}L cheaper (${result.price_diff_pct}% price advantage).` : `Tata is ₹${Math.abs(result.price_diff).toFixed(2)}L more expensive.`}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              onClick={handleSaveSimulation}
              disabled={savingSimulate || savedSimulate}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                savedSimulate
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-blue-600 text-white hover:bg-blue-700 shadow-2xs'
              }`}
            >
              {savingSimulate ? (
                <>
                  <Save className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : savedSimulate ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Saved to Lab</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Concept Simulation</span>
                </>
              )}
            </button>
          </div>

          {/* TWO SCORE CARDS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* TATA SCORE CARD */}
            <div className={`bg-white rounded-xl p-3.5 border transition-shadow shadow-2xs ${
              result.tata_score >= result.competitor_score ? 'border-2 border-blue-600' : 'border-slate-200'
            }`}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block mb-0.5">
                    Tata Motors Concept
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 truncate">
                    {conceptName}
                  </h4>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-extrabold text-slate-900">{result.tata_score}</span>
                    <span className="text-xs text-slate-400 font-bold">/100</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900">
                    ₹{targetPrice ? parseFloat(targetPrice).toFixed(2) : '0.00'} Lakhs
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {result.tata_feature_count} features configured
                  </div>
                </div>
              </div>

              {/* Category bars */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {Object.keys(result.tata_category_scores || {}).map((cat) => {
                  const val = result.tata_category_scores[cat] || 0;
                  const clr = DIM_COLORS[cat.toLowerCase()] || '#3b82f6';
                  return (
                    <div key={cat} className="flex items-center gap-2 text-[11px]">
                      <span className="w-36 truncate text-slate-600">{getCategoryLabel(cat)}</span>
                      <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, val))}%`, backgroundColor: clr }} />
                      </div>
                      <span className="w-8 text-right font-bold text-slate-700">{Math.round(val)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* COMPETITOR SCORE CARD */}
            <div className={`bg-white rounded-xl p-3.5 border transition-shadow shadow-2xs ${
              result.competitor_score > result.tata_score ? 'border-2 border-slate-700' : 'border-slate-200'
            }`}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                    Market Benchmark
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 truncate">
                    {selectedCompModel?.name} - {selectedCompVariant?.name}
                  </h4>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-extrabold text-slate-900">{result.competitor_score}</span>
                    <span className="text-xs text-slate-400 font-bold">/100</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900">
                    {result.competitor_variant_price ? `₹${result.competitor_variant_price.toFixed(2)} Lakhs` : 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {result.competitor_feature_count} features equipped
                  </div>
                </div>
              </div>

              {/* Category bars */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {Object.keys(result.competitor_category_scores || {}).map((cat) => {
                  const val = result.competitor_category_scores[cat] || 0;
                  const clr = DIM_COLORS[cat.toLowerCase()] || '#64748b';
                  return (
                    <div key={cat} className="flex items-center gap-2 text-[11px]">
                      <span className="w-36 truncate text-slate-600">{getCategoryLabel(cat)}</span>
                      <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, val))}%`, backgroundColor: clr }} />
                      </div>
                      <span className="w-8 text-right font-bold text-slate-700">{Math.round(val)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ADVANTAGES & DISADVANTAGES DEEP BENCHMARK CARDS (THE REQUESTED FEATURE) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* TATA ADVANTAGES CARD (TATA'S USPs) */}
            <div className="bg-white rounded-xl border border-emerald-200 shadow-2xs overflow-hidden flex flex-col">
              <div className="bg-emerald-50/70 border-b border-emerald-100 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                    Tata Advantages ({result.tata_advantages?.length || 0} Features)
                  </h4>
                </div>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Tata Unique Edge
                </span>
              </div>

              <div className="p-3 max-h-[300px] overflow-y-auto divide-y divide-slate-100">
                {!result.tata_advantages || result.tata_advantages.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No unique features configured over the competitor variant.
                  </p>
                ) : (
                  result.tata_advantages.map((adv, idx) => (
                    <div key={idx} className="py-2 first:pt-0 last:pb-0 flex items-start gap-2">
                      <span className="text-emerald-600 font-bold text-xs mt-0.5">✓</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {adv.feature_name}
                          </span>
                          <span
                            className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider"
                            style={getCategoryStyle(adv.category)}
                          >
                            {getCategoryLabel(adv.category)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Tata Concept has <strong className="text-emerald-700">{adv.tata_value}</strong> (Not available on {selectedCompModel?.name} {selectedCompVariant?.name})
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* COMPETITOR ADVANTAGES / TATA'S DISADVANTAGES (DEAL BREAKERS) */}
            <div className="bg-white rounded-xl border border-rose-200 shadow-2xs overflow-hidden flex flex-col">
              <div className="bg-rose-50/70 border-b border-rose-100 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <h4 className="text-xs font-bold text-rose-900 uppercase tracking-wider">
                    Competitor Advantages ({result.competitor_advantages?.length || 0} Features)
                  </h4>
                </div>
                <span className="text-[10px] font-semibold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                  Missing in Tata Concept
                </span>
              </div>

              <div className="p-3 max-h-[300px] overflow-y-auto divide-y divide-slate-100">
                {!result.competitor_advantages || result.competitor_advantages.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    None! Tata Concept has matched or exceeded all competitor features.
                  </p>
                ) : (
                  result.competitor_advantages.map((adv, idx) => (
                    <div key={idx} className="py-2 first:pt-0 last:pb-0 flex items-start gap-2">
                      <span className="text-rose-600 font-bold text-xs mt-0.5">✗</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {adv.feature_name}
                          </span>
                          <span
                            className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider"
                            style={getCategoryStyle(adv.category)}
                          >
                            {getCategoryLabel(adv.category)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {selectedCompModel?.name} {selectedCompVariant?.name} has <strong className="text-rose-700">{adv.competitor_value}</strong> (Not equipped in Tata concept)
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default NewCarModel;
