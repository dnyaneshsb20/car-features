// @ts-nocheck
import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  TextInput, Modal, Platform, Switch
} from "react-native";
import axios from "axios";
import {
  FlaskConical, Car, ChevronDown, Search, AlertTriangle,
  TrendingUp, CheckCircle, X, Save
} from "lucide-react-native";

const BASE_URL: string = Platform.OS === "android" ? "http://192.168.31.4:8000" : "http://127.0.0.1:8000";

const DIM_COLORS: Record<string, string> = {
  'safety': '#2171c7', 'adas feature': '#e85d04',
  'comfort & convenience': '#1a8c5e', 'advance internet feature': '#6e44d4',
  'entertainment & communication': '#c0700a', 'exterior': '#2e7d6e',
  'interior': '#6b4a10', 'charging': '#0891b2',
  'dimensions & capacity': '#5a67d8', 'engine & transmission': '#9c4221',
  'fuel & performance': '#2b6cb0', 'suspension, steering & brakes': '#702459',
};

const CATEGORY_ORDER = [
  'safety', 'comfort & convenience', 'exterior', 'interior',
  'entertainment & communication', 'engine & transmission',
  'advance internet feature', 'adas feature',
  'fuel & performance', 'suspension, steering & brakes', 'dimensions & capacity', 'charging',
];

interface TataModel { id: number; name: string; min_price?: number; max_price?: number; }
interface TataFeature { feature_name: string; category: string; feature_type: 'boolean' | 'value'; feature_value: boolean | string; is_in_base: boolean; options?: string[]; }
interface CompetitorModel { id: number; name: string; brand: string; }
interface CompetitorVariant { id: number; name: string; price_lakhs: number | null; }
interface SimulateResult { tata_score: number; tata_feature_count: number; competitor_score: number; competitor_feature_count: number; tata_category_scores: Record<string, number>; competitor_category_scores: Record<string, number>; }

function groupByCategory<T extends { category: string }>(features: T[]): { category: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const f of features) {
    const existing = map.get(f.category) || [];
    existing.push(f);
    map.set(f.category, existing);
  }
  const ordered: { category: string; items: T[] }[] = [];
  for (const cat of CATEGORY_ORDER) {
    if (map.has(cat)) { ordered.push({ category: cat, items: map.get(cat)! }); map.delete(cat); }
  }
  for (const [cat, items] of map.entries()) ordered.push({ category: cat, items });
  return ordered;
}

export default function VariantSimulator({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [tataModels, setTataModels] = useState<TataModel[]>([]);
  const [selectedTataModelId, setSelectedTataModelId] = useState<number | null>(null);

  const [competitorModels, setCompetitorModels] = useState<CompetitorModel[]>([]);
  const [selectedCompModelId, setSelectedCompModelId] = useState<number | null>(null);

  const [competitorVariants, setCompetitorVariants] = useState<CompetitorVariant[]>([]);
  const [selectedCompVariantId, setSelectedCompVariantId] = useState<number | null>(null);

  const [tataFeatures, setTataFeatures] = useState<TataFeature[]>([]);
  const [customFeatures, setCustomFeatures] = useState<Record<string, boolean | string>>({});

  const [variantName, setVariantName] = useState<string>("");
  const [variantPrice, setVariantPrice] = useState<string>("");

  const [result, setResult] = useState<SimulateResult | null>(null);
  const [loadingModels, setLoadingModels] = useState<boolean>(false);
  const [loadingCompModels, setLoadingCompModels] = useState<boolean>(false);
  const [loadingCompVariants, setLoadingCompVariants] = useState<boolean>(false);
  const [loadingFeatures, setLoadingFeatures] = useState<boolean>(false);
  const [loadingSimulate, setLoadingSimulate] = useState<boolean>(false);
  const [savedSimulate, setSavedSimulate] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const [modalType, setModalType] = useState<"tata-model" | "comp-model" | "comp-variant" | "">("");
  const [pickerSearch, setPickerSearch] = useState<string>("");

  useEffect(() => {
    setLoadingModels(true);
    axios.post(`${BASE_URL}/first-dropdown`, { type: 'tata-models', vehicle_type: vehicleType })
      .then(res => { setTataModels(res.data); setLoadingModels(false); })
      .catch(e => { setError(e.message); setLoadingModels(false); });
  }, [vehicleType]);

  const onTataModelSelect = async (id: number) => {
    setSelectedTataModelId(id);
    setSelectedCompModelId(null); setSelectedCompVariantId(null);
    setCompetitorModels([]); setCompetitorVariants([]);
    setTataFeatures([]); setCustomFeatures([]); setResult(null);
    const model = tataModels.find(m => m.id === id);
    if (!model) return;
    setLoadingCompModels(true);
    const res = await axios.post(`${BASE_URL}/second-dropdown`, { type: 'competitor-models', type_name: model.name, vehicle_type: vehicleType });
    setCompetitorModels(res.data);
    setLoadingCompModels(false);
  };

  const onCompModelSelect = async (id: number) => {
    setSelectedCompModelId(id);
    setSelectedCompVariantId(null); setCompetitorVariants([]);
    setTataFeatures([]); setCustomFeatures([]); setResult(null);
    setLoadingCompVariants(true);
    const res = await axios.post(`${BASE_URL}/third-dropdown`, { module: 'digital_lab', action: 'competitor-variants', model_id: id, vehicle_type: vehicleType });
    setCompetitorVariants(res.data);
    setLoadingCompVariants(false);
  };

  const onCompVariantSelect = async (id: number) => {
    setSelectedCompVariantId(id);
    setTataFeatures([]); setCustomFeatures([]); setResult(null);
    if (!selectedTataModelId) return;
    setLoadingFeatures(true);
    try {
      const res = await axios.post(`${BASE_URL}/features`, { tata_model_id: selectedTataModelId, comp_variant_id: id });
      const tFeats: TataFeature[] = res.data.tata_features;
      setTataFeatures(tFeats);
      const initial: Record<string, boolean | string> = {};
      for (const f of tFeats) {
        const key = `${f.category}|${f.feature_name}`;
        initial[key] = f.is_in_base ? f.feature_value : (f.feature_type === 'boolean' ? false : '');
      }
      setCustomFeatures(initial);
    } catch (e: any) { setError(e.message); }
    setLoadingFeatures(false);
  };

  const handleSimulate = async () => {
    if (!variantName.trim()) { setError("Please enter a variant name"); return; }
    if (!variantPrice || parseFloat(variantPrice) <= 0) { setError("Please enter a valid price"); return; }
    if (!selectedTataModelId || !selectedCompVariantId) return;
    setLoadingSimulate(true); setError(""); setResult(null);
    try {
      const res = await axios.post(`${BASE_URL}/simulate`, {
        tata_model_id: selectedTataModelId,
        competitor_variant_id: selectedCompVariantId,
        custom_features: customFeatures,
        variant_name: variantName.trim(),
        variant_price: parseFloat(variantPrice),
      });
      setResult(res.data);
    } catch (e: any) { setError(e.response?.data?.detail || e.message || "Simulation failed"); }
    setLoadingSimulate(false);
  };

  const handleSave = async () => {
    if (!result || !selectedTataModelId || !selectedCompVariantId) return;
    try {
      const res = await axios.post(`${BASE_URL}/save`, {
        tata_model_id: selectedTataModelId,
        competitor_variant_id: selectedCompVariantId,
        variant_name: variantName || 'Custom Variant',
        variant_price: Number(variantPrice),
        tata_score: result.tata_score,
        competitor_score: result.competitor_score,
      });
      if (res.data.success) setSavedSimulate(true);
    } catch (e: any) { setError("Failed to save variant."); }
  };

  const tataGrouped = groupByCategory(tataFeatures);
  const selectedTataModel = tataModels.find(m => m.id === selectedTataModelId);
  const selectedCompModel = competitorModels.find(m => m.id === selectedCompModelId);
  const selectedCompVariant = competitorVariants.find(v => v.id === selectedCompVariantId);

  const SelectorBtn = ({ label, value, onPress, disabled = false }: any) => (
    <TouchableOpacity onPress={onPress} disabled={disabled}
      className={`flex-row items-center justify-between px-3 py-2.5 rounded-lg border ${disabled ? 'bg-gray-50 border-gray-100' : 'bg-white border-gray-300'}`}>
      <View>
        <Text className="text-[10px] text-gray-500 uppercase font-semibold">{label}</Text>
        <Text className={`text-sm font-medium ${value ? 'text-gray-800' : 'text-gray-400'}`}>{value || `Select ${label}`}</Text>
      </View>
      <ChevronDown color={disabled ? '#d1d5db' : '#6b7280'} size={16} />
    </TouchableOpacity>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center mx-4 mt-4 mb-3 pb-2 border-b-2 border-blue-600" style={{ gap: 8.0 }}>
        <FlaskConical color="#2563eb" size={22} />
        <View>
          <Text className="text-xl text-gray-800 font-bold">Digital Laboratory</Text>
          <Text className="text-xs text-gray-500">Design & simulate a custom Tata variant</Text>
        </View>
      </View>

      {/* Error */}
      {error ? (
        <View className="mx-4 mb-3 p-3 bg-red-50 rounded-xl border border-red-200 flex-row items-center " style={{ gap: 8.0 }}>
          <AlertTriangle color="#dc2626" size={16} />
          <Text className="text-red-600 text-sm flex-1">{error}</Text>
          <TouchableOpacity onPress={() => setError("")}><X color="#dc2626" size={16} /></TouchableOpacity>
        </View>
      ) : null}

      {/* Selectors */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-3 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <Text className="text-sm font-bold text-gray-700 mb-3">Step 1: Select Cars</Text>
        <View className="" style={{ gap: 10.0 }}>
          <SelectorBtn
            label="Tata Model"
            value={selectedTataModel?.name}
            onPress={() => { setPickerSearch(""); setModalType("tata-model"); }}
            disabled={loadingModels}
          />
          <SelectorBtn
            label="Competitor Model"
            value={selectedCompModel ? `${selectedCompModel.brand} ${selectedCompModel.name}` : ""}
            onPress={() => { setPickerSearch(""); setModalType("comp-model"); }}
            disabled={!selectedTataModelId || loadingCompModels}
          />
          <SelectorBtn
            label="Competitor Variant"
            value={selectedCompVariant ? `${selectedCompVariant.name}${selectedCompVariant.price_lakhs ? ` (₹${selectedCompVariant.price_lakhs}L)` : ''}` : ""}
            onPress={() => { setPickerSearch(""); setModalType("comp-variant"); }}
            disabled={!selectedCompModelId || loadingCompVariants}
          />
        </View>
        {(loadingModels || loadingCompModels || loadingCompVariants || loadingFeatures) && (
          <View className="flex-row items-center mt-3" style={{ gap: 8.0 }}>
            <ActivityIndicator color="#2563eb" size="small" />
            <Text className="text-xs text-gray-500">
              {loadingModels ? 'Loading models...' : loadingCompModels ? 'Loading competitors...' : loadingCompVariants ? 'Loading variants...' : 'Loading features...'}
            </Text>
          </View>
        )}
      </View>

      {/* Variant Details */}
      {tataFeatures.length > 0 && (
        <View className="bg-white mx-4 rounded-xl p-4 mb-3 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
          <Text className="text-sm font-bold text-gray-700 mb-3">Step 2: Name Your Variant</Text>
          <TextInput
            className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800 mb-2"
            placeholder="Variant name (e.g. Nexon Hybrid Pro)"
            value={variantName}
            onChangeText={setVariantName}
          />
          <TextInput
            className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800"
            placeholder="Price in Lakhs (e.g. 12.5)"
            value={variantPrice}
            onChangeText={setVariantPrice}
            keyboardType="numeric"
          />
        </View>
      )}

      {/* Feature Toggles */}
      {tataGrouped.length > 0 && (
        <View className="mx-4 mb-3">
          <Text className="text-sm font-bold text-gray-700 mb-2">Step 3: Configure Features</Text>
          {tataGrouped.map(({ category, items }) => {
            const catColor = DIM_COLORS[category] || '#374151';
            return (
              <View key={category} className="bg-white rounded-xl mb-3 overflow-hidden" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
                <View className="px-3 py-2.5 border-l-4" style={{ backgroundColor: `${catColor}15`, borderLeftColor: catColor }}>
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: catColor }}>
                    {category.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                  </Text>
                </View>
                {items.map((feat, fi) => {
                  const key = `${feat.category}|${feat.feature_name}`;
                  const currentVal = customFeatures[key];
                  const isOn = feat.feature_type === 'boolean' ? !!currentVal : !!currentVal && currentVal !== '';
                  return (
                    <View key={fi} className="flex-row items-center px-3 py-2.5 border-b border-gray-50">
                      <View className="flex-1">
                        <Text className="text-xs font-medium text-gray-800">{feat.feature_name}</Text>
                        {feat.is_in_base && (
                          <Text className="text-[9px] text-blue-500 font-semibold mt-0.5">Base</Text>
                        )}
                      </View>
                      {feat.feature_type === 'boolean' ? (
                        <Switch
                          value={!!currentVal}
                          onValueChange={(val) => setCustomFeatures(prev => ({ ...prev, [key]: val }))}
                          trackColor={{ false: '#e5e7eb', true: '#3b82f6' }}
                          thumbColor={currentVal ? '#fff' : '#fff'}
                        />
                      ) : feat.options && feat.options.length > 0 ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          <View className="flex-row " style={{ gap: 4.0 }}>
                            {feat.options.map((opt, oi) => (
                              <TouchableOpacity key={oi} onPress={() => setCustomFeatures(prev => ({ ...prev, [key]: opt === currentVal ? '' : opt }))}
                                className={`px-2 py-1 rounded-full border ${currentVal === opt ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`}>
                                <Text className={`text-[10px] font-medium ${currentVal === opt ? 'text-white' : 'text-gray-700'}`}>{opt}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </ScrollView>
                      ) : (
                        <TextInput
                          className="border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-700 w-24"
                          value={String(currentVal || '')}
                          onChangeText={(t) => setCustomFeatures(prev => ({ ...prev, [key]: t }))}
                          placeholder="Value..."
                        />
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })}

          {/* Simulate Button */}
          <TouchableOpacity
            onPress={handleSimulate}
            disabled={loadingSimulate || !selectedCompVariantId || !variantName}
            className={`flex-row items-center justify-center p-3.5 rounded-xl mb-3 ${loadingSimulate || !selectedCompVariantId || !variantName ? 'bg-blue-300' : 'bg-blue-600'}`}
          >
            {loadingSimulate ? <ActivityIndicator color="#fff" size="small" /> : <TrendingUp color="#fff" size={16} />}
            <Text className="text-white font-bold text-base ml-2">Simulate Score</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Results */}
      {result && !loadingSimulate && (
        <View className="mx-4 mb-6">
          <Text className="text-base font-bold text-gray-800 mb-3">Simulation Results</Text>

          {/* Score Cards */}
          <View className="flex-row mb-4" style={{ gap: 12.0 }}>
            <View className="flex-1 bg-blue-600 rounded-xl p-4 items-center">
              <Text className="text-blue-200 text-xs font-bold uppercase mb-1">TATA Score</Text>
              <Text className="text-white text-3xl font-extrabold">{result.tata_score}</Text>
              <Text className="text-blue-200 text-xs mt-1">/100</Text>
              <Text className="text-blue-300 text-[10px] mt-1">{result.tata_feature_count} features</Text>
            </View>
            <View className="flex-1 bg-gray-700 rounded-xl p-4 items-center">
              <Text className="text-gray-300 text-xs font-bold uppercase mb-1">RIVAL Score</Text>
              <Text className="text-white text-3xl font-extrabold">{result.competitor_score}</Text>
              <Text className="text-gray-300 text-xs mt-1">/100</Text>
              <Text className="text-gray-400 text-[10px] mt-1">{result.competitor_feature_count} features</Text>
            </View>
          </View>

          {/* Score Comparison Bar */}
          <View className="bg-white rounded-xl p-4 mb-3" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
            <Text className="text-xs font-bold text-gray-600 uppercase mb-3">Score Comparison</Text>
            <View className="flex-row items-center mb-2">
              <Text className="text-xs text-gray-600 w-16">TATA</Text>
              <View className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                <View className="h-full bg-blue-600 rounded-full" style={{ width: `${result.tata_score}%` }} />
              </View>
              <Text className="text-xs font-bold text-blue-600 w-8 text-right">{result.tata_score}</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-xs text-gray-600 w-16">Rival</Text>
              <View className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                <View className="h-full bg-gray-600 rounded-full" style={{ width: `${result.competitor_score}%` }} />
              </View>
              <Text className="text-xs font-bold text-gray-600 w-8 text-right">{result.competitor_score}</Text>
            </View>
          </View>

          {/* Category Scores */}
          <View className="bg-white rounded-xl p-4 mb-3" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
            <Text className="text-xs font-bold text-gray-600 uppercase mb-3">Category Scores</Text>
            {Object.entries(result.tata_category_scores || {}).map(([cat, score]) => {
              const rivalScore = result.competitor_category_scores?.[cat] || 0;
              const catColor = DIM_COLORS[cat.toLowerCase()] || '#374151';
              return (
                <View key={cat} className="mb-2.5">
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-[10px] font-semibold" style={{ color: catColor }}>{cat}</Text>
                    <Text className="text-[10px] text-gray-500">{score} vs {rivalScore}</Text>
                  </View>
                  <View className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <View className="h-full rounded-full" style={{ width: `${score}%`, backgroundColor: catColor }} />
                  </View>
                </View>
              );
            })}
          </View>

          {/* Save Button */}
          <TouchableOpacity
            onPress={handleSave}
            className={`flex-row items-center justify-center p-3 rounded-xl ${savedSimulate ? 'bg-green-600' : 'bg-gray-800'}`}
          >
            {savedSimulate ? <CheckCircle color="#fff" size={16} /> : <Save color="#fff" size={16} />}
            <Text className="text-white font-bold ml-2">{savedSimulate ? "Saved!" : "Save Variant"}</Text>
          </TouchableOpacity>
        </View>
      )}

      <View className="h-2" />

      {/* Pickers */}
      {(modalType === "tata-model" || modalType === "comp-model" || modalType === "comp-variant") && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-bold text-gray-800">
                  {modalType === "tata-model" ? "Select Tata Model" : modalType === "comp-model" ? "Select Competitor" : "Select Variant"}
                </Text>
                <TouchableOpacity onPress={() => setModalType("")}><X color="#374151" size={20} /></TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={pickerSearch} onChangeText={setPickerSearch} />
              </View>
              <ScrollView>
                {modalType === "tata-model" && tataModels.filter(m => m.name.toLowerCase().includes(pickerSearch.toLowerCase())).map(m => (
                  <TouchableOpacity key={m.id} onPress={() => { onTataModelSelect(m.id); setModalType(""); setPickerSearch(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedTataModelId === m.id ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedTataModelId === m.id ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{m.name}</Text>
                    {(m.min_price || m.max_price) && (
                      <Text className="text-xs text-gray-400 mt-0.5">₹{m.min_price}L - ₹{m.max_price}L</Text>
                    )}
                  </TouchableOpacity>
                ))}
                {modalType === "comp-model" && competitorModels.filter(m => `${m.brand} ${m.name}`.toLowerCase().includes(pickerSearch.toLowerCase())).map(m => (
                  <TouchableOpacity key={m.id} onPress={() => { onCompModelSelect(m.id); setModalType(""); setPickerSearch(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedCompModelId === m.id ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedCompModelId === m.id ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{m.brand} {m.name}</Text>
                  </TouchableOpacity>
                ))}
                {modalType === "comp-variant" && competitorVariants.filter(v => v.name.toLowerCase().includes(pickerSearch.toLowerCase())).map(v => (
                  <TouchableOpacity key={v.id} onPress={() => { onCompVariantSelect(v.id); setModalType(""); setPickerSearch(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedCompVariantId === v.id ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedCompVariantId === v.id ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{v.name}</Text>
                    {v.price_lakhs && <Text className="text-xs text-gray-400 mt-0.5">₹{v.price_lakhs}L</Text>}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
}
