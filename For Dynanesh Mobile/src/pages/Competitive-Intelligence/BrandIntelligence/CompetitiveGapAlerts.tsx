// @ts-nocheck
import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Platform, Modal, TextInput
} from "react-native";
import axios from "axios";
import { AlertTriangle, CheckCircle, Car, Zap, Search, Layers, ChevronDown } from "lucide-react-native";

const BASE_URL: string = Platform.OS === "android" ? "http://192.168.31.4:8000" : "http://127.0.0.1:8000";

interface Alert {
  tata_model: string;
  tata_variant: string | null;
  rival_oem: string;
  rival_model: string;
  rival_variant: string | null;
  feature: string;
  category: string;
  rival_price: number;
  tata_price: number | null;
  tata_price_range: { min: number; max: number } | null;
  gap: number | null;
  weight: number;
}

interface GroupedAlert {
  feature: string;
  category: string;
  weight: number;
  tataModels: Record<string, {
    tata_variant: string | null;
    tata_price: number | null;
    tata_price_range: { min: number; max: number } | null;
    rivals: { rival_oem: string; rival_model: string; rival_variant: string | null; rival_price: number; gap: number | null; }[];
  }>;
}

export default function CompetitiveGapAlerts({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("All");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedFeature, setSelectedFeature] = useState<string>("All");
  const [openModalType, setOpenModalType] = useState<"model" | "category" | "feature" | "">("");
  const [pickerSearch, setPickerSearch] = useState<string>("");

  useEffect(() => {
    setLoading(true);
    setError("");
    axios.post(`${BASE_URL}/market-alerts`, { module: 'alerts', action: 'get_all', vehicle_type: vehicleType })
      .then(res => { setAlerts(res.data.alerts || []); setLoading(false); })
      .catch(e => { setError(e.response?.data?.error || e.message || "Failed to load alerts"); setLoading(false); });
  }, [vehicleType]);

  const uniqueTataModels = ["All", ...Array.from(new Set(alerts.map(a => a.tata_model))).sort()];
  const uniqueCategories = ["All", ...Array.from(new Set(alerts.map(a => a.category))).sort()];
  const relevantFeatures = selectedCategory === "All" ? alerts.map(a => a.feature) : alerts.filter(a => a.category === selectedCategory).map(a => a.feature);
  const uniqueFeatures = ["All", ...Array.from(new Set(relevantFeatures)).sort()];

  const filteredAlerts = alerts.filter(a => {
    const matchModel = selectedModel === "All" || a.tata_model === selectedModel;
    const matchCat = selectedCategory === "All" || a.category === selectedCategory;
    const matchFeat = selectedFeature === "All" || a.feature === selectedFeature;
    return matchModel && matchCat && matchFeat;
  });

  // Group by feature
  const groupedFeaturesMap = new Map<string, GroupedAlert>();
  filteredAlerts.forEach(alert => {
    if (!groupedFeaturesMap.has(alert.feature)) {
      groupedFeaturesMap.set(alert.feature, { feature: alert.feature, category: alert.category, weight: alert.weight, tataModels: {} });
    }
    const group = groupedFeaturesMap.get(alert.feature)!;
    if (!group.tataModels[alert.tata_model]) {
      group.tataModels[alert.tata_model] = { tata_variant: alert.tata_variant, tata_price: alert.tata_price, tata_price_range: alert.tata_price_range, rivals: [] };
    }
    group.tataModels[alert.tata_model].rivals.push({
      rival_oem: alert.rival_oem, rival_model: alert.rival_model, rival_variant: alert.rival_variant,
      rival_price: alert.rival_price, gap: alert.gap
    });
  });
  const groupedAlerts = Array.from(groupedFeaturesMap.values()).sort((a, b) => b.weight - a.weight);

  // No longer using FilterChip component

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="mx-4 mt-4 mb-3 pb-3 border-b-2 border-blue-600">
        <View className="flex-row items-center mb-1" style={{ gap: 8.0 }}>
          <View className="w-9 h-9 bg-blue-50 rounded-lg items-center justify-center">
            <AlertTriangle color="#2563eb" size={18} />
          </View>
          <Text className="text-xl text-gray-800 font-bold">Competitive Gap Alerts</Text>
        </View>
        <Text className="text-xs text-gray-500 ml-11">Auto-tracking where rivals offer premium features at lower prices</Text>
      </View>

      {/* Loading */}
      {loading && (
        <View className="py-16 items-center">
          <ActivityIndicator color="#2563eb" size="large" />
          <Text className="text-gray-500 mt-3 text-sm">Scanning market database for pricing gaps...</Text>
        </View>
      )}

      {/* Error */}
      {!loading && error ? (
        <View className="mx-4 p-4 bg-red-50 rounded-xl border border-red-200 flex-row items-center " style={{ gap: 8.0 }}>
          <AlertTriangle color="#dc2626" size={16} />
          <Text className="text-red-600 text-sm flex-1">{error}</Text>
        </View>
      ) : null}

      {/* Filters */}
      {!loading && !error && alerts.length > 0 && (
        <View className="bg-white mx-4 rounded-xl p-4 mb-4 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
          {/* Model Filter */}
          <View className="mb-3">
            <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
              <Car color="#2563eb" size={14} />
              <Text className="text-xs font-semibold text-gray-600 uppercase">Model</Text>
            </View>
            <TouchableOpacity 
              onPress={() => { setPickerSearch(""); setOpenModalType("model"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedModel !== "All" ? 'text-gray-800' : 'text-gray-500'}`}>
                {selectedModel}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          </View>

          {/* Category Filter */}
          <View className="mb-3">
            <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
              <Layers color="#2563eb" size={14} />
              <Text className="text-xs font-semibold text-gray-600 uppercase">Category</Text>
            </View>
            <TouchableOpacity 
              onPress={() => { setPickerSearch(""); setOpenModalType("category"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedCategory !== "All" ? 'text-gray-800' : 'text-gray-500'}`}>
                {selectedCategory}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          </View>

          {/* Feature Filter */}
          <View>
            <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
              <Search color="#2563eb" size={14} />
              <Text className="text-xs font-semibold text-gray-600 uppercase">Feature</Text>
            </View>
            <TouchableOpacity 
              onPress={() => { setPickerSearch(""); setOpenModalType("feature"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedFeature !== "All" ? 'text-gray-800' : 'text-gray-500'}`}>
                {selectedFeature}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* No Gaps */}
      {!loading && !error && groupedAlerts.length === 0 && alerts.length > 0 && (
        <View className="mx-4 items-center py-16 bg-white rounded-xl " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
          <CheckCircle color="#22c55e" size={40} />
          <Text className="text-base font-bold text-gray-800 mt-3 mb-1">No Significant Gaps Found</Text>
          <Text className="text-gray-500 text-sm text-center px-6">TATA variants are highly competitive for premium features in the {vehicleType} segment.</Text>
        </View>
      )}

      {/* Alert Cards */}
      {!loading && !error && groupedAlerts.length > 0 && (
        <View className="mx-4">
          <Text className="text-sm font-bold text-gray-700 mb-3">{groupedAlerts.length} Gap{groupedAlerts.length !== 1 ? 's' : ''} Found</Text>
          {groupedAlerts.map((group, idx) => (
            <View key={idx} className="bg-white rounded-xl mb-3 overflow-hidden border border-blue-100" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
              {/* Red "Rival Alert" badge */}
              <View className="absolute right-0 top-0 bg-red-500 px-2 py-0.5 rounded-bl-xl" style={{ zIndex: 1 }}>
                <Text className="text-[8px] text-white font-bold uppercase tracking-wide">Rival Alert</Text>
              </View>

              {/* Feature Header */}
              <View className="flex-row items-center p-3 pb-2 border-b border-gray-100" style={{ gap: 12.0 }}>
                <View className="w-9 h-9 bg-blue-50 rounded-lg items-center justify-center">
                  <Zap color="#2563eb" size={16} />
                </View>
                <View className="flex-1 pr-16">
                  <Text className="text-sm font-bold text-gray-900" numberOfLines={1}>{group.feature}</Text>
                  <Text className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">{group.category}</Text>
                </View>
              </View>

              {/* Tata Models */}
              <View className="p-3">
                {Object.entries(group.tataModels).map(([tataModel, details], mIdx) => (
                  <View key={mIdx} className={`bg-gray-50 rounded-lg p-3 border border-gray-100 ${mIdx > 0 ? 'mt-2' : ''}`}>
                    {/* Tata info row */}
                    <View className="flex-row justify-between items-start mb-2">
                      <View className="flex-1">
                        <Text className="text-xs font-bold text-gray-900">
                          TATA {tataModel.toUpperCase()}
                          {details.tata_variant ? ` [${details.tata_variant}]` : ''}
                        </Text>
                        {details.tata_price !== null ? (
                          <Text className="text-[10px] text-gray-500">Starts at ₹{details.tata_price.toFixed(2)}L</Text>
                        ) : details.tata_price_range ? (
                          <Text className="text-[10px] text-gray-500">₹{Number(details.tata_price_range.min).toFixed(2)}L – ₹{Number(details.tata_price_range.max).toFixed(2)}L</Text>
                        ) : null}
                      </View>
                      <View className="bg-red-50 px-2 py-0.5 rounded">
                        <Text className="text-[9px] font-bold text-red-500">{details.tata_price === null ? 'Missing' : 'High Price'}</Text>
                      </View>
                    </View>

                    {/* Rivals */}
                    {details.rivals.map((rival, rIdx) => (
                      <View key={rIdx} className={`flex-row items-start ${rIdx > 0 ? 'mt-1.5' : ''}`} style={{ gap: 8.0 }}>
                        <Text className="text-red-400 text-xs mt-0.5">➤</Text>
                        <View className="flex-1">
                          <Text className="text-xs text-gray-700">
                            <Text className="font-bold text-gray-900">{rival.rival_oem} {rival.rival_model}</Text>
                            {rival.rival_variant ? ` [${rival.rival_variant}]` : ''}
                            {' offers this at '}
                            <Text className="font-bold text-green-600">₹{rival.rival_price.toFixed(2)}L</Text>
                            {rival.gap !== null ? (
                              <Text className="text-red-600 font-bold">  Gap: ₹{rival.gap.toFixed(2)}L</Text>
                            ) : null}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}

      <View className="h-2" />
      {/* Modal Dropdown */}
      {openModalType !== "" && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpenModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <Text className="text-base font-bold text-gray-800">
                  {openModalType === "model" ? "Select Model" : openModalType === "category" ? "Select Category" : "Select Feature"}
                </Text>
                <TouchableOpacity onPress={() => setOpenModalType("")}>
                  <Text className="text-gray-500 font-bold text-lg">✕</Text>
                </TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={pickerSearch} onChangeText={setPickerSearch} />
              </View>
              <ScrollView>
                {openModalType === "model" && uniqueTataModels.filter(m => m.toLowerCase().includes(pickerSearch.toLowerCase())).map(m => (
                  <TouchableOpacity key={m} onPress={() => { setSelectedModel(m); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedModel === m ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedModel === m ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{m}</Text>
                  </TouchableOpacity>
                ))}
                {openModalType === "category" && uniqueCategories.filter(c => c.toLowerCase().includes(pickerSearch.toLowerCase())).map(c => (
                  <TouchableOpacity key={c} onPress={() => { setSelectedCategory(c); setSelectedFeature("All"); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedCategory === c ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedCategory === c ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{c}</Text>
                  </TouchableOpacity>
                ))}
                {openModalType === "feature" && uniqueFeatures.filter(f => f.toLowerCase().includes(pickerSearch.toLowerCase())).map(f => (
                  <TouchableOpacity key={f} onPress={() => { setSelectedFeature(f); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedFeature === f ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedFeature === f ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{f}</Text>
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
