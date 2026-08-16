// @ts-nocheck
import React, { useEffect, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Platform, Modal, TextInput, Alert
} from "react-native";
import axios from "axios";
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Search, Car, BarChart2, Tag, IndianRupee, Layers, Settings, ChevronDown, FileSpreadsheet
} from "lucide-react-native";

const BASE_URL: string = Platform.OS === "android" ? "http://192.168.31.4:8000" : "http://127.0.0.1:8000";

interface MinPriceRow {
  company: string;
  model: string;
  variant: string;
  price: string;
}

interface Menu4Result {
  company_min: MinPriceRow[];
  model_min: MinPriceRow[];
}

function extractPriceNum(priceStr: string | number): number {
  const match = String(priceStr).match(/(\d+\.?\d*)/);
  return match ? parseFloat(match[1]) : Infinity;
}

export default function MinimumPriceFeature({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [features, setFeatures] = useState<string[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<string>("");
  const [menu4Result, setMenu4Result] = useState<Menu4Result | null>(null);
  const [searchInfo, setSearchInfo] = useState<{ category: string; feature: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [featuresLoading, setFeaturesLoading] = useState<boolean>(false);
  const [featureValues, setFeatureValues] = useState<string[]>([]);
  const [selectedFeatureValue, setSelectedFeatureValue] = useState<string>("");
  const [featureValuesLoading, setFeatureValuesLoading] = useState<boolean>(false);
  const [dynamicFeaturesWithValues, setDynamicFeaturesWithValues] = useState<string[]>([]);
  const [openModalType, setOpenModalType] = useState<"category" | "feature" | "value" | "">("");
  const [pickerSearch, setPickerSearch] = useState<string>("");

  useEffect(() => {
    setCategoriesLoading(true);
    setSelectedCategory("");
    setSelectedFeature("");
    setFeatures([]);
    setMenu4Result(null);
    setSearchInfo(null);
    setFeatureValues([]);
    setSelectedFeatureValue("");
    setDynamicFeaturesWithValues([]);
    axios.post(`${BASE_URL}/first-dropdown`, { type: "category", vehicle_type: vehicleType })
      .then(res => { setCategories(res.data); setCategoriesLoading(false); })
      .catch(() => setCategoriesLoading(false));
  }, [vehicleType]);

  useEffect(() => {
    if (!selectedCategory) { setFeatures([]); return; }
    setFeaturesLoading(true);
    setSelectedFeature("");
    axios.post(`${BASE_URL}/second-dropdown`, { type: "category", type_name: selectedCategory, vehicle_type: vehicleType })
      .then(res => {
        setFeatures(res.data.features);
        setDynamicFeaturesWithValues(res.data.features_with_values || []);
        setFeaturesLoading(false);
      })
      .catch(() => setFeaturesLoading(false));
  }, [selectedCategory, vehicleType]);

  useEffect(() => {
    if (!selectedCategory || !selectedFeature || !dynamicFeaturesWithValues.includes(selectedFeature)) {
      setFeatureValues([]);
      setSelectedFeatureValue("");
      return;
    }
    setFeatureValuesLoading(true);
    axios.post(`${BASE_URL}/third-dropdown`, {
      module: "menu4", action: "feature_values", vehicle_type: vehicleType,
      category: selectedCategory, feature: selectedFeature
    })
      .then(res => { setFeatureValues(res.data); setSelectedFeatureValue(""); setFeatureValuesLoading(false); })
      .catch(() => setFeatureValuesLoading(false));
  }, [selectedCategory, selectedFeature, vehicleType, dynamicFeaturesWithValues]);

  const fetchData = async () => {
    if (!selectedCategory || !selectedFeature) return;
    setLoading(true);
    setSearchInfo({
      category: selectedCategory,
      feature: selectedFeature + (selectedFeatureValue ? ` (${selectedFeatureValue})` : "")
    });
    axios.post(`${BASE_URL}/search_by_feature`, {
      module: "menu4", action: "logic", vehicle_type: vehicleType,
      category: selectedCategory, feature: selectedFeature,
      feature_value: selectedFeatureValue || null
    })
      .then(res => { setMenu4Result(res.data); setLoading(false); })
      .catch(() => setLoading(false));
  };

  const exportToExcel = async () => {
    if (!menu4Result) return;
    try {
      let csvContent = "Table,Company,Model,Variant,Price (Lakh)\n";
      
      menu4Result.company_min.forEach(row => {
        csvContent += `"Min. Price by Company","${row.company}","${row.model}","${row.variant}","${row.price}"\n`;
      });
      menu4Result.model_min.forEach(row => {
        csvContent += `"Min. Price by Model","${row.company}","${row.model}","${row.variant}","${row.price}"\n`;
      });
      
      const fileName = `MinPrice_${searchInfo?.feature || 'Export'}.csv`.replace(/[^a-zA-Z0-9]/g, '_');
      const fileUri = FileSystem.documentDirectory + fileName + '.csv';
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: 'utf8' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      } else {
        Alert.alert("Sharing not available", "Cannot share the file on this device.");
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Export Error", "Failed to export data");
    }
  };

  const renderTable = (rows: MinPriceRow[], title: string, icon: any) => {
    const Icon = icon;
    const sortedRows = [...rows].sort((a, b) => {
      const aIsTata = a.company.toLowerCase().includes('tata') ? 0 : 1;
      const bIsTata = b.company.toLowerCase().includes('tata') ? 0 : 1;
      if (aIsTata !== bIsTata) return aIsTata - bIsTata;

      const compAMin = rows.filter(r => r.company === a.company).reduce((min, r) => Math.min(min, extractPriceNum(r.price)), Infinity);
      const compBMin = rows.filter(r => r.company === b.company).reduce((min, r) => Math.min(min, extractPriceNum(r.price)), Infinity);
      if (a.company !== b.company) return compAMin - compBMin;
      return extractPriceNum(a.price) - extractPriceNum(b.price);
    });

    return (
      <View className="bg-white rounded-xl mb-4 overflow-hidden" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row items-center p-3 border-b border-gray-200" style={{ gap: 8.0 }}>
          <Icon color="#2563eb" size={18} />
          <Text className="text-sm font-semibold text-gray-800 flex-1">{title} <Text className="text-blue-600 font-bold">{searchInfo?.feature}</Text></Text>
        </View>

        {/* Table Header */}
        <View className="flex-row bg-blue-900 px-3 py-2">
          <Text className="text-white text-[10px] font-bold uppercase flex-1">Company</Text>
          <Text className="text-white text-[10px] font-bold uppercase flex-1">Model</Text>
          <Text className="text-white text-[10px] font-bold uppercase w-24">Variant</Text>
          <Text className="text-white text-[10px] font-bold uppercase w-20 text-right">Price (L)</Text>
        </View>

        {/* Table Rows */}
        <ScrollView style={{ maxHeight: 400 }} nestedScrollEnabled={true} bounces={false}>
          {sortedRows.map((row, i) => {
            const isTata = row.company.toLowerCase().includes('tata');
            return (
              <View
                key={i}
                className={`flex-row px-3 py-2.5 border-b border-gray-100 ${isTata ? 'bg-blue-50' : i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                style={isTata ? { borderLeftWidth: 2, borderLeftColor: '#2563eb' } : {}}
              >
                <Text className={`text-xs flex-1 ${isTata ? 'font-bold text-blue-800' : 'text-gray-700'}`} numberOfLines={2}>{row.company}</Text>
                <Text className={`text-xs flex-1 ${isTata ? 'font-semibold text-blue-700' : 'text-gray-600'}`} numberOfLines={2}>{row.model}</Text>
                <Text className={`text-xs w-24 ${isTata ? 'text-blue-700' : 'text-gray-600'}`} numberOfLines={2}>{row.variant}</Text>
                <Text className="text-xs font-bold text-blue-600 w-20 text-right">{row.price}</Text>
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center mx-4 mt-4 mb-3 pb-2 border-b-2 border-blue-600" style={{ gap: 8.0 }}>
        <Tag color="#2563eb" size={22} />
        <Text className="text-xl text-gray-800 font-bold">Search by Features</Text>
      </View>

      {/* Filters */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-4 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        {/* Category Selector */}
        <View className="mb-4">
          <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
            <Layers color="#2563eb" size={14} />
            <Text className="text-xs font-semibold text-gray-600 uppercase">Select Category</Text>
          </View>
          {categoriesLoading ? (
            <View className="flex-row items-center py-2" style={{ gap: 8.0 }}>
              <ActivityIndicator color="#2563eb" size="small" />
              <Text className="text-gray-500 text-sm">Loading categories...</Text>
            </View>
          ) : (
            <TouchableOpacity 
              onPress={() => { setPickerSearch(""); setOpenModalType("category"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedCategory ? 'text-gray-800' : 'text-gray-400'}`}>
                {selectedCategory || "Select Category"}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          )}
        </View>

        {/* Feature Selector */}
        <View className="mb-4">
          <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
            <Settings color="#2563eb" size={14} />
            <Text className="text-xs font-semibold text-gray-600 uppercase">Select Feature</Text>
          </View>
          {featuresLoading ? (
            <View className="flex-row items-center py-2" style={{ gap: 8.0 }}>
              <ActivityIndicator color="#2563eb" size="small" />
              <Text className="text-gray-500 text-sm">Loading features...</Text>
            </View>
          ) : !selectedCategory ? (
            <Text className="text-gray-400 text-sm italic">Select a category first</Text>
          ) : (
            <TouchableOpacity 
              onPress={() => { setPickerSearch(""); setOpenModalType("feature"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedFeature ? 'text-gray-800' : 'text-gray-400'}`}>
                {selectedFeature || "Select Feature"}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          )}
        </View>

        {/* Feature Value Selector (if available) */}
        {featureValues.length > 0 && (
          <View className="mb-4">
            <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
              <Settings color="#2563eb" size={14} />
              <Text className="text-xs font-semibold text-gray-600 uppercase">Select Value</Text>
            </View>
            {featureValuesLoading ? (
              <View className="flex-row items-center py-2" style={{ gap: 8.0 }}>
                <ActivityIndicator color="#2563eb" size="small" />
                <Text className="text-gray-500 text-sm">Loading values...</Text>
              </View>
            ) : (
              <TouchableOpacity 
                onPress={() => { setPickerSearch(""); setOpenModalType("value"); }}
                className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
              >
                <Text className={`text-sm font-medium ${selectedFeatureValue ? 'text-gray-800' : 'text-gray-400'}`}>
                  {selectedFeatureValue || "Select Value"}
                </Text>
                <ChevronDown color="#6b7280" size={16} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Search Button */}
        <TouchableOpacity
          onPress={fetchData}
          disabled={loading || !selectedCategory || !selectedFeature}
          className={`flex-row items-center justify-center p-3 rounded-lg ${loading || !selectedCategory || !selectedFeature ? 'bg-blue-300' : 'bg-blue-600'}`}
        >
          {loading ? <ActivityIndicator color="#fff" size="small" /> : <Search color="#fff" size={16} />}
          <Text className="text-white font-bold ml-2">Search Cars</Text>
        </TouchableOpacity>
      </View>

      {/* Loading */}
      {loading && (
        <View className="py-10 items-center">
          <ActivityIndicator color="#2563eb" size="large" />
          <Text className="text-gray-500 mt-2 text-sm">Finding the best cars...</Text>
        </View>
      )}

      {/* Info Banner */}
      {searchInfo && !loading && (
        <View className="mx-4 bg-blue-50 border-l-4 border-blue-600 p-3 rounded-r-lg mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 pr-2">
            <Car color="#2563eb" size={18} />
            <Text className="text-sm text-gray-800 ml-2">
              Exploring cars with <Text className="font-bold text-blue-600">{searchInfo.feature}</Text> under <Text className="font-bold text-blue-600">{searchInfo.category}</Text>
            </Text>
          </View>
          {/* menu4Result && (
            <TouchableOpacity
              onPress={exportToExcel}
              className="flex-row items-center px-2 py-1.5 bg-green-600 rounded-lg" style={{ gap: 4.0 }}
            >
              <FileSpreadsheet color="#fff" size={12} />
              <Text className="text-xs font-bold text-white">Excel</Text>
            </TouchableOpacity>
          ) */}
        </View>
      )}

      {/* Results */}
      {menu4Result && !loading && (
        <View className="mx-4">
          {renderTable(menu4Result.company_min, "Min. Price starting for Feature", BarChart2)}
          {renderTable(menu4Result.model_min, "Model-wise Min. Price for Feature", IndianRupee)}
        </View>
      )}

      {/* No Results */}
      {!loading && menu4Result && menu4Result.company_min.length === 0 && menu4Result.model_min.length === 0 && (
        <View className="mx-4 items-center py-10 bg-white rounded-xl " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
          <Text className="text-gray-500 text-sm">No cars found with the selected feature. Try different criteria!</Text>
        </View>
      )}

      <View className="h-2" />
      
      {/* Dropdown Modal */}
      {openModalType !== "" && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpenModalType("")}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <Text className="text-base font-bold text-gray-800">
                  {openModalType === "category" ? "Select Category" : openModalType === "feature" ? "Select Feature" : "Select Value"}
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
                {openModalType === "category" && categories.filter(c => c.toLowerCase().includes(pickerSearch.toLowerCase())).map(cat => (
                  <TouchableOpacity key={cat} onPress={() => { setSelectedCategory(cat); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedCategory === cat ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedCategory === cat ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{cat}</Text>
                  </TouchableOpacity>
                ))}
                {openModalType === "feature" && features.filter(f => f.toLowerCase().includes(pickerSearch.toLowerCase())).map(f => (
                  <TouchableOpacity key={f} onPress={() => { setSelectedFeature(f); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedFeature === f ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedFeature === f ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{f}</Text>
                  </TouchableOpacity>
                ))}
                {openModalType === "value" && featureValues.filter(v => v.toLowerCase().includes(pickerSearch.toLowerCase())).map(v => (
                  <TouchableOpacity key={v} onPress={() => { setSelectedFeatureValue(v); setOpenModalType(""); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedFeatureValue === v ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedFeatureValue === v ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{v}</Text>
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
