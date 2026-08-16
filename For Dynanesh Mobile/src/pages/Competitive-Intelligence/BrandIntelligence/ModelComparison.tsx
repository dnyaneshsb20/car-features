// @ts-nocheck
import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  TextInput, Modal, Platform
} from "react-native";
import axios from "axios";
import {
  Car, CheckCircle, XCircle, Search, ChevronDown, Info,
  Filter, X, BarChart2, TrendingUp
} from "lucide-react-native";

const BASE_URL: string = Platform.OS === "android" ? "http://192.168.31.4:8000" : "http://127.0.0.1:8000";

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
  values: (boolean | string | { hasFeature: boolean; rawValue?: any; sopType?: string; sopPrice?: number })[];
  winner_index: number | null;
}

interface CompareResult {
  scorecard: ScorecardItem[];
  feature_table: FeatureTableRow[];
  recommendation: { reason: string };
}

const getFeatureTruth = (v: any): boolean => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) return v.hasFeature;
  return !!v;
};

const getDisplayValue = (v: any): string => {
  if (typeof v === 'object' && v !== null && 'hasFeature' in v) {
    if (!v.hasFeature) return '';
    if (v.rawValue !== null && v.rawValue !== undefined) {
      const s = String(v.rawValue).trim();
      if (s && !['yes', 'no', 'true', 'false'].includes(s.toLowerCase())) return s;
    }
    return '';
  }
  if (typeof v === 'string' && !['yes', 'no', 'true', 'false', ''].includes(v.toLowerCase())) return v;
  return '';
};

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

  const [hideCommon, setHideCommon] = useState<boolean>(false);
  const [showAdvantages, setShowAdvantages] = useState<boolean>(false);
  const [showDisadvantages, setShowDisadvantages] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<CompareResult | null>(null);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [visibleCategories, setVisibleCategories] = useState<string[]>([]);
  const [visibleFeatures, setVisibleFeatures] = useState<string[]>([]);
  const [tempFeatures, setTempFeatures] = useState<string[]>([]);

  // Modals
  const [modalType, setModalType] = useState<"tata-model" | "tata-variant" | "r1-oem" | "r1-model" | "r1-variant" | "r2-oem" | "r2-model" | "r2-variant" | "category" | "features" | "">("");
  const [catSearch, setCatSearch] = useState<string>("");
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [pickerSearch, setPickerSearch] = useState<string>("");

  useEffect(() => {
    setTataModel(""); setTataVariant(""); setTataVariants([]);
    setR1Oem(""); setR1Model(""); setR1Variant("");
    setR2Oem(""); setR2Model(""); setR2Variant("");
    setResult(null);
    fetchInitialData();
  }, [vehicleType]);

  const fetchInitialData = async () => {
    try {
      const [oemRes, tataRes] = await Promise.all([
        axios.post(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: vehicleType }),
        axios.post(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: vehicleType }),
      ]);
      setOems(oemRes.data);
      setTataModels(tataRes.data);
    } catch { setError("Failed to load initial data"); }
  };

  const onTataModelSelect = async (model: string) => {
    setTataModel(model); setTataVariant(""); setTataVariants([]);
    if (!model) return;
    const res = await axios.post(`${BASE_URL}/tata-variant`, { module: 'market', action: 'variants', model, vehicle_type: vehicleType });
    setTataVariants(res.data);
  };

  const onR1OemSelect = async (oem: string) => {
    setR1Oem(oem); setR1Model(""); setR1Variant(""); setR1Models([]); setR1Variants([]);
    if (!oem) return;
    const res = await axios.post(`${BASE_URL}/oem-one-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    setR1Models(res.data);
  };

  const onR1ModelSelect = async (model: string) => {
    setR1Model(model); setR1Variant(""); setR1Variants([]);
    if (!model) return;
    const res = await axios.post(`${BASE_URL}/oem-one-variant`, { module: 'market', action: 'variants', oem: r1Oem, model, vehicle_type: vehicleType });
    setR1Variants(res.data);
  };

  const onR2OemSelect = async (oem: string) => {
    setR2Oem(oem); setR2Model(""); setR2Variant(""); setR2Models([]); setR2Variants([]);
    if (!oem) return;
    const res = await axios.post(`${BASE_URL}/oem-two-model`, { module: 'market', action: 'models', oem, vehicle_type: vehicleType });
    setR2Models(res.data);
  };

  const onR2ModelSelect = async (model: string) => {
    setR2Model(model); setR2Variant(""); setR2Variants([]);
    if (!model) return;
    const res = await axios.post(`${BASE_URL}/oem-two-variant`, { module: 'market', action: 'variants', oem: r2Oem, model, vehicle_type: vehicleType });
    setR2Variants(res.data);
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
      if (r2Oem && r2Model && r2Variant) { body.rival2_model = r2Model; body.rival2_variant = r2Variant; }
      const res = await axios.post(`${BASE_URL}/smart-model-to-model-analyzer`, body);
      setResult(res.data);
      const allFeats = res.data.feature_table.map((f: FeatureTableRow) => f.feature);
      const allCats = Array.from(new Set(res.data.feature_table.map((f: FeatureTableRow) => f.category))) as string[];
      setVisibleFeatures(allFeats); setTempFeatures(allFeats);
      setVisibleCategories(allCats); setSelectedCategories(allCats);
    } catch (e: any) {
      setError(e.response?.data?.error || e.message || "Comparison failed");
    } finally { setLoading(false); }
  };

  const isReady = tataModel && tataVariant && r1Model && r1Variant;

  const getFilteredTable = () => {
    if (!result) return [];
    let ft = [...result.feature_table].sort((a, b) => {
      const c = a.category.localeCompare(b.category);
      if (c !== 0) return c;
      return a.feature.localeCompare(b.feature);
    });
    const allowedFeats = new Set(visibleFeatures);
    const allowedCats = new Set(visibleCategories);
    ft = ft.filter(r => allowedFeats.has(r.feature) && allowedCats.has(r.category));
    if (hideCommon || showAdvantages || showDisadvantages) {
      ft = ft.filter(row => {
        const tataHas = getFeatureTruth(row.values[0]);
        const others = row.values.slice(1);
        const allOthersHave = others.length > 0 && others.every(v => getFeatureTruth(v));
        const allOthersLack = others.length > 0 && others.every(v => !getFeatureTruth(v));
        const allSame = row.values.every(v => getFeatureTruth(v) === getFeatureTruth(row.values[0]));
        if (showAdvantages && showDisadvantages) return !allSame;
        if (showAdvantages) return tataHas && allOthersLack;
        if (showDisadvantages) return !tataHas && allOthersHave;
        if (hideCommon) return !allSame;
        return true;
      });
    }
    return ft;
  };

  const allCategories = result ? Array.from(new Set(result.feature_table.map(r => r.category))).sort() as string[] : [];
  const categorizedFeatures: Record<string, string[]> = {};
  if (result) {
    result.feature_table.forEach(r => {
      if (!categorizedFeatures[r.category]) categorizedFeatures[r.category] = [];
      categorizedFeatures[r.category].push(r.feature);
    });
  }

  const renderPickerModal = (title: string, items: string[], onSelect: (v: string) => void, selectedValue: string) => (
    <Modal visible={true} transparent animationType="slide" onRequestClose={() => setModalType("")}>
      <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
        <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-base font-bold text-gray-800">{title}</Text>
            <TouchableOpacity onPress={() => setModalType("")}><X color="#374151" size={20} /></TouchableOpacity>
          </View>
          <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
            <Search color="#9ca3af" size={14} />
            <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={pickerSearch} onChangeText={setPickerSearch} />
          </View>
          <ScrollView>
            {items.filter(i => i.toLowerCase().includes(pickerSearch.toLowerCase())).map((item, idx) => (
              <TouchableOpacity key={idx} onPress={() => { onSelect(item); setModalType(""); setPickerSearch(""); }} className={`py-3 px-2 border-b border-gray-100 ${selectedValue === item ? 'bg-blue-50' : ''}`}>
                <Text className={`text-sm ${selectedValue === item ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const SelectorButton = ({ label, value, onPress, disabled = false }: { label: string; value: string; onPress: () => void; disabled?: boolean }) => (
    <TouchableOpacity onPress={onPress} disabled={disabled}
      className={`flex-row items-center justify-between px-3 py-2.5 rounded-lg border ${disabled ? 'bg-gray-50 border-gray-100' : 'bg-white border-gray-300'}`}>
      <View>
        <Text className="text-[10px] text-gray-500 uppercase font-semibold">{label}</Text>
        <Text className={`text-sm font-medium ${value ? 'text-gray-800' : 'text-gray-400'}`}>{value || `Select ${label}`}</Text>
      </View>
      <ChevronDown color={disabled ? '#d1d5db' : '#6b7280'} size={16} />
    </TouchableOpacity>
  );

  const filteredTable = getFilteredTable();

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center mx-4 mt-4 mb-3 pb-2 border-b-2 border-blue-600" style={{ gap: 8.0 }}>
        <BarChart2 color="#2563eb" size={22} />
        <Text className="text-xl text-gray-800 font-bold">Model Comparison</Text>
      </View>

      {/* Tata Section */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-3 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row items-center mb-3" style={{ gap: 8.0 }}>
          <View className="px-2 py-0.5 bg-blue-100 rounded-full">
            <Text className="text-xs font-bold text-blue-700">TATA</Text>
          </View>
          <Text className="text-sm font-semibold text-gray-700">Select Tata Model</Text>
        </View>
        <View className="" style={{ gap: 8.0 }}>
          <SelectorButton label="Model" value={tataModel} onPress={() => { setPickerSearch(""); setModalType("tata-model"); }} />
          <SelectorButton label="Variant" value={tataVariant} onPress={() => { setPickerSearch(""); setModalType("tata-variant"); }} disabled={!tataModel} />
        </View>
      </View>

      {/* Rival 1 Section */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-3 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row items-center mb-3" style={{ gap: 8.0 }}>
          <View className="px-2 py-0.5 bg-gray-100 rounded-full">
            <Text className="text-xs font-bold text-gray-600">RIVAL 1</Text>
          </View>
          <Text className="text-sm font-semibold text-gray-700">Select Rival 1</Text>
        </View>
        <View className="" style={{ gap: 8.0 }}>
          <SelectorButton label="Brand" value={r1Oem} onPress={() => { setPickerSearch(""); setModalType("r1-oem"); }} />
          <SelectorButton label="Model" value={r1Model} onPress={() => { setPickerSearch(""); setModalType("r1-model"); }} disabled={!r1Oem} />
          <SelectorButton label="Variant" value={r1Variant} onPress={() => { setPickerSearch(""); setModalType("r1-variant"); }} disabled={!r1Model} />
        </View>
      </View>

      {/* Rival 2 (Optional) */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-4 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row items-center mb-3" style={{ gap: 8.0 }}>
          <View className="px-2 py-0.5 bg-yellow-100 rounded-full">
            <Text className="text-xs font-bold text-yellow-700">RIVAL 2</Text>
          </View>
          <Text className="text-sm font-semibold text-gray-700">Optional</Text>
        </View>
        <View className="" style={{ gap: 8.0 }}>
          <SelectorButton label="Brand" value={r2Oem} onPress={() => { setPickerSearch(""); setModalType("r2-oem"); }} />
          <SelectorButton label="Model" value={r2Model} onPress={() => { setPickerSearch(""); setModalType("r2-model"); }} disabled={!r2Oem} />
          <SelectorButton label="Variant" value={r2Variant} onPress={() => { setPickerSearch(""); setModalType("r2-variant"); }} disabled={!r2Model} />
        </View>
      </View>

      {/* Compare Button */}
      <View className="mx-4 mb-4">
        <TouchableOpacity onPress={handleCompare} disabled={loading || !isReady}
          className={`flex-row items-center justify-center p-3.5 rounded-xl ${loading || !isReady ? 'bg-blue-300' : 'bg-blue-600'}`}>
          {loading ? <ActivityIndicator color="#fff" size="small" /> : <Search color="#fff" size={16} />}
          <Text className="text-white font-bold text-base ml-2">Compare Models</Text>
        </TouchableOpacity>
      </View>

      {error ? (
        <View className="mx-4 mb-4 p-3 bg-red-50 rounded-xl border border-red-200">
          <Text className="text-red-600 text-sm font-medium">{error}</Text>
        </View>
      ) : null}

      {loading && (
        <View className="py-10 items-center">
          <ActivityIndicator color="#2563eb" size="large" />
          <Text className="text-gray-500 mt-2">Analyzing models...</Text>
        </View>
      )}

      {/* Results */}
      {result && !loading && (
        <View className="mx-4">
          {/* Scorecard */}
          <Text className="text-base font-bold text-gray-800 mb-2">Scorecard</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
            <View className="flex-row " style={{ gap: 12.0 }}>
              {result.scorecard.map((sc, i) => (
                <View key={i} className={`rounded-xl p-3 min-w-[140px] ${i === 0 ? 'bg-blue-600' : 'bg-white border border-gray-200'}`} style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
                  <Text className={`text-[10px] font-bold uppercase mb-1 ${i === 0 ? 'text-blue-200' : 'text-gray-400'}`}>{i === 0 ? 'Tata' : sc.oem}</Text>
                  <Text className={`text-sm font-bold ${i === 0 ? 'text-white' : 'text-gray-800'}`} numberOfLines={1}>{sc.model.replace('TATA ', '')}</Text>
                  <Text className={`text-[10px] ${i === 0 ? 'text-blue-200' : 'text-gray-500'}`} numberOfLines={1}>{sc.variant}</Text>
                  <View className="flex-row items-center justify-between mt-2">
                    <Text className={`text-xs font-bold ${i === 0 ? 'text-blue-100' : 'text-blue-600'}`}>
                      {sc.price_lakh ? `₹${sc.price_lakh}L` : 'N/A'}
                    </Text>
                    <View className={`px-1.5 py-0.5 rounded-full ${i === 0 ? 'bg-blue-500' : 'bg-blue-50'}`}>
                      <Text className={`text-[10px] font-bold ${i === 0 ? 'text-white' : 'text-blue-700'}`}>{sc.overall}/100</Text>
                    </View>
                  </View>
                  <Text className={`text-[9px] mt-1 ${i === 0 ? 'text-blue-200' : 'text-gray-400'}`}>{sc.feature_count} features</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* Filter Controls */}
          <View className="flex-row flex-wrap mb-3" style={{ gap: 8.0 }}>
            <TouchableOpacity onPress={() => setHideCommon(!hideCommon)}
              className={`px-3 py-1.5 rounded-full border ${hideCommon ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`}>
              <Text className={`text-xs font-medium ${hideCommon ? 'text-white' : 'text-gray-700'}`}>Hide Common</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowAdvantages(!showAdvantages)}
              className={`px-3 py-1.5 rounded-full border ${showAdvantages ? 'bg-green-600 border-green-600' : 'bg-white border-gray-300'}`}>
              <Text className={`text-xs font-medium ${showAdvantages ? 'text-white' : 'text-gray-700'}`}>Tata Advantages</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowDisadvantages(!showDisadvantages)}
              className={`px-3 py-1.5 rounded-full border ${showDisadvantages ? 'bg-red-600 border-red-600' : 'bg-white border-gray-300'}`}>
              <Text className={`text-xs font-medium ${showDisadvantages ? 'text-white' : 'text-gray-700'}`}>Tata Gaps</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setPickerSearch(""); setModalType("category"); }}
              className="flex-row items-center px-3 py-1.5 rounded-full border border-gray-300 bg-white" style={{ gap: 4.0 }}>
              <Filter color="#374151" size={12} />
              <Text className="text-xs font-medium text-gray-700">Cat: {selectedCategories.length === allCategories.length ? "All" : selectedCategories.length}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setFilterSearch(""); setModalType("features"); }}
              disabled={selectedCategories.length === 0}
              className="flex-row items-center px-3 py-1.5 rounded-full border border-gray-300 bg-white" style={{ gap: 4.0 }}>
              <Filter color="#374151" size={12} />
              <Text className="text-xs font-medium text-gray-700">Feat: {visibleFeatures.length === result.feature_table.length ? "All" : visibleFeatures.length}</Text>
            </TouchableOpacity>
          </View>

          {/* Recommendation */}
          {result.recommendation?.reason && (
            <View className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-4 flex-row " style={{ gap: 8.0 }}>
              <TrendingUp color="#2563eb" size={16} />
              <Text className="text-xs text-gray-700 flex-1">{result.recommendation.reason}</Text>
            </View>
          )}

          {/* Feature Table - Horizontal Scroll */}
          <Text className="text-sm font-bold text-gray-800 mb-2">Feature Comparison ({filteredTable.length} features)</Text>
          <View className="bg-white rounded-xl overflow-hidden mb-2" style={{ maxHeight: 400, elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false}>
              <ScrollView nestedScrollEnabled={true} showsVerticalScrollIndicator={true} bounces={false}>
                <View>
                  {/* Header */}
                  <View className="flex-row border-b-2 border-gray-200 bg-gray-50">
                    <View className="w-36 px-2 py-2 border-r border-gray-200 justify-center">
                      <Text className="text-[10px] font-bold text-gray-500 uppercase">Feature</Text>
                    </View>
                    {result.scorecard.map((sc, i) => (
                      <View key={i} style={{ width: 90 }} className={`px-1 py-2 items-center justify-center border-r border-gray-200 ${i === 0 ? 'bg-blue-50' : ''}`}>
                        <Text className={`text-[9px] font-bold uppercase ${i === 0 ? 'text-blue-700' : 'text-gray-600'}`} numberOfLines={1}>{i === 0 ? 'TATA' : sc.oem}</Text>
                        <Text className={`text-[9px] font-semibold text-center ${i === 0 ? 'text-blue-800' : 'text-gray-700'}`} numberOfLines={1}>{sc.model.replace('TATA ', '')}</Text>
                        <Text className={`text-[8px] text-center ${i === 0 ? 'text-blue-500' : 'text-gray-400'}`} numberOfLines={1}>{sc.variant}</Text>
                        {sc.price_lakh ? <Text className="text-[8px] font-bold text-blue-600 mt-0.5">₹{sc.price_lakh}L</Text> : null}
                      </View>
                    ))}
                  </View>

                  {/* Body - Grouped by Category */}
                  {filteredTable.reduce((acc: React.ReactElement[], row, idx, arr) => {
                    const prevCat = idx > 0 ? arr[idx - 1].category : null;
                    const catColor = DIM_COLORS[row.category] || '#475569';
                    if (row.category !== prevCat) {
                      acc.push(
                        <View key={`cat-${idx}`} className="flex-row border-b border-gray-100" style={{ backgroundColor: getCatColorRgba(row.category, 0.08), borderLeftWidth: 3, borderLeftColor: catColor }}>
                          <View style={{ minWidth: 36 + result.scorecard.length * 90 }} className="px-2 py-1.5">
                            <Text className="text-[9px] font-extrabold uppercase tracking-wider" style={{ color: catColor }}>{row.category}</Text>
                          </View>
                        </View>
                      );
                    }
                    const tataHas = getFeatureTruth(row.values[0]);
                    const others = row.values.slice(1);
                    const allOthersLack = others.length > 0 && others.every(v => !getFeatureTruth(v));
                    const allOthersHave = others.length > 0 && others.every(v => getFeatureTruth(v));
                    const isTataAdvantage = tataHas && allOthersLack;
                    const isTataDisadvantage = !tataHas && allOthersHave;

                    acc.push(
                      <View key={`row-${idx}`} className={`flex-row border-b border-gray-100 ${isTataAdvantage ? 'bg-green-50' : isTataDisadvantage ? 'bg-red-50' : ''}`}>
                        <View className="w-36 px-2 py-2 border-r border-gray-100 justify-center">
                          <Text className="text-[10px] text-gray-700" numberOfLines={2}>{row.feature}</Text>
                        </View>
                        {row.values.map((v, vi) => {
                          const hasF = getFeatureTruth(v);
                          const dispVal = getDisplayValue(v);
                          return (
                            <View key={vi} style={{ width: 90 }} className={`items-center justify-center py-2 border-r border-gray-100 ${vi === 0 ? 'bg-blue-50' : ''}`}>
                              {dispVal ? (
                                <Text className="text-[9px] font-bold text-gray-800 text-center px-1">{dispVal}</Text>
                              ) : hasF ? (
                                <CheckCircle color="#22c55e" size={14} />
                              ) : (
                                <XCircle color="#ef4444" size={14} />
                              )}
                            </View>
                          );
                        })}
                      </View>
                    );
                    return acc;
                  }, [])}
                </View>
              </ScrollView>
            </ScrollView>
          </View>
        </View>
      )}

      <View className="h-2" />

      {/* Pickers */}
      {modalType === "tata-model" && renderPickerModal("Select Tata Model", tataModels, onTataModelSelect, tataModel)}
      {modalType === "tata-variant" && renderPickerModal("Select Tata Variant", tataVariants, (v) => setTataVariant(v), tataVariant)}
      {modalType === "r1-oem" && renderPickerModal("Select Rival 1 Brand", oems, onR1OemSelect, r1Oem)}
      {modalType === "r1-model" && renderPickerModal("Select Rival 1 Model", r1Models, onR1ModelSelect, r1Model)}
      {modalType === "r1-variant" && renderPickerModal("Select Rival 1 Variant", r1Variants, (v) => setR1Variant(v), r1Variant)}
      {modalType === "r2-oem" && renderPickerModal("Select Rival 2 Brand", oems, onR2OemSelect, r2Oem)}
      {modalType === "r2-model" && renderPickerModal("Select Rival 2 Model", r2Models, onR2ModelSelect, r2Model)}
      {modalType === "r2-variant" && renderPickerModal("Select Rival 2 Variant", r2Variants, (v) => setR2Variant(v), r2Variant)}

      {/* Category Filter Modal */}
      {modalType === "category" && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-bold text-gray-800">Filter by Category</Text>
                <TouchableOpacity onPress={() => setModalType("")}><X color="#374151" size={20} /></TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={catSearch} onChangeText={setCatSearch} />
              </View>
              <View className="flex-row mb-3" style={{ gap: 8.0 }}>
                <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => setSelectedCategories(allCategories)}>
                  <Text className="text-xs font-semibold text-gray-700">Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => setSelectedCategories([])}>
                  <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
                </TouchableOpacity>
              </View>
              <ScrollView>
                {allCategories.filter(c => c.toLowerCase().includes(catSearch.toLowerCase())).map(cat => {
                  const isChecked = selectedCategories.includes(cat);
                  const catColor = DIM_COLORS[cat] || '#374151';
                  return (
                    <TouchableOpacity key={cat} onPress={() => {
                      setSelectedCategories(prev => isChecked ? prev.filter(c => c !== cat) : [...prev, cat]);
                    }} className="flex-row items-center py-2.5 border-b border-gray-100" style={{ gap: 12.0 }}>
                      <View className={`w-4 h-4 rounded border-2 items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                        {isChecked && <Text className="text-white text-[10px] font-bold">✓</Text>}
                      </View>
                      <View className="w-2 h-5 rounded-sm" style={{ backgroundColor: catColor }} />
                      <Text className="text-sm font-semibold" style={{ color: catColor }}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                className={`mt-3 py-3 rounded-xl items-center ${selectedCategories.length === 0 ? 'bg-blue-300' : 'bg-blue-600'}`}
                disabled={selectedCategories.length === 0}
                onPress={() => {
                  const feats = selectedCategories.flatMap(cat => categorizedFeatures[cat] || []);
                  setVisibleFeatures(feats); setTempFeatures(feats); setVisibleCategories([...selectedCategories]);
                  setModalType("");
                }}>
                <Text className="text-white font-bold">Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Feature Filter Modal */}
      {modalType === "features" && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[75%]">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-bold text-gray-800">Filter Features</Text>
                <TouchableOpacity onPress={() => setModalType("")}><X color="#374151" size={20} /></TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={filterSearch} onChangeText={setFilterSearch} />
              </View>
              <View className="flex-row mb-3" style={{ gap: 8.0 }}>
                <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                  onPress={() => setTempFeatures([...new Set([...tempFeatures, ...selectedCategories.flatMap(cat => categorizedFeatures[cat] || [])])])}>
                  <Text className="text-xs font-semibold text-gray-700">Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                  onPress={() => { const s = new Set(selectedCategories.flatMap(c => categorizedFeatures[c] || [])); setTempFeatures(prev => prev.filter(f => !s.has(f))); }}>
                  <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
                </TouchableOpacity>
              </View>
              <ScrollView>
                {selectedCategories.flatMap(cat => (categorizedFeatures[cat] || []).map(f => ({ feature: f, category: cat })))
                  .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                  .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()))
                  .map((item, idx, arr) => {
                    const showHeader = idx === 0 || item.category !== arr[idx - 1].category;
                    const isChecked = tempFeatures.includes(item.feature);
                    const catColor = DIM_COLORS[item.category] || '#3b82f6';
                    return (
                      <View key={idx}>
                        {showHeader && (
                          <View className="px-2 py-1 mt-1 mb-0.5 rounded" style={{ backgroundColor: getCatColorRgba(item.category, 0.08), borderLeftWidth: 2, borderLeftColor: catColor }}>
                            <Text className="text-[9px] font-bold uppercase tracking-wider" style={{ color: catColor }}>{item.category}</Text>
                          </View>
                        )}
                        <TouchableOpacity onPress={() => setTempFeatures(prev => isChecked ? prev.filter(f => f !== item.feature) : [...prev, item.feature])}
                          className="flex-row items-center py-2 border-b border-gray-100" style={{ gap: 12.0 }}>
                          <View className={`w-4 h-4 rounded border-2 items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                            {isChecked && <Text className="text-white text-[10px] font-bold">✓</Text>}
                          </View>
                          <Text className="text-sm text-gray-700">{item.feature}</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
              </ScrollView>
              <TouchableOpacity
                className={`mt-3 py-3 rounded-xl items-center ${tempFeatures.length === 0 ? 'bg-blue-300' : 'bg-blue-600'}`}
                disabled={tempFeatures.length === 0}
                onPress={() => { setVisibleFeatures([...tempFeatures]); setVisibleCategories([...selectedCategories]); setModalType(""); }}>
                <Text className="text-white font-bold">Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
}
