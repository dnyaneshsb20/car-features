// @ts-nocheck
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Pressable, ActivityIndicator,
  TextInput, Modal, Platform, Alert, Share
} from "react-native";
import axios from "axios";
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import {
  Car, CheckCircle, XCircle, Search, ChevronDown, Info,
  Filter, X, BarChart2, TrendingUp, Download, Share2,
  FileSpreadsheet, ShieldCheck, Check, AlertCircle, Copy, Eye, EyeOff
} from "lucide-react-native";

import { BASE_URL, cachedPost } from "../../api/brandIntelligenceApi";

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

const getCatColorRgba = (cat: string, opacity = 0.08) => {
  const hex = DIM_COLORS[cat] || '#1f2937';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
};

const FALSY_STRINGS = new Set(['no', 'not available', 'false', 'none', '-', 'x', '', '0', 'null', 'undefined']);
const LOWER_IS_BETTER_KEYWORDS = ['0-100', 'turning radius', 'quarter mile', 'braking distance'];

const getRawValue = (v: any): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && 'rawValue' in v) {
    if (v.rawValue === null || v.rawValue === undefined) return '';
    return String(v.rawValue).trim();
  }
  return String(v).trim();
};

const isFeatureTruthy = (v: any): boolean => {
  if (v === null || v === undefined) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v > 0;
  if (typeof v === 'object') {
    if ('hasFeature' in v && typeof v.hasFeature === 'boolean' && !v.hasFeature) return false;
    if ('rawValue' in v) return isFeatureTruthy(v.rawValue);
  }
  const str = String(v).trim().toLowerCase();
  return !FALSY_STRINGS.has(str);
};

const parseSpecNumber = (valStr: string): number | null => {
  if (!valStr) return null;
  const match = valStr.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match) {
    const num = parseFloat(match[1]);
    return isNaN(num) ? null : num;
  }
  return null;
};

const getFeatureTier = (featName: string, valStr: string): number | null => {
  const f = featName.toLowerCase();
  const s = valStr.toLowerCase();
  if (f.includes('transmission')) {
    if (['auto', 'amt', 'dct', 'dca', 'cvt', 'at'].some(x => s.includes(x))) return 2;
    if (s.includes('manual')) return 1;
  }
  if (f.includes('gearbox')) {
    const isAuto = ['amt', 'dct', 'dca', 'auto', 'cvt', 'at'].some(x => s.includes(x));
    const num = parseSpecNumber(s) || 5;
    return (isAuto ? 2 : 1) * 10 + num;
  }
  if (['sensor', 'window', 'charger', 'cup holder', 'headrest', 'power outlet'].some(k => f.includes(k))) {
    if (s.includes('front & rear') || s.includes('front and rear') || s.includes('all windows')) return 2;
    if (s.includes('front') || s.includes('rear') || s.includes('driver')) return 1;
  }
  if (f.includes('steering')) {
    if (s.includes('reach') || s.includes('telescopic')) return 2;
    if (s.includes('height') || s.includes('tilt')) return 1;
  }
  if (f.includes('brake')) {
    if (s.includes('disc')) return 2;
    if (s.includes('drum')) return 1;
  }
  if (f.includes('fold')) {
    if (s.includes('split')) return 2;
    if (s.includes('bench')) return 1;
  }
  return null;
};

const compareFeatureCells = (feat: string, cat: string, valA: any, valB: any): number => {
  const sA = getRawValue(valA);
  const sB = getRawValue(valB);
  if (sA.toLowerCase() === sB.toLowerCase()) return 0;
  const tA = isFeatureTruthy(valA);
  const tB = isFeatureTruthy(valB);
  if (tA && !tB) return 1;
  if (!tA && tB) return -1;
  if (!tA && !tB) return 0;

  const fLower = feat.toLowerCase();
  const tierA = getFeatureTier(feat, sA);
  const tierB = getFeatureTier(feat, sB);
  if (tierA !== null && tierB !== null) {
    if (tierA > tierB) return 1;
    if (tierA < tierB) return -1;
    return 0;
  }

  if (!['emission', 'engine type', 'fuel supply', 'battery type', 'suspension'].some(k => fLower.includes(k))) {
    const nA = parseSpecNumber(sA);
    const nB = parseSpecNumber(sB);
    if (nA !== null && nB !== null && nA !== nB) {
      const isLowerBetter = LOWER_IS_BETTER_KEYWORDS.some(k => fLower.includes(k));
      return isLowerBetter ? (nA < nB ? 1 : -1) : (nA > nB ? 1 : -1);
    }
  }
  return 0;
};

interface ScorecardItem {
  model: string;
  variant: string;
  oem: string;
  price_lakh: number;
  feature_count: number;
  overall: number;
  category_scores: Record<string, number>;
  buyer_tags: string[];
  variant_tag?: string;
}

interface FeatureTableRow {
  category: string;
  feature: string;
  values: any[];
  winner_index: number | null;
}

interface CompareResult {
  scorecard: ScorecardItem[];
  feature_table: FeatureTableRow[];
  recommendation: { reason: string };
}

interface DealerInsightsCardProps {
  tataAdvantages: { category: string; feature: string; tataVal: string; oemVal: string }[];
  oemAdvantages: { category: string; feature: string; tataVal: string; oemVal: string }[];
  filterMode: "all" | "diff" | "tata_wins" | "tata_gaps";
  setFilterMode: (m: "all" | "diff" | "tata_wins" | "tata_gaps") => void;
}

const DealerInsightsCard = React.memo(({
  tataAdvantages,
  oemAdvantages,
  filterMode,
  setFilterMode
}: DealerInsightsCardProps) => {
  const [insightTab, setInsightTab] = useState<"why_tata" | "objections">("why_tata");

  const currentList = insightTab === "why_tata" ? tataAdvantages : oemAdvantages;

  if (tataAdvantages.length === 0 && oemAdvantages.length === 0) return null;

  return (
    <View
      style={{
        borderRadius: 16,
        backgroundColor: insightTab === "why_tata" ? "#f0fdf4" : "#fffbeb",
        borderWidth: 1,
        borderColor: insightTab === "why_tata" ? "#dcfce7" : "#fef3c7",
        padding: 10,
        marginBottom: 12,
        elevation: 0,
        shadowOpacity: 0
      }}
    >
      {/* SEGMENTED TOGGLE SWITCH */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: '#e2e8f0',
          padding: 3,
          borderRadius: 12,
          marginBottom: 8,
          borderWidth: 0,
          elevation: 0
        }}
      >
        <TouchableOpacity
          onPress={() => setInsightTab("why_tata")}
          activeOpacity={0.8}
          style={{
            flex: 1,
            paddingVertical: 8,
            paddingHorizontal: 8,
            borderRadius: 9,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: insightTab === "why_tata" ? "#16a34a" : "#ffffff",
            elevation: insightTab === "why_tata" ? 2 : 0,
          }}
        >
          <CheckCircle color={insightTab === "why_tata" ? "#ffffff" : "#16a34a"} size={14} />
          <Text
            style={{
              marginLeft: 6,
              fontSize: 11,
              fontWeight: '800',
              color: insightTab === "why_tata" ? "#ffffff" : "#166534",
            }}
            numberOfLines={1}
          >
            Why Buy Tata ({tataAdvantages.length})
          </Text>
        </TouchableOpacity>

        <View style={{ width: 4 }} />

        <TouchableOpacity
          onPress={() => setInsightTab("objections")}
          activeOpacity={0.8}
          style={{
            flex: 1,
            paddingVertical: 8,
            paddingHorizontal: 8,
            borderRadius: 9,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: insightTab === "objections" ? "#ea580c" : "#ffffff",
            elevation: insightTab === "objections" ? 2 : 0,
          }}
        >
          <AlertCircle color={insightTab === "objections" ? "#ffffff" : "#ea580c"} size={14} />
          <Text
            style={{
              marginLeft: 6,
              fontSize: 11,
              fontWeight: '800',
              color: insightTab === "objections" ? "#ffffff" : "#9a3412",
            }}
            numberOfLines={1}
          >
            Objection Handling ({oemAdvantages.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* CONTEXTUAL SUBTITLE & MATRIX FILTER BUTTON */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 2 }}>
        <Text
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: insightTab === "why_tata" ? "#065f46" : "#92400e",
            flex: 1,
            marginRight: 8,
            lineHeight: 15
          }}
        >
          {insightTab === "why_tata"
            ? "Exclusive Tata advantages over competitor at this price."
            : "Competitor gaps. Redirect customer to Tata's 5-Star BNCAP & dynamics."}
        </Text>

        <TouchableOpacity
          onPress={() => {
            const targetMode = insightTab === "why_tata" ? "tata_wins" : "tata_gaps";
            setFilterMode(filterMode === targetMode ? "all" : targetMode);
          }}
          activeOpacity={0.7}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 9999,
            backgroundColor: insightTab === "why_tata" ? "#16a34a" : "#ea580c",
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff' }}>
            {filterMode === (insightTab === "why_tata" ? "tata_wins" : "tata_gaps")
              ? "Show All"
              : "Filter Table"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* CHIPS CONTENT */}
      {currentList.length === 0 ? (
        <View style={{ paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', borderStyle: 'dashed' }}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', textAlign: 'center' }}>
            {insightTab === "why_tata"
              ? "No exclusive features over competitor."
              : "No competitor gaps found for this model. Tata is fully competitive."}
          </Text>
        </View>
      ) : (
        <ScrollView
          nestedScrollEnabled={true}
          style={{ maxHeight: 150 }}
          showsVerticalScrollIndicator={true}
          contentContainerStyle={{ paddingVertical: 2 }}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5.0 }}>
            {currentList.map((item, idx) => (
              <View
                key={`${insightTab}-${item.feature}-${idx}`}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: insightTab === "why_tata" ? '#86efac' : '#fcd34d',
                  gap: 4.0
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: insightTab === "why_tata" ? '#064e3b' : '#451a03'
                  }}
                >
                  {item.feature}
                </Text>
                <Text
                  style={{
                    fontSize: 9,
                    color: insightTab === "why_tata" ? '#16a34a' : '#d97706'
                  }}
                >
                  ({item.category})
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
});

export default function ModelComparison({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [oems, setOems] = useState<string[]>([]);
  const [tataModels, setTataModels] = useState<string[]>([]);
  const [tataModel, setTataModel] = useState<string>("");
  const [tataVariants, setTataVariants] = useState<string[]>([]);
  const [tataVariant, setTataVariant] = useState<string>("");

  const [r1Oem, setR1Oem] = useState<string>("");
  const [r1Models, setR1Models] = useState<string[]>([]);
  const [r1Model, setR1Model] = useState<string>("");
  const [r1Variants, setR1Variants] = useState<string[]>([]);
  const [r1Variant, setR1Variant] = useState<string>("");

  const [r2Oem, setR2Oem] = useState<string>("");
  const [r2Models, setR2Models] = useState<string[]>([]);
  const [r2Model, setR2Model] = useState<string>("");
  const [r2Variants, setR2Variants] = useState<string[]>([]);
  const [r2Variant, setR2Variant] = useState<string>("");

  // Loading states for every dropdown (prevents user feeling blocked)
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [tataVariantsLoading, setTataVariantsLoading] = useState<boolean>(false);
  const [r1ModelsLoading, setR1ModelsLoading] = useState<boolean>(false);
  const [r1VariantsLoading, setR1VariantsLoading] = useState<boolean>(false);
  const [r2ModelsLoading, setR2ModelsLoading] = useState<boolean>(false);
  const [r2VariantsLoading, setR2VariantsLoading] = useState<boolean>(false);

  // Filters & UX controls
  const [hideCommon, setHideCommon] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<"all" | "diff" | "tata_wins" | "tata_gaps">("all");
  const [activeOemTab, setActiveOemTab] = useState<number>(1); // 1 = OEM 1, 2 = OEM 2, 0 = All Matrix
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<CompareResult | null>(null);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<string[]>([]);
  const [visibleFeatures, setVisibleFeatures] = useState<string[]>([]);
  const [tempFeatures, setTempFeatures] = useState<string[]>([]);

  // Modals
  const [modalType, setModalType] = useState<string>("");
  const [catSearch, setCatSearch] = useState<string>("");
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [pickerSearch, setPickerSearch] = useState<string>("");
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [inspectRow, setInspectRow] = useState<FeatureTableRow | null>(null);

  const isTextSpec = (val: string): boolean => {
    if (!val) return false;
    const s = val.trim().toLowerCase();
    return !['yes', 'no', 'true', 'false', '1', '0', 'available', 'not available', '-', 'none'].includes(s);
  };

  useEffect(() => {
    setTataModel(""); setTataVariant(""); setTataVariants([]);
    setR1Oem(""); setR1Model(""); setR1Variant("");
    setR2Oem(""); setR2Model(""); setR2Variant("");
    setResult(null);
    fetchInitialData();
  }, [vehicleType]);

  const fetchInitialData = async () => {
    setInitialLoading(true);
    setError("");
    try {
      const [oemRes, tataRes] = await Promise.all([
        cachedPost(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: vehicleType }),
        cachedPost(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType }),
      ]);
      const sortedOems = (oemRes.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      const sortedTataModels = (tataRes.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setOems(sortedOems);
      setTataModels(sortedTataModels);
    } catch {
      setError("Failed to load initial manufacturer and model data. Tap retry to reconnect.");
    } finally {
      setInitialLoading(false);
    }
  };

  const onTataModelSelect = async (model: string) => {
    setTataModel(model); setTataVariant(""); setTataVariants([]);
    if (!model) return;
    setTataVariantsLoading(true);
    try {
      const res = await cachedPost(`${BASE_URL}/tata-variant`, { module: 'market', action: 'variants', model, vehicle_type: vehicleType });
      const sortedVariants = (res.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setTataVariants(sortedVariants);
    } catch {} finally {
      setTataVariantsLoading(false);
    }
  };

  const onR1OemSelect = async (oem: string) => {
    setR1Oem(oem); setR1Model(""); setR1Variant(""); setR1Models([]); setR1Variants([]);
    if (!oem) return;
    setR1ModelsLoading(true);
    try {
      const res = await cachedPost(`${BASE_URL}/oem-one-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
      const sortedModels = (res.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setR1Models(sortedModels);
    } catch {} finally {
      setR1ModelsLoading(false);
    }
  };

  const onR1ModelSelect = async (model: string) => {
    setR1Model(model); setR1Variant(""); setR1Variants([]);
    if (!model) return;
    setR1VariantsLoading(true);
    try {
      const res = await cachedPost(`${BASE_URL}/oem-one-variant`, { module: 'market', action: 'variants', oem: r1Oem, model, vehicle_type: vehicleType });
      const sortedVariants = (res.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setR1Variants(sortedVariants);
    } catch {} finally {
      setR1VariantsLoading(false);
    }
  };

  const onR2OemSelect = async (oem: string) => {
    setR2Oem(oem); setR2Model(""); setR2Variant(""); setR2Models([]); setR2Variants([]);
    if (!oem) return;
    setR2ModelsLoading(true);
    try {
      const res = await cachedPost(`${BASE_URL}/oem-two-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
      const sortedModels = (res.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setR2Models(sortedModels);
    } catch {} finally {
      setR2ModelsLoading(false);
    }
  };

  const onR2ModelSelect = async (model: string) => {
    setR2Model(model); setR2Variant(""); setR2Variants([]);
    if (!model) return;
    setR2VariantsLoading(true);
    try {
      const res = await cachedPost(`${BASE_URL}/oem-two-variant`, { module: 'market', action: 'variants', oem: r2Oem, model, vehicle_type: vehicleType });
      const sortedVariants = (res.data || []).slice().sort((a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      setR2Variants(sortedVariants);
    } catch {} finally {
      setR2VariantsLoading(false);
    }
  };

  const handleCompare = async () => {
    if (!tataModel || !tataVariant || !r1Model || !r1Variant) return;
    setLoading(true); setError(""); setResult(null);
    try {
      const body: any = {
        tata_model: tataModel, tata_variant: tataVariant,
        rival1_model: r1Model, rival1_variant: r1Variant,
        hide_common: false, vehicle_type: vehicleType
      };
      if (r2Oem && r2Model && r2Variant) {
        body.rival2_model = r2Model;
        body.rival2_variant = r2Variant;
      }
      const res = await cachedPost(`${BASE_URL}/smart-model-to-model-analyzer`, body);
      setResult(res.data);
      const allFeats = res.data.feature_table.map((f: FeatureTableRow) => f.feature);
      const allCats = Array.from(new Set(res.data.feature_table.map((f: FeatureTableRow) => f.category))) as string[];
      setVisibleFeatures(allFeats); setTempFeatures(allFeats);
      setVisibleCategories(allCats); setSelectedCategories(allCats);
    } catch (e: any) {
      setError(e.response?.data?.error || e.message || "Comparison failed");
    } finally {
      setLoading(false);
    }
  };

  const isReady = tataModel && tataVariant && r1Model && r1Variant;

  // Compute Tata Advantages and OEM Advantages for the Battlecard
  const { tataAdvantages, oemAdvantages } = useMemo(() => {
    if (!result || !result.scorecard || result.scorecard.length < 2 || !Array.isArray(result.feature_table)) {
      return { tataAdvantages: [], oemAdvantages: [] };
    }
    const adv: { category: string; feature: string; tataVal: string; oemVal: string }[] = [];
    const oAdv: { category: string; feature: string; tataVal: string; oemVal: string }[] = [];

    // Compare with the selected OEM tab (1 or 2)
    const targetOemIdx = (activeOemTab === 2 && result.scorecard.length > 2) ? 2 : 1;

    result.feature_table.forEach(row => {
      if (!row || !Array.isArray(row.values)) return;
      const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[targetOemIdx]);
      if (cmp > 0) {
        adv.push({
          category: row.category,
          feature: row.feature,
          tataVal: getRawValue(row.values[0]) || "Yes",
          oemVal: getRawValue(row.values[targetOemIdx]) || "No"
        });
      } else if (cmp < 0) {
        oAdv.push({
          category: row.category,
          feature: row.feature,
          tataVal: getRawValue(row.values[0]) || "No",
          oemVal: getRawValue(row.values[targetOemIdx]) || "Yes"
        });
      }
    });

    return { tataAdvantages: adv, oemAdvantages: oAdv };
  }, [result, activeOemTab]);

  // Filtered Table Logic
  const filteredTable = useMemo(() => {
    if (!result || !Array.isArray(result.feature_table)) return [];
    let ft = [...result.feature_table];

    // Category & visible feature filters
    const allowedFeats = new Set(visibleFeatures);
    const allowedCats = new Set(visibleCategories);
    ft = ft.filter(r => r && allowedFeats.has(r.feature) && allowedCats.has(r.category));

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      ft = ft.filter(r => r && (r.feature?.toLowerCase().includes(q) || r.category?.toLowerCase().includes(q)));
    }

    // Filter modes
    const targetOemIdx = (activeOemTab === 2 && result.scorecard && result.scorecard.length > 2) ? 2 : 1;

    if (filterMode === "diff" || hideCommon) {
      ft = ft.filter(row => {
        if (!row || !Array.isArray(row.values)) return false;
        const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[targetOemIdx]);
        return cmp !== 0;
      });
    } else if (filterMode === "tata_wins") {
      ft = ft.filter(row => {
        if (!row || !Array.isArray(row.values)) return false;
        const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[targetOemIdx]);
        return cmp > 0;
      });
    } else if (filterMode === "tata_gaps") {
      ft = ft.filter(row => {
        if (!row || !Array.isArray(row.values)) return false;
        const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[targetOemIdx]);
        return cmp < 0;
      });
    }

    // STRICT ALPHABETICAL SORTING: Categories A-Z, then Features inside each category A-Z
    ft.sort((a, b) => {
      const catA = (a.category || "").trim();
      const catB = (b.category || "").trim();
      const catCmp = catA.localeCompare(catB, undefined, { sensitivity: 'base' });
      if (catCmp !== 0) return catCmp;
      const featA = (a.feature || "").trim();
      const featB = (b.feature || "").trim();
      return featA.localeCompare(featB, undefined, { sensitivity: 'base' });
    });

    return ft;
  }, [result, visibleFeatures, visibleCategories, searchQuery, filterMode, hideCommon, activeOemTab]);

  // All Categories & Categorized Features (Strictly Alphabetical A-Z)
  const allCategories = useMemo(() => {
    if (!result || !Array.isArray(result.feature_table)) return [];
    return Array.from(new Set(result.feature_table.map(r => r.category)))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })) as string[];
  }, [result]);

  const categorizedFeatures = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (result && Array.isArray(result.feature_table)) {
      result.feature_table.forEach(r => {
        if (r && r.category) {
          if (!map[r.category]) map[r.category] = [];
          map[r.category].push(r.feature);
        }
      });
      // Sort features inside each category strictly A-Z
      Object.keys(map).forEach(cat => {
        map[cat].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      });
    }
    return map;
  }, [result]);

  // WhatsApp Pitch Formatter
  const handleCopyPitch = async () => {
    if (!result || !result.scorecard || result.scorecard.length < 2) return;
    const tata = result.scorecard[0];
    const oemTarget = result.scorecard[activeOemTab === 2 && result.scorecard.length > 2 ? 2 : 1] || result.scorecard[1];
    const pTata = Number(tata?.price_lakh);
    const pOem = Number(oemTarget?.price_lakh);
    const priceDiff = !isNaN(pTata) && !isNaN(pOem) ? (pTata - pOem).toFixed(2) : null;

    let text = `*TATA MOTORS DEALER PITCH CARD*\n`;
    text += `*${tata.model} ${tata.variant}* vs *${oemTarget.oem} ${oemTarget.model} ${oemTarget.variant}*\n\n`;
    text += `*Key Highlights:*\n`;
    text += `* Price: ₹${tata.price_lakh || 'N/A'}L (Tata) vs ₹${oemTarget.price_lakh || 'N/A'}L (${oemTarget.oem})\n`;
    if (priceDiff) {
      if (Number(priceDiff) < 0) {
        text += `* Price Advantage: Save ₹${Math.abs(Number(priceDiff))} Lakhs with Tata!\n`;
      } else {
        text += `* Value Difference: Only ₹${priceDiff} Lakhs for ${tataAdvantages.length} extra features!\n`;
      }
    }
    text += `* Overall Value Score: ${tata.overall}/100 vs ${oemTarget.overall}/100\n`;
    text += `* Total Features: ${tata.feature_count} vs ${oemTarget.feature_count}\n\n`;
    text += `*Top Tata Advantages over ${oemTarget.model}:*\n`;
    tataAdvantages.slice(0, 7).forEach((adv, i) => {
      text += `${i + 1}. ${adv.feature} (${adv.category})\n`;
    });
    text += `\nVisit our Tata showroom for a personalized test drive!`;

    try {
      await Share.share({ message: text });
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 3000);
    } catch {}
  };

  // Helper for safe HTML escaping in PDF
  const safeEsc = (v: any) => {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  // Generate & Share Battle-Card PDF
  const handleGeneratePDF = async () => {
    if (!result || !result.scorecard || result.scorecard.length < 2) return;
    setExporting(true);
    try {
      const tata = result.scorecard[0] || {};
      const oemTarget = result.scorecard[activeOemTab === 2 && result.scorecard.length > 2 ? 2 : 1] || result.scorecard[1] || tata;
      const today = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

      const advRowsHtml = (tataAdvantages || []).slice(0, 30).map(adv => `
        <tr>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; color: #1e293b; font-weight: 600;">${safeEsc(adv.feature)}</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 10px; color: #0284c7;">${safeEsc(adv.category)}</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; color: #16a34a; font-weight: bold; text-align: center;">Yes</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; color: #dc2626; text-align: center;">No</td>
        </tr>
      `).join('');

      const gapRowsHtml = (oemAdvantages || []).slice(0, 20).map(gap => `
        <tr>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; color: #1e293b; font-weight: 600;">${safeEsc(gap.feature)}</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 10px; color: #64748b;">${safeEsc(gap.category)}</td>
          <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 10px; color: #0284c7; font-style: italic;">Highlight Tata's 5-Star Safety, Superior Dynamics & True Value</td>
        </tr>
      `).join('');

      const tataModelName = safeEsc((tata.model || 'Tata').replace(/^TATA\s+/i, ''));
      const oemModelName = safeEsc((oemTarget.model || 'OEM').replace(/^TATA\s+/i, ''));

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Battle Card - ${tataModelName} vs ${oemModelName}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #fff; }
            .header { background: #004b99; color: white; padding: 18px 24px; border-radius: 8px; margin-bottom: 20px; }
            .header h1 { margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 0.5px; }
            .header p { margin: 4px 0 0 0; font-size: 12px; opacity: 0.9; }
            .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; }
            .scorecard-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; background: #f8fafc; border-radius: 8px; overflow: hidden; border: 1px solid #cbd5e1; }
            .scorecard-table th { background: #0f172a; color: white; padding: 10px; font-size: 12px; text-align: left; }
            .scorecard-table td { padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
            .section-title { font-size: 14px; font-weight: bold; margin: 20px 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px; }
            .table-container { width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #e2e8f0; }
            .table-container th { background: #16a34a; color: white; padding: 8px 10px; font-size: 11px; text-align: left; }
            .gap-table th { background: #dc2626; color: white; padding: 8px 10px; font-size: 11px; text-align: left; }
            .footer { margin-top: 30px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>TATA MOTORS DEALERSHIP BATTLE CARD</h1>
            <p>Official Dealership Competitive Intelligence &bull; Date: ${today}</p>
          </div>

          <table class="scorecard-table">
            <thead>
              <tr>
                <th>METRIC</th>
                <th>TATA: ${tataModelName} (${safeEsc(tata.variant)})</th>
                <th>${safeEsc(oemTarget.oem)}: ${oemModelName} (${safeEsc(oemTarget.variant)})</th>
                <th>ADVANTAGE</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Ex-Showroom Price</strong></td>
                <td>₹${tata.price_lakh ? `${tata.price_lakh} Lakhs` : 'N/A'}</td>
                <td>₹${oemTarget.price_lakh ? `${oemTarget.price_lakh} Lakhs` : 'N/A'}</td>
                <td><strong>${tata.price_lakh && oemTarget.price_lakh && tata.price_lakh < oemTarget.price_lakh ? 'TATA (Cheaper)' : 'OEM'}</strong></td>
              </tr>
              <tr>
                <td><strong>AI Intelligence Score</strong></td>
                <td><strong>${tata.overall ?? 0}/100</strong></td>
                <td>${oemTarget.overall ?? 0}/100</td>
                <td><strong>${(tata.overall ?? 0) >= (oemTarget.overall ?? 0) ? 'TATA WINS' : 'OEM'}</strong></td>
              </tr>
              <tr>
                <td><strong>Total Features</strong></td>
                <td><strong>${tata.feature_count ?? 0} features</strong></td>
                <td>${oemTarget.feature_count ?? 0} features</td>
                <td><strong>${(tata.feature_count ?? 0) >= (oemTarget.feature_count ?? 0) ? `TATA (+${(tata.feature_count ?? 0) - (oemTarget.feature_count ?? 0)})` : 'OEM'}</strong></td>
              </tr>
            </tbody>
          </table>

          <div class="section-title" style="color: #16a34a;">TATA COMPETITIVE ADVANTAGES (${tataAdvantages.length} Exclusive Features)</div>
          <table class="table-container">
            <thead>
              <tr>
                <th>FEATURE NAME</th>
                <th>CATEGORY</th>
                <th style="text-align: center;">TATA</th>
                <th style="text-align: center;">${oemModelName}</th>
              </tr>
            </thead>
            <tbody>
              ${advRowsHtml}
            </tbody>
          </table>

          ${oemAdvantages.length > 0 ? `
            <div class="section-title" style="color: #dc2626;">OBJECTION HANDLING PLAYBOOK (${oemAdvantages.length} OEM Gaps)</div>
            <table class="table-container gap-table">
              <thead>
                <tr>
                  <th>COMPETITOR FEATURE</th>
                  <th>CATEGORY</th>
                  <th>DEALER COUNTER-STRATEGY</th>
                </tr>
              </thead>
              <tbody>
                ${gapRowsHtml}
              </tbody>
            </table>
          ` : ''}

          <div class="footer">
            <span>SPIRO Automotive Intelligence &bull; Confidential Dealership Reference</span>
            <span>Generated on ${today}</span>
          </div>
        </body>
        </html>
      `;

      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.focus();
          printWindow.print();
        }
      } else {
        try {
          const { uri } = await Print.printToFileAsync({ html });
          const isAvail = await Sharing.isAvailableAsync();
          if (isAvail) {
            await Sharing.shareAsync(uri, {
              mimeType: 'application/pdf',
              dialogTitle: `Battle Card - ${tataModelName} vs ${oemModelName}`,
              UTI: 'com.adobe.pdf'
            });
          } else {
            await Print.printAsync({ html });
          }
        } catch {
          // Native printing dialog fallback
          await Print.printAsync({ html });
        }
      }
    } catch (e: any) {
      Alert.alert("Export Error", e.message || "Failed to generate Battle-Card PDF");
    } finally {
      setExporting(false);
    }
  };

  // Export to Excel (CSV)
  const handleExportCSV = async () => {
    if (!result || !result.scorecard || !result.feature_table) return;
    try {
      const headers = ['Category', 'Feature', ...result.scorecard.map(s => `${s.oem} ${s.model} (${s.variant})`)];
      const rows = result.feature_table.map(row => {
        const vals = row.values.map(v => {
          const raw = getRawValue(v);
          if (raw) return `"${raw.replace(/"/g, '""')}"`;
          return isFeatureTruthy(v) ? '"Yes"' : '"No"';
        });
        return [`"${row.category}"`, `"${row.feature}"`, ...vals].join(',');
      });

      const csvContent = '\uFEFF' + [headers.map(h => `"${h}"`).join(','), ...rows].join('\n');
      const safeTata = (tataModel || 'Tata').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeOem = (r1Model || 'OEM').replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `Comparison_${safeTata}_vs_${safeOem}.csv`;

      if (Platform.OS === 'web') {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        const targetDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (targetDir) {
          const fileUri = `${targetDir}${fileName}`;
          await FileSystem.writeAsStringAsync(fileUri, csvContent, {
            encoding: FileSystem.EncodingType ? FileSystem.EncodingType.UTF8 : 'utf8'
          });
          const isAvail = await Sharing.isAvailableAsync();
          if (isAvail) {
            await Sharing.shareAsync(fileUri, {
              mimeType: 'text/csv',
              dialogTitle: `Export Comparison - ${safeTata} vs ${safeOem}`,
              UTI: 'public.comma-separated-values-text'
            });
          } else {
            Alert.alert("Export Saved", `File saved at:\n${fileUri}`);
          }
        } else {
          await Share.share({ title: fileName, message: csvContent });
        }
      }
    } catch (e: any) {
      try {
        await Share.share({
          title: `Comparison_${tataModel}_vs_${r1Model}.csv`,
          message: "Comparison Data exported from SPIRO BI"
        });
      } catch {
        Alert.alert("Export Error", e.message || "Failed to export CSV");
      }
    }
  };

  const renderPickerModal = (
    title: string,
    items: string[],
    onSelect: (v: string) => void,
    selectedValue: string,
    isLoading: boolean = false
  ) => {
    const filteredItems = items
      .filter(i => i.toLowerCase().includes(pickerSearch.toLowerCase()))
      .slice()
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

    return (
      <Modal visible={true} transparent animationType="slide" onRequestClose={() => setModalType("")}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-3xl p-4 max-h-[75%]">
            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center" style={{ gap: 8.0 }}>
                <Text className="text-base font-bold text-gray-800">{title}</Text>
                {isLoading && <ActivityIndicator color="#2563eb" size="small" />}
              </View>
              <TouchableOpacity onPress={() => setModalType("")} className="p-1">
                <X color="#374151" size={20} />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2.5 mb-3">
              <Search color="#9ca3af" size={16} />
              <TextInput
                className="flex-1 ml-2 text-sm text-gray-700"
                placeholder="Search option..."
                value={pickerSearch}
                onChangeText={setPickerSearch}
              />
              {pickerSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPickerSearch("")}>
                  <X color="#9ca3af" size={14} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView>
              {isLoading ? (
                <View className="py-12 items-center justify-center">
                  <ActivityIndicator color="#2563eb" size="large" />
                  <Text className="text-slate-500 text-xs font-semibold mt-3">
                    Loading options from live database...
                  </Text>
                </View>
              ) : filteredItems.length > 0 ? (
                filteredItems.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => { onSelect(item); setModalType(""); setPickerSearch(""); }}
                    className={`py-3.5 px-3 border-b border-gray-100 flex-row justify-between items-center ${selectedValue === item ? 'bg-blue-50 rounded-lg' : ''}`}
                  >
                    <Text className={`text-sm ${selectedValue === item ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{item}</Text>
                    {selectedValue === item && <Check color="#2563eb" size={16} />}
                  </TouchableOpacity>
                ))
              ) : (
                <View className="py-12 items-center justify-center">
                  <Text className="text-slate-500 text-xs font-semibold">
                    No options found.
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  const SelectorField = ({
    label,
    value,
    placeholder,
    onPress,
    disabled = false,
    disabledHint,
    loading = false
  }: {
    label: string;
    value: string;
    placeholder?: string;
    onPress: () => void;
    disabled?: boolean;
    disabledHint?: string;
    loading?: boolean;
  }) => {
    const handlePress = () => {
      if (loading) return;
      if (disabled) {
        if (disabledHint) {
          Alert.alert("Selection Required", disabledHint);
        }
        return;
      }
      onPress();
    };

    return (
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.7}
        className={`px-3 py-2 rounded-xl border flex-row items-center justify-between ${
          loading
            ? 'bg-blue-50/70 border-blue-300'
            : disabled
            ? 'bg-slate-50 border-slate-200'
            : value
            ? 'bg-blue-50/50 border-blue-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <View className="flex-1 mr-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
              {label}
            </Text>
            {loading && (
              <Text className="text-[8px] font-bold text-blue-600 uppercase tracking-wider">
                Loading...
              </Text>
            )}
          </View>
          <Text
            className={`text-xs font-bold leading-tight ${
              loading
                ? 'text-blue-600'
                : value
                ? 'text-slate-900'
                : disabled
                ? 'text-slate-400 font-medium'
                : 'text-slate-500'
            }`}
            numberOfLines={1}
          >
            {loading
              ? `Loading ${label.toLowerCase()}...`
              : value || placeholder || (disabled ? `Select ${label === "Variant" ? "Model" : "Brand"} first` : `Select ${label}`)}
          </Text>
        </View>
        {loading ? (
          <ActivityIndicator color="#2563eb" size={13} />
        ) : (
          <ChevronDown color={disabled ? '#94a3b8' : '#64748b'} size={14} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-50"
      contentContainerStyle={{ paddingBottom: 20 }}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled={true}
    >
      {/* Dealer Header Banner with Car Logo */}
      <View className="bg-white px-4 pt-3 pb-2.5 border-b border-slate-200">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center" style={{ gap: 8.0 }}>
            <View className="w-8 h-8 rounded-xl bg-blue-600 items-center justify-center shadow-sm">
              <Car color="#ffffff" size={18} />
            </View>
            <View>
              <Text className="text-base font-extrabold text-slate-800 leading-tight">Model to Model Comparison</Text>
              <Text className="text-[11px] font-semibold text-blue-600">Dealership Battlecard & Counter-Pitch</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Model Selector Cards (Compact High-Efficiency Grid) */}
      <View className="px-3 pt-2.5">
        {/* TATA MOTORS SELECTION */}
        <View className="bg-white rounded-2xl p-3 mb-2 border border-blue-200" style={{ elevation: 1 }}>
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center" style={{ gap: 6.0 }}>
              <View className="px-2 py-0.5 bg-blue-600 rounded-md">
                <Text className="text-[10px] font-extrabold text-white tracking-wide">TATA</Text>
              </View>
              <Text className="text-xs font-bold text-slate-800">Your Tata Model</Text>
            </View>
            {tataModel ? (
              <View className="bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                <Text className="text-[10px] font-bold text-blue-700" numberOfLines={1}>{tataModel}</Text>
              </View>
            ) : null}
          </View>
          <View className="flex-row" style={{ gap: 8.0 }}>
            <View className="flex-1">
              <SelectorField
                label="Model"
                value={tataModel}
                loading={initialLoading}
                placeholder="Select Tata Model"
                onPress={() => { setPickerSearch(""); setModalType("tata-model"); }}
              />
            </View>
            <View className="flex-1">
              <SelectorField
                label="Variant"
                value={tataVariant}
                loading={tataVariantsLoading}
                disabled={!tataModel}
                disabledHint="Please select a Tata Model first to view variants."
                placeholder="Select Variant"
                onPress={() => { setPickerSearch(""); setModalType("tata-variant"); }}
              />
            </View>
          </View>
        </View>

        {/* OEM 1 SELECTION */}
        <View className="bg-white rounded-2xl p-3 mb-2 border border-slate-200" style={{ elevation: 1 }}>
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center" style={{ gap: 6.0 }}>
              <View className="px-2 py-0.5 bg-slate-700 rounded-md">
                <Text className="text-[10px] font-extrabold text-white tracking-wide">OEM 1</Text>
              </View>
              <Text className="text-xs font-bold text-slate-800">Competitor 1 (Required)</Text>
            </View>
            {r1Oem && r1Model ? (
              <View className="bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                <Text className="text-[10px] font-bold text-slate-700" numberOfLines={1}>{r1Oem} • {r1Model}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ gap: 6.0 }}>
            <SelectorField
              label="OEM Brand"
              value={r1Oem}
              loading={initialLoading}
              onPress={() => { setPickerSearch(""); setModalType("r1-oem"); }}
              placeholder="Select OEM Brand"
            />
            <View className="flex-row" style={{ gap: 8.0 }}>
              <View className="flex-1">
                <SelectorField
                  label="Model"
                  value={r1Model}
                  loading={r1ModelsLoading}
                  disabled={!r1Oem}
                  disabledHint="Please select an OEM Brand first to view its models."
                  placeholder="Select Model"
                  onPress={() => { setPickerSearch(""); setModalType("r1-model"); }}
                />
              </View>
              <View className="flex-1">
                <SelectorField
                  label="Variant"
                  value={r1Variant}
                  loading={r1VariantsLoading}
                  disabled={!r1Model}
                  disabledHint="Please select an OEM Model first to view its variants."
                  placeholder="Select Variant"
                  onPress={() => { setPickerSearch(""); setModalType("r1-variant"); }}
                />
              </View>
            </View>
          </View>
        </View>

        {/* OEM 2 SELECTION (OPTIONAL) */}
        <View className="bg-white rounded-2xl p-3 mb-2.5 border border-slate-200" style={{ elevation: 1 }}>
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center" style={{ gap: 6.0 }}>
              <View className="px-2 py-0.5 bg-amber-500 rounded-md">
                <Text className="text-[10px] font-extrabold text-white tracking-wide">OEM 2</Text>
              </View>
              <Text className="text-xs font-bold text-slate-800">Competitor 2 (Optional)</Text>
            </View>
            {r2Oem ? (
              <TouchableOpacity onPress={() => { setR2Oem(""); setR2Model(""); setR2Variant(""); setR2Models([]); setR2Variants([]); }}>
                <Text className="text-[11px] font-bold text-red-500">Clear</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={{ gap: 6.0 }}>
            <SelectorField
              label="OEM Brand"
              value={r2Oem}
              loading={initialLoading}
              onPress={() => { setPickerSearch(""); setModalType("r2-oem"); }}
              placeholder="Select OEM Brand (Optional)"
            />
            {r2Oem ? (
              <View className="flex-row" style={{ gap: 8.0 }}>
                <View className="flex-1">
                  <SelectorField
                    label="Model"
                    value={r2Model}
                    loading={r2ModelsLoading}
                    disabled={!r2Oem}
                    disabledHint="Please select OEM 2 Brand first."
                    placeholder="Select Model"
                    onPress={() => { setPickerSearch(""); setModalType("r2-model"); }}
                  />
                </View>
                <View className="flex-1">
                  <SelectorField
                    label="Variant"
                    value={r2Variant}
                    loading={r2VariantsLoading}
                    disabled={!r2Model}
                    disabledHint="Please select OEM 2 Model first."
                    placeholder="Select Variant"
                    onPress={() => { setPickerSearch(""); setModalType("r2-variant"); }}
                  />
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* COMPARE BUTTON */}
        <TouchableOpacity
          onPress={handleCompare}
          disabled={loading || !isReady}
          className={`flex-row items-center justify-center py-3 rounded-2xl shadow-sm ${loading || !isReady ? 'bg-blue-300' : 'bg-blue-600'}`}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Search color="#fff" size={16} />
          )}
          <Text className="text-white font-extrabold text-sm ml-2">
            {loading ? "Analyzing Battlecard..." : "Launch Comparison & Pitch"}
          </Text>
        </TouchableOpacity>

        {error ? (
          <View className="mt-2.5 p-3 bg-red-50 rounded-xl border border-red-200 flex-row items-center" style={{ gap: 8.0 }}>
            <AlertCircle color="#dc2626" size={16} />
            <Text className="text-red-600 text-xs font-medium flex-1">{error}</Text>
          </View>
        ) : null}
      </View>

      {/* RESULTS SECTION */}
      {result && !loading && (
        <View className="mt-4 px-3">
          {/* Action Toolbar for Dealers: PDF, Excel, WhatsApp Pitch */}
          <View className="bg-white p-3 rounded-2xl border border-slate-200 mb-3" style={{ elevation: 1 }}>
            <Text className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Showroom Actions</Text>
            <View className="flex-row flex-wrap" style={{ gap: 8.0 }}>
              <TouchableOpacity
                onPress={handleGeneratePDF}
                disabled={exporting}
                className="flex-1 min-w-[140px] flex-row items-center justify-center py-2.5 px-3 bg-blue-600 rounded-xl"
              >
                {exporting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Download color="#ffffff" size={15} />
                )}
                <Text className="text-white font-bold text-xs ml-1.5">Battle-Card (PDF)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleExportCSV}
                className="flex-1 min-w-[140px] flex-row items-center justify-center py-2.5 px-3 bg-emerald-700 rounded-xl"
              >
                <FileSpreadsheet color="#ffffff" size={15} />
                <Text className="text-white font-bold text-xs ml-1.5">Export Excel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCopyPitch}
                className="w-full flex-row items-center justify-center py-2 px-3 bg-amber-50 rounded-xl border border-amber-200"
              >
                <Share2 color="#b45309" size={14} />
                <Text className="text-amber-800 font-bold text-xs ml-1.5">
                  {copySuccess ? "Copied! Ready to WhatsApp" : "Share WhatsApp Pitch with Customer"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* OEM TOGGLE TABS (FOR NARROW MOBILE SCREENS) */}
          {result.scorecard.length > 2 && (
            <View className="flex-row bg-slate-200 p-1 rounded-xl mb-3">
              <TouchableOpacity
                onPress={() => setActiveOemTab(1)}
                className={`flex-1 py-2 items-center rounded-lg ${activeOemTab === 1 ? 'bg-white' : 'bg-transparent'}`}
              >
                <Text className={`text-xs font-bold ${activeOemTab === 1 ? 'text-blue-600' : 'text-slate-600'}`}>
                  Tata vs {result.scorecard[1].model.replace('TATA ', '')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveOemTab(2)}
                className={`flex-1 py-2 items-center rounded-lg ${activeOemTab === 2 ? 'bg-white' : 'bg-transparent'}`}
              >
                <Text className={`text-xs font-bold ${activeOemTab === 2 ? 'text-blue-600' : 'text-slate-600'}`}>
                  Tata vs {result.scorecard[2].model.replace('TATA ', '')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveOemTab(0)}
                className={`px-3 py-2 items-center rounded-lg ${activeOemTab === 0 ? 'bg-white' : 'bg-transparent'}`}
              >
                <Text className={`text-xs font-bold ${activeOemTab === 0 ? 'text-blue-600' : 'text-slate-600'}`}>
                  All Matrix
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* DEALER SCORECARD CARDS */}
          <View className="flex-row mb-3" style={{ gap: 8.0 }}>
            {/* Tata Card */}
            {result.scorecard.slice(0, 1).map((sc, i) => (
              <View key={i} className="flex-1 bg-blue-600 rounded-2xl p-3.5" style={{ elevation: 2 }}>
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="text-[10px] font-extrabold text-blue-200 uppercase tracking-wider">TATA MOTORS</Text>
                  <View className="bg-blue-500 px-2 py-0.5 rounded-full">
                    <Text className="text-[10px] font-bold text-white">Score {sc.overall}</Text>
                  </View>
                </View>
                <Text className="text-white text-base font-extrabold leading-tight" numberOfLines={1}>{sc.model.replace('TATA ', '')}</Text>
                <Text className="text-blue-100 text-xs font-medium mb-2" numberOfLines={1}>{sc.variant}</Text>

                <View className="bg-blue-700/60 p-2 rounded-xl flex-row justify-between items-center">
                  <View>
                    <Text className="text-[9px] text-blue-200 uppercase">Ex-Showroom</Text>
                    <Text className="text-white font-extrabold text-sm">{sc.price_lakh ? `₹${sc.price_lakh}L` : 'N/A'}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[9px] text-blue-200 uppercase">Features</Text>
                    <Text className="text-white font-extrabold text-sm">{sc.feature_count}</Text>
                  </View>
                </View>
              </View>
            ))}

            {/* Target OEM Card */}
            {result.scorecard.slice(activeOemTab === 2 && result.scorecard.length > 2 ? 2 : 1, (activeOemTab === 2 && result.scorecard.length > 2 ? 2 : 1) + 1).map((sc, i) => {
              const tataSc = result.scorecard[0];
              const pTata = Number(tataSc?.price_lakh);
              const pSc = Number(sc?.price_lakh);
              const priceDiff = !isNaN(pTata) && !isNaN(pSc) ? (pTata - pSc).toFixed(2) : null;
              return (
                <View key={i} className="flex-1 bg-white rounded-2xl p-3.5 border border-slate-200" style={{ elevation: 1 }}>
                  <View className="flex-row justify-between items-center mb-1">
                    <Text className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">{sc.oem}</Text>
                    <View className="bg-slate-100 px-2 py-0.5 rounded-full">
                      <Text className="text-[10px] font-bold text-slate-700">Score {sc.overall}</Text>
                    </View>
                  </View>
                  <Text className="text-slate-800 text-base font-extrabold leading-tight" numberOfLines={1}>{sc.model}</Text>
                  <Text className="text-slate-500 text-xs font-medium mb-2" numberOfLines={1}>{sc.variant}</Text>

                  <View className="bg-slate-50 p-2 rounded-xl flex-row justify-between items-center border border-slate-100">
                    <View>
                      <Text className="text-[9px] text-slate-400 uppercase">Ex-Showroom</Text>
                      <Text className="text-slate-800 font-extrabold text-sm">{sc.price_lakh ? `₹${sc.price_lakh}L` : 'N/A'}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[9px] text-slate-400 uppercase">Features</Text>
                      <Text className="text-slate-800 font-extrabold text-sm">{sc.feature_count}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          {/* COMBINED DEALER INSIGHTS CARD: WHY BUY TATA & OBJECTION HANDLING */}
          <DealerInsightsCard
            tataAdvantages={tataAdvantages}
            oemAdvantages={oemAdvantages}
            filterMode={filterMode}
            setFilterMode={setFilterMode}
          />

          {/* FILTER CONTROLS & LIVE SEARCH BAR */}
          <View className="bg-white p-3 rounded-2xl border border-slate-200 mb-3" style={{ elevation: 1 }}>
            {/* Live Search */}
            <View className="flex-row items-center bg-slate-100 rounded-xl px-3 py-2 mb-2.5">
              <Search color="#94a3b8" size={15} />
              <TextInput
                className="flex-1 ml-2 text-xs text-slate-800"
                placeholder="Search feature (e.g. Sunroof, ADAS, Camera)..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <X color="#94a3b8" size={14} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick Pills */}
            <View className="flex-row flex-wrap" style={{ gap: 6.0 }}>
              <TouchableOpacity
                onPress={() => setFilterMode("all")}
                className={`px-3 py-1.5 rounded-full border ${filterMode === "all" ? 'bg-slate-800 border-slate-800' : 'bg-slate-50 border-slate-200'}`}
              >
                <Text className={`text-[11px] font-bold ${filterMode === "all" ? 'text-white' : 'text-slate-700'}`}>All Features</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setFilterMode(filterMode === "diff" ? "all" : "diff")}
                className={`px-3 py-1.5 rounded-full border ${filterMode === "diff" ? 'bg-blue-600 border-blue-600' : 'bg-slate-50 border-slate-200'}`}
              >
                <Text className={`text-[11px] font-bold ${filterMode === "diff" ? 'text-white' : 'text-slate-700'}`}>Show Diffs Only</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => { setPickerSearch(""); setModalType("category"); }}
                className="flex-row items-center px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50"
                style={{ gap: 4.0 }}
              >
                <Filter color="#475569" size={12} />
                <Text className="text-[11px] font-bold text-slate-700">
                  Categories ({selectedCategories.length === allCategories.length ? 'All' : selectedCategories.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* COMPARISON MATRIX / TABLE */}
          <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-4" style={{ elevation: 2 }}>
            <View className="p-3 bg-slate-100 border-b border-slate-200 flex-row justify-between items-center">
              <Text className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Feature Comparison ({filteredTable.length} features)
              </Text>
              <Text className="text-[11px] text-slate-500 font-semibold">
                {activeOemTab === 0 ? "Matrix View" : "1-on-1 Battle View"}
              </Text>
            </View>

            {/* If 1-on-1 Battle View: Clean 2-column view that fits mobile screens perfectly */}
            {activeOemTab !== 0 ? (
              <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 560 }}>
                {filteredTable.reduce((acc: React.ReactElement[], row, idx, arr) => {
                  const prevCat = idx > 0 ? arr[idx - 1].category : null;
                  const catColor = DIM_COLORS[row.category] || '#475569';
                  if (row.category !== prevCat) {
                    acc.push(
                      <View key={`cat-${idx}`} className="px-3 py-1.5 border-b border-slate-200" style={{ backgroundColor: getCatColorRgba(row.category, 0.08), borderLeftWidth: 3, borderLeftColor: catColor }}>
                        <Text className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: catColor }}>
                          {row.category}
                        </Text>
                      </View>
                    );
                  }

                  const targetOemIdx = (activeOemTab === 2 && result.scorecard.length > 2) ? 2 : 1;
                  const cmp = compareFeatureCells(row.feature, row.category, row.values[0], row.values[targetOemIdx]);
                  const isTataAdv = cmp > 0;
                  const isOemAdv = cmp < 0;

                  const tataRaw = getRawValue(row.values[0]);
                  const oemRaw = getRawValue(row.values[targetOemIdx]);
                  const isSpecRow = isTextSpec(tataRaw) || isTextSpec(oemRaw);

                  if (isSpecRow) {
                    // ADAPTIVE SPEC ROW: Complete side-by-side details with NO TRIMMING on small mobile screens
                    acc.push(
                      <TouchableOpacity
                        key={`row-${idx}`}
                        activeOpacity={0.75}
                        onPress={() => setInspectRow(row)}
                        style={{
                          borderBottomWidth: 1,
                          borderBottomColor: '#f1f5f9',
                          paddingVertical: 10,
                          paddingHorizontal: 12,
                          backgroundColor: isTataAdv ? '#f0fdf4' : isOemAdv ? '#fffbeb' : '#ffffff'
                        }}
                      >
                        {/* Header: Feature Name + Advantage Badge + Info Pill */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }}>{row.feature}</Text>
                            {isTataAdv && (
                              <View style={{ marginLeft: 6, backgroundColor: '#dcfce7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999 }}>
                                <Text style={{ fontSize: 9, fontWeight: '800', color: '#15803d' }}>Tata Advantage</Text>
                              </View>
                            )}
                            {isOemAdv && (
                              <View style={{ marginLeft: 6, backgroundColor: '#fef3c7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999 }}>
                                <Text style={{ fontSize: 9, fontWeight: '800', color: '#b45309' }}>OEM Advantage</Text>
                              </View>
                            )}
                          </View>
                          <Info color="#94a3b8" size={13} />
                        </View>

                        {/* Side-by-side spec comparison boxes - Full text wrapped naturally, zero trimming! */}
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={{ flex: 1, backgroundColor: '#eff6ff', padding: 8, borderRadius: 10, borderWidth: 1, borderColor: '#dbeafe' }}>
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#2563eb', textTransform: 'uppercase', marginBottom: 2 }}>
                              {result.scorecard[0].model.replace('TATA ', '')}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#1e3a8a', lineHeight: 15 }}>
                              {tataRaw || "Not Specified"}
                            </Text>
                          </View>

                          <View style={{ flex: 1, backgroundColor: '#f8fafc', padding: 8, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' }}>
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>
                              {result.scorecard[targetOemIdx].model.replace('TATA ', '')}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#334155', lineHeight: 15 }}>
                              {oemRaw || "Not Specified"}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  } else {
                    // COMPACT BOOLEAN ROW: 1-line check/cross layout
                    acc.push(
                      <TouchableOpacity
                        key={`row-${idx}`}
                        activeOpacity={0.75}
                        onPress={() => setInspectRow(row)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          borderBottomWidth: 1,
                          borderBottomColor: '#f1f5f9',
                          paddingVertical: 9,
                          paddingHorizontal: 12,
                          backgroundColor: isTataAdv ? '#f0fdf4' : isOemAdv ? '#fffbeb' : '#ffffff'
                        }}
                      >
                        {/* Feature Name */}
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#1e293b', lineHeight: 16 }}>{row.feature}</Text>
                          {isTataAdv && (
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#16a34a', marginTop: 2 }}>Tata Advantage</Text>
                          )}
                          {isOemAdv && (
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#ea580c', marginTop: 2 }}>OEM Advantage</Text>
                          )}
                        </View>

                        {/* Tata Value */}
                        <View style={{ width: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eff6ff', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 8, marginRight: 6 }}>
                          {isFeatureTruthy(row.values[0]) ? (
                            <CheckCircle color="#16a34a" size={16} />
                          ) : (
                            <XCircle color="#dc2626" size={16} />
                          )}
                        </View>

                        {/* OEM Value */}
                        <View style={{ width: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 8 }}>
                          {isFeatureTruthy(row.values[targetOemIdx]) ? (
                            <CheckCircle color="#16a34a" size={16} />
                          ) : (
                            <XCircle color="#dc2626" size={16} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  }
                  return acc;
                }, [])}

                {/* END OF TABLE FOOTER */}
                <View style={{ paddingVertical: 12, paddingHorizontal: 16, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: '#e2e8f0' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck color="#2563eb" size={14} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569' }}>
                      Total {filteredTable.length} Features Compared • End of Comparison
                    </Text>
                  </View>
                </View>
              </ScrollView>
            ) : (
              /* All Matrix View: Horizontal scroll for 3+ cars with widened columns & zero clipping */
              <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false}>
                <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 560 }}>
                  <View>
                    {/* Header */}
                    <View style={{ flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: '#e2e8f0', backgroundColor: '#f1f5f9' }}>
                      <View style={{ width: 140, paddingHorizontal: 12, paddingVertical: 8, borderRightWidth: 1, borderRightColor: '#e2e8f0', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>Feature</Text>
                      </View>
                      {result.scorecard.map((sc, i) => (
                        <View key={i} style={{ width: 135, paddingHorizontal: 8, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: '#e2e8f0', backgroundColor: i === 0 ? '#eff6ff' : 'transparent' }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', color: i === 0 ? '#1d4ed8' : '#475569' }} numberOfLines={1}>
                            {i === 0 ? 'TATA' : sc.oem}
                          </Text>
                          <Text style={{ fontSize: 9, fontWeight: '700', textAlign: 'center', color: '#334155' }} numberOfLines={1}>
                            {sc.model.replace('TATA ', '')}
                          </Text>
                          <Text style={{ fontSize: 8, textAlign: 'center', color: '#64748b' }} numberOfLines={1}>{sc.variant}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Rows */}
                    {filteredTable.reduce((acc: React.ReactElement[], row, idx, arr) => {
                      const prevCat = idx > 0 ? arr[idx - 1].category : null;
                      const catColor = DIM_COLORS[row.category] || '#475569';
                      if (row.category !== prevCat) {
                        acc.push(
                          <View key={`cat-${idx}`} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', backgroundColor: getCatColorRgba(row.category, 0.08), borderLeftWidth: 3, borderLeftColor: catColor }}>
                            <View style={{ minWidth: 140 + result.scorecard.length * 135, paddingHorizontal: 12, paddingVertical: 6 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, color: catColor }}>{row.category}</Text>
                            </View>
                          </View>
                        );
                      }

                      acc.push(
                        <TouchableOpacity
                          key={`row-${idx}`}
                          activeOpacity={0.8}
                          onPress={() => setInspectRow(row)}
                          style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', alignItems: 'center' }}
                        >
                          <View style={{ width: 140, paddingHorizontal: 10, paddingVertical: 8, borderRightWidth: 1, borderRightColor: '#f1f5f9', justifyContent: 'center' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#1e293b', lineHeight: 15 }}>{row.feature}</Text>
                          </View>
                          {row.values.map((v, vi) => {
                            const raw = getRawValue(v);
                            const hasF = isFeatureTruthy(v);
                            const isSpec = isTextSpec(raw);
                            return (
                              <View key={vi} style={{ width: 135, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRightWidth: 1, borderRightColor: '#f1f5f9', backgroundColor: vi === 0 ? 'rgba(239, 246, 255, 0.6)' : 'transparent' }}>
                                {isSpec ? (
                                  <Text style={{ fontSize: 10, fontWeight: '700', color: vi === 0 ? '#1e3a8a' : '#334155', textAlign: 'center', lineHeight: 14 }}>
                                    {raw}
                                  </Text>
                                ) : hasF ? (
                                  <CheckCircle color="#16a34a" size={15} />
                                ) : (
                                  <XCircle color="#dc2626" size={15} />
                                )}
                              </View>
                            );
                          })}
                        </TouchableOpacity>
                      );
                      return acc;
                    }, [])}

                    {/* END OF TABLE FOOTER */}
                    <View style={{ minWidth: 140 + result.scorecard.length * 135, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: '#e2e8f0' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ShieldCheck color="#2563eb" size={14} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569' }}>
                          Total {filteredTable.length} Features Compared • End of Comparison
                        </Text>
                      </View>
                    </View>
                  </View>
                </ScrollView>
              </ScrollView>
            )}
          </View>
        </View>
      )}

      {/* MODAL PICKERS */}
      {modalType === "tata-model" && renderPickerModal("Select Tata Model", tataModels, onTataModelSelect, tataModel, initialLoading)}
      {modalType === "tata-variant" && renderPickerModal("Select Tata Variant", tataVariants, (v) => setTataVariant(v), tataVariant, tataVariantsLoading)}
      {modalType === "r1-oem" && renderPickerModal("Select OEM 1 Brand", oems, onR1OemSelect, r1Oem, initialLoading)}
      {modalType === "r1-model" && renderPickerModal("Select OEM 1 Model", r1Models, onR1ModelSelect, r1Model, r1ModelsLoading)}
      {modalType === "r1-variant" && renderPickerModal("Select OEM 1 Variant", r1Variants, (v) => setR1Variant(v), r1Variant, r1VariantsLoading)}
      {modalType === "r2-oem" && renderPickerModal("Select OEM 2 Brand", oems, onR2OemSelect, r2Oem, initialLoading)}
      {modalType === "r2-model" && renderPickerModal("Select OEM 2 Model", r2Models, onR2ModelSelect, r2Model, r2ModelsLoading)}
      {modalType === "r2-variant" && renderPickerModal("Select OEM 2 Variant", r2Variants, (v) => setR2Variant(v), r2Variant, r2VariantsLoading)}

      {/* Category Filter Modal */}
      {modalType === "category" && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-3xl p-4 max-h-[75%]">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-bold text-gray-800">Filter by Category</Text>
                <TouchableOpacity onPress={() => setModalType("")}><X color="#374151" size={20} /></TouchableOpacity>
              </View>
              <View className="flex-row mb-3" style={{ gap: 8.0 }}>
                <TouchableOpacity className="flex-1 py-2 bg-slate-100 rounded-xl items-center" onPress={() => setSelectedCategories(allCategories)}>
                  <Text className="text-xs font-bold text-slate-700">Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-1 py-2 bg-slate-100 rounded-xl items-center" onPress={() => setSelectedCategories([])}>
                  <Text className="text-xs font-bold text-slate-700">Deselect All</Text>
                </TouchableOpacity>
              </View>
              <ScrollView>
                {allCategories.map(cat => {
                  const isChecked = selectedCategories.includes(cat);
                  const catColor = DIM_COLORS[cat] || '#374151';
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setSelectedCategories(prev => isChecked ? prev.filter(c => c !== cat) : [...prev, cat])}
                      className="flex-row items-center py-2.5 border-b border-gray-100"
                      style={{ gap: 10.0 }}
                    >
                      <View className={`w-5 h-5 rounded-md border items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                        {isChecked && <Check color="#fff" size={13} />}
                      </View>
                      <View className="w-2.5 h-5 rounded-sm" style={{ backgroundColor: catColor }} />
                      <Text className="text-sm font-semibold" style={{ color: catColor }}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                className="mt-3 py-3 rounded-2xl items-center bg-blue-600"
                onPress={() => {
                  const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                  setVisibleFeatures(feats);
                  setVisibleCategories([...selectedCategories]);
                  setModalType("");
                }}
              >
                <Text className="text-white font-bold text-sm">Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
      {/* Feature Deep-Dive Inspector Modal (Shows 100% full unclipped specs for all cars on mobile) */}
      {inspectRow && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setInspectRow(null)}>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <View style={{ backgroundColor: '#ffffff', borderRadius: 24, width: '100%', maxHeight: '85%', overflow: 'hidden', elevation: 5 }}>
              {/* Header */}
              <View style={{ padding: 16, backgroundColor: '#0f172a', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: DIM_COLORS[inspectRow.category] || '#3b82f6' }}>
                      <Text style={{ fontSize: 9, fontWeight: '800', color: '#ffffff', textTransform: 'uppercase' }}>{inspectRow.category}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#ffffff' }}>{inspectRow.feature}</Text>
                </View>
                <TouchableOpacity onPress={() => setInspectRow(null)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#1e293b', alignItems: 'center', justifyContent: 'center' }}>
                  <X color="#ffffff" size={18} />
                </TouchableOpacity>
              </View>

              {/* Body */}
              <ScrollView style={{ padding: 16 }} bounces={false}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>
                  Detailed Vehicle Specifications
                </Text>

                <View style={{ gap: 10 }}>
                  {result?.scorecard.map((sc, i) => {
                    const v = inspectRow.values[i];
                    const raw = getRawValue(v);
                    const truthy = isFeatureTruthy(v);
                    const isTata = i === 0;

                    return (
                      <View
                        key={i}
                        style={{
                          padding: 12,
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: isTata ? '#bfdbfe' : '#e2e8f0',
                          backgroundColor: isTata ? '#eff6ff' : '#f8fafc'
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', color: isTata ? '#1d4ed8' : '#64748b' }}>
                              {isTata ? 'TATA MOTORS' : sc.oem}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#1e293b', marginLeft: 6 }} numberOfLines={1}>
                              • {sc.model.replace('TATA ', '')} ({sc.variant})
                            </Text>
                          </View>
                          {sc.price_lakh && (
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>₹{sc.price_lakh}L</Text>
                          )}
                        </View>

                        <View style={{ marginTop: 2 }}>
                          {raw && !['yes', 'no', 'true', 'false'].includes(raw.toLowerCase()) ? (
                            <Text style={{ fontSize: 13, fontWeight: '700', color: isTata ? '#1e3a8a' : '#1e293b', lineHeight: 18 }}>
                              {raw}
                            </Text>
                          ) : truthy ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <CheckCircle color="#16a34a" size={18} />
                              <Text style={{ marginLeft: 6, fontSize: 13, fontWeight: '700', color: '#15803d' }}>Available / Standard</Text>
                            </View>
                          ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <XCircle color="#dc2626" size={18} />
                              <Text style={{ marginLeft: 6, fontSize: 13, fontWeight: '700', color: '#b91c1c' }}>Not Available</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Footer Button */}
              <View style={{ padding: 12, backgroundColor: '#f1f5f9', borderTopWidth: 1, borderTopColor: '#e2e8f0' }}>
                <TouchableOpacity
                  onPress={() => setInspectRow(null)}
                  style={{ paddingVertical: 12, backgroundColor: '#0f172a', borderRadius: 16, alignItems: 'center' }}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Close Details</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
}
