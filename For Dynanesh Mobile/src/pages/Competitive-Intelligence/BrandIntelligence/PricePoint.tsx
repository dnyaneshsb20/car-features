// @ts-nocheck
import React, { useEffect, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Platform, Modal, TextInput, FlatList, Alert
} from "react-native";
import axios from "axios";
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Search, BarChart2, Layers, IndianRupee, FileSpreadsheet,
  CheckCircle, XCircle, ChevronDown, ChevronUp, Filter, X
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

interface FeatureList {
  available: string[];
  not_available: string[];
  values?: Record<string, string>;
  categorized_features: Record<string, string[]>;
}

interface Variant {
  variant: string;
  price: number;
  features: FeatureList;
}

interface CarData {
  car: string;
  oem: string;
  variants: Variant[];
  categorized_features?: Record<string, string[]>;
}

interface PriceRange {
  label: string;
  min: number;
  max?: number;
}

export default function PricePoint({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [segments, setSegments] = useState<string[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<string>("");
  const [selectedRange, setSelectedRange] = useState<string>("");
  const [cars, setCars] = useState<CarData[]>([]);
  const [searchInfo, setSearchInfo] = useState<{ segment: string; range: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [dynamicRanges, setDynamicRanges] = useState<PriceRange[]>([]);
  const [featureMap, setFeatureMap] = useState<Record<string, string[]>>({});
  const [featureToCategory, setFeatureToCategory] = useState<Record<string, Record<string, string>>>({});
  const [visibleFeatures, setVisibleFeatures] = useState<Record<string, string[]>>({});
  const [tempFeatures, setTempFeatures] = useState<Record<string, string[]>>({});
  const [selectedCategories, setSelectedCategories] = useState<Record<string, string[]>>({});
  const [tempCategories, setTempCategories] = useState<Record<string, string[]>>({});
  const [filterSearch, setFilterSearch] = useState<string>("");
  const [catSearch, setCatSearch] = useState<string>("");
  const [segmentsLoading, setSegmentsLoading] = useState<boolean>(true);
  const [rangesLoading, setRangesLoading] = useState<boolean>(false);

  const [openModalKey, setOpenModalKey] = useState<string>("");
  const [openModalType, setOpenModalType] = useState<"category" | "features" | "segment" | "range" | "">("");
  const [pickerSearch, setPickerSearch] = useState<string>("");

  useEffect(() => {
    setSegmentsLoading(true);
    axios.post(`${BASE_URL}/first-dropdown`, { type: "segment", vehicle_type: vehicleType })
      .then(res => {
        setSegments([...res.data].sort((a, b) => a.localeCompare(b)));
        setSegmentsLoading(false);
      })
      .catch(() => setSegmentsLoading(false));
  }, [vehicleType]);

  useEffect(() => {
    if (!selectedSegment) return;
    setRangesLoading(true);
    axios.post(`${BASE_URL}/second-dropdown`, { type: "segment", type_name: selectedSegment, vehicle_type: vehicleType })
      .then(res => {
        setDynamicRanges(res.data);
        setRangesLoading(false);
      })
      .catch(() => setRangesLoading(false));
  }, [selectedSegment, vehicleType]);

  const fetchCars = () => {
    if (!selectedSegment || !selectedRange) return;
    setCars([]);
    setLoading(true);
    const range = dynamicRanges[Number(selectedRange)];
    axios.post(`${BASE_URL}/search_by_segment_price`, {
      module: "menu1", action: "cars", vehicle_type: vehicleType,
      segment: selectedSegment, min_price: range.min, max_price: range.max ?? 1000
    })
      .then(res => {
        const data: CarData[] = res.data;
        const map: Record<string, string[]> = {};
        const temp: Record<string, string[]> = {};
        const cats: Record<string, string[]> = {};

        data.forEach((car) => {
          const key = car.car + "_" + car.oem;
          const categorized: Record<string, string[]> = {};
          car.variants.forEach(v => {
            Object.entries(v.features.categorized_features || {}).forEach(([cat, feats]) => {
              if (!categorized[cat]) categorized[cat] = [];
              feats.forEach(f => { if (!categorized[cat].includes(f)) categorized[cat].push(f); });
            });
          });
          car.categorized_features = categorized;

          const sortedAllFeatures: string[] = [];
          const seen = new Set<string>();
          Object.keys(categorized).sort((a, b) => a.localeCompare(b)).forEach(cat => {
            if (cat.toLowerCase() === "price" || cat.toLowerCase() === "tag") return;
            [...categorized[cat]].sort((a, b) => a.localeCompare(b)).forEach(f => {
              if (!seen.has(f)) { sortedAllFeatures.push(f); seen.add(f); }
            });
          });

          const allFeaturesRaw = [...new Set(car.variants.flatMap(v => [...v.features.available, ...v.features.not_available]))];
          allFeaturesRaw.sort((a, b) => a.localeCompare(b)).forEach(f => {
            if (!seen.has(f) && f.toLowerCase() !== "tag") { sortedAllFeatures.push(f); seen.add(f); }
          });

          const allCats = Object.keys(categorized).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag').sort();

          const featToCat: Record<string, string> = {};
          Object.entries(categorized).forEach(([cat, feats]) => { feats.forEach(f => { featToCat[f] = cat; }); });

          map[key] = sortedAllFeatures;
          temp[key] = [...sortedAllFeatures];
          cats[key] = allCats;
          setFeatureToCategory(prev => ({ ...prev, [key]: featToCat }));
        });

        setCars(data);
        setFeatureMap(map);
        setVisibleFeatures({ ...temp });
        setTempFeatures({ ...temp });
        setSelectedCategories(cats);
        setTempCategories(cats);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const openModal = (key: string, type: "category" | "features") => {
    setOpenModalKey(key);
    setOpenModalType(type);
    if (type === "category") {
      setTempCategories(prev => ({ ...prev, [key]: selectedCategories[key] || [] }));
      setCatSearch("");
    } else {
      setFilterSearch("");
    }
  };

  const closeModal = () => {
    setOpenModalKey("");
    setOpenModalType("");
  };

  const exportToExcel = async () => {
    try {
      let csvContent = "";
      
      const sortedCars = [...cars].sort((a, b) => {
        const aIsTata = a.oem.toLowerCase().includes('tata') ? 0 : 1;
        const bIsTata = b.oem.toLowerCase().includes('tata') ? 0 : 1;
        return aIsTata - bIsTata;
      });

      sortedCars.forEach(car => {
        const key = car.car + "_" + car.oem;
        const allFeaturesRaw = (key in visibleFeatures) ? visibleFeatures[key] : (featureMap[key] || []);
        const sortedVariants = [...car.variants].sort((a, b) => a.price - b.price);
        
        csvContent += `OEM: ${car.oem} | Model: ${car.car}\n`;
        csvContent += "Variant,Price (Lakh),Tag";
        allFeaturesRaw.forEach(f => {
          csvContent += `,"${f.replace(/"/g, '""')}"`;
        });
        csvContent += "\n";

        sortedVariants.forEach(v => {
          csvContent += `"${v.variant}",${v.price},"${v.features.values?.["Tag"] || ''}"`;
          allFeaturesRaw.forEach(f => {
            const isAvailable = v.features.available.includes(f);
            const val = v.features.values?.[f];
            let cellValue = "";
            if (val) {
              cellValue = val;
            } else if (isAvailable) {
              cellValue = "Yes";
            } else {
              cellValue = "No";
            }
            csvContent += `,"${cellValue.replace(/"/g, '""')}"`;
          });
          csvContent += "\n";
        });
        csvContent += "\n\n";
      });

      const fileName = `PricePoint_${searchInfo?.segment || 'Export'}.csv`.replace(/\s+/g, '_');
      const fileUri = FileSystem.documentDirectory + fileName;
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

  const getFeatureCategory = (key: string, feature: string, car: CarData) => {
    const selectedCats = selectedCategories[key] || [];
    if (selectedCats.length > 0) {
      for (const cat of selectedCats) {
        if ((car.categorized_features![cat] || []).includes(feature)) return cat;
      }
    }
    return featureToCategory[key]?.[feature] || "Other";
  };

  const getCatColorRgba = (cat: string, opacity = 0.08) => {
    const hex = DIM_COLORS[cat] || '#1f2937';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${opacity})`;
  };

  const renderCarCard = ({ item: car }: { item: CarData }) => {
    const key = car.car + "_" + car.oem;
    let allFeatures = featureMap[key] || [];
    if (visibleFeatures[key] && visibleFeatures[key].length > 0) {
      const allowed = new Set(visibleFeatures[key]);
      allFeatures = allFeatures.filter(f => allowed.has(f));
    }

    const allFeaturesRaw = featureMap[key] || [];

    const categoryGroups: { name: string; count: number }[] = [];
    let currentCat = "";
    let currentCount = 0;
    allFeatures.forEach(feature => {
      const cat = getFeatureCategory(key, feature, car);
      if (cat !== currentCat) {
        if (currentCat !== "") categoryGroups.push({ name: currentCat, count: currentCount });
        currentCat = cat;
        currentCount = 1;
      } else {
        currentCount++;
      }
    });
    if (currentCat !== "") categoryGroups.push({ name: currentCat, count: currentCount });

    const allCats = Object.keys(car.categorized_features || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag');
    const selectedCatCount = (selectedCategories[key] || []).length;
    const allCatCount = allCats.length;
    const totalFeatForSelected = new Set((selectedCategories[key] || []).flatMap(cat => car.categorized_features![cat] || [])).size;

    const sortedVariants = [...car.variants].sort((a, b) => a.price - b.price);

    const leftColRef = React.createRef<ScrollView>();

    return (
      <View className="mx-4 mb-6 bg-white rounded-xl border border-gray-200 overflow-hidden" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row justify-between items-center bg-white p-3 border-b-2 border-blue-600">
          <View>
            <Text className="text-base font-bold">
              <Text className="text-blue-600 font-extrabold">{car.oem} </Text>
              <Text className="text-gray-800">{car.car}</Text>
            </Text>
            <View className="flex-row mt-1" style={{ gap: 8.0 }}>
              <View className="px-2 py-0.5 bg-gray-100 rounded-full">
                <Text className="text-xs font-medium text-gray-600">{car.variants.length} Variants</Text>
              </View>
              <View className="px-2 py-0.5 bg-gray-100 rounded-full">
                <Text className="text-xs font-medium text-gray-600">{allFeatures.length} Features</Text>
              </View>
            </View>
          </View>

          <View className="flex-row " style={{ gap: 8.0 }}>
            <TouchableOpacity
              onPress={() => openModal(key, 'category')}
              className="flex-row items-center px-2 py-1.5 border border-gray-200 rounded-lg bg-white" style={{ gap: 4.0 }}
            >
              <Filter color="#374151" size={12} />
              <Text className="text-xs font-medium text-gray-700">
                Cat: {selectedCatCount === allCatCount ? "All" : selectedCatCount}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openModal(key, 'features')}
              disabled={(selectedCategories[key] || []).length === 0}
              className={`flex-row items-center px-2 py-1.5 border rounded-lg ${(selectedCategories[key] || []).length === 0 ? 'border-gray-100 bg-gray-50' : 'border-gray-200 bg-white'}`} style={{ gap: 4.0 }}
            >
              <Filter color={(selectedCategories[key] || []).length === 0 ? "#9ca3af" : "#374151"} size={12} />
              <Text className={`text-xs font-medium ${(selectedCategories[key] || []).length === 0 ? 'text-gray-400' : 'text-gray-700'}`}>
                Feat: {(!visibleFeatures[key] || allFeaturesRaw.length === totalFeatForSelected) ? "All" : allFeaturesRaw.length}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ maxHeight: 400, flexDirection: 'row' }}>
          <View style={{ width: 112, zIndex: 10, backgroundColor: 'white', borderRightWidth: 1, borderRightColor: '#e2e8f0' }}>
            <View style={{ height: 62, backgroundColor: '#f8fafc', justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: '#e2e8f0' }}>
              <Text className="text-xs font-bold text-gray-700">Variant</Text>
            </View>
            <ScrollView
              ref={leftColRef}
              showsVerticalScrollIndicator={false}
              scrollEnabled={false}
              bounces={false}
            >
              {sortedVariants.map((v, j) => (
                <View key={j} style={{ height: 60 }} className="px-1 py-1 border-b border-gray-100 justify-center items-center bg-white">
                  <Text className="text-[10px] font-bold text-gray-800 text-center" numberOfLines={2}>{v.variant}</Text>
                  <View className="flex-row items-center mt-0.5" style={{ gap: 2.0 }}>
                    <IndianRupee color="#2563eb" size={9} />
                    <Text className="text-[10px] font-bold text-blue-600">{v.price} L</Text>
                  </View>
                  {v.features.values?.["Tag"] && (
                    <View className="mt-0.5 bg-blue-100 px-1.5 py-0.5 rounded-full">
                      <Text className="text-[8px] font-bold text-blue-700 uppercase">{v.features.values["Tag"]}</Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          </View>

          <ScrollView horizontal bounces={false} showsHorizontalScrollIndicator={true} style={{ flex: 1 }}>
            <View>
              <View style={{ height: 62, zIndex: 10, backgroundColor: 'white' }}>
                <View className="flex-row" style={{ backgroundColor: '#f8fafc' }}>
                  {categoryGroups.map((group, idx) => {
                    const catColor = DIM_COLORS[group.name] || '#1e3a8a';
                    const colWidth = group.count * 80;
                    return (
                      <View key={idx} style={{ width: colWidth, backgroundColor: getCatColorRgba(group.name, 0.08), borderTopWidth: 3, borderTopColor: catColor, borderRightWidth: 1, borderRightColor: '#e2e8f0' }}>
                        <Text style={{ color: catColor }} className="text-[9px] font-extrabold uppercase text-center py-2 px-1">{group.name}</Text>
                      </View>
                    );
                  })}
                </View>
                <View className="flex-row border-b-2 border-gray-200" style={{ backgroundColor: '#f8fafc' }}>
                  {allFeatures.map((feature, idx) => {
                    const category = getFeatureCategory(key, feature, car);
                    const clr = DIM_COLORS[category] || '#1f2937';
                    return (
                      <View key={idx} style={{ width: 80, height: 32, backgroundColor: getCatColorRgba(category, 0.08), borderRightWidth: 1, borderRightColor: '#e2e8f0', borderBottomWidth: 2, borderBottomColor: clr, justifyContent: 'center' }}>
                        <Text style={{ color: clr }} className="text-[9px] font-semibold text-center px-1" numberOfLines={2}>{feature}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              <ScrollView
                nestedScrollEnabled={true}
                bounces={false}
                showsVerticalScrollIndicator={true}
                style={{ maxHeight: 338 }}
                onScroll={(e) => leftColRef.current?.scrollTo({ y: e.nativeEvent.contentOffset.y, animated: false })}
                scrollEventThrottle={16}
              >
                {sortedVariants.map((v, j) => (
                  <View key={j} className="flex-row border-b border-gray-100" style={{ height: 60 }}>
                    {allFeatures.map((feature, fidx) => {
                      const category = getFeatureCategory(key, feature, car);
                      const isAvailable = v.features.available.includes(feature);
                      const val = v.features.values?.[feature];
                      return (
                        <View key={fidx} style={{ width: 80, backgroundColor: getCatColorRgba(category, 0.05), borderRightWidth: 1, borderRightColor: '#f1f5f9' }} className="justify-center items-center">
                          {val ? (
                            <Text className="text-[9px] font-bold text-gray-800 text-center px-0.5" numberOfLines={3}>{val}</Text>
                          ) : isAvailable ? (
                            <CheckCircle color="#22c55e" size={14} />
                          ) : (
                            <XCircle color="#ef4444" size={14} />
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </ScrollView>
            </View>
          </ScrollView>
        </View>
      </View>
    );
  };

  const headerComponent = (
    <View>
      <View className="flex-row items-center mx-4 mt-4 mb-3 pb-2 border-b-2 border-blue-600" style={{ gap: 8.0 }}>
        <BarChart2 color="#2563eb" size={22} />
        <Text className="text-xl text-gray-800 font-bold">Search by Segment & Price</Text>
      </View>
      <View className="bg-white mx-4 rounded-xl p-4 mb-4 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="mb-4">
          <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
            <Layers color="#2563eb" size={14} />
            <Text className="text-xs font-semibold text-gray-600 uppercase">Select Segment</Text>
          </View>
          {segmentsLoading ? (
            <View className="flex-row items-center py-2" style={{ gap: 8.0 }}>
              <ActivityIndicator color="#2563eb" size="small" />
              <Text className="text-gray-500 text-sm">Loading...</Text>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => { setPickerSearch(""); setOpenModalType("segment"); }}
              className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
            >
              <Text className={`text-sm font-medium ${selectedSegment ? 'text-gray-800' : 'text-gray-400'}`}>
                {selectedSegment || "Select Segment"}
              </Text>
              <ChevronDown color="#6b7280" size={16} />
            </TouchableOpacity>
          )}
        </View>
        <View className="mb-4">
          <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
            <IndianRupee color="#2563eb" size={14} />
            <Text className="text-xs font-semibold text-gray-600 uppercase">Select Price Range</Text>
          </View>
          <TouchableOpacity
            onPress={() => { setPickerSearch(""); setOpenModalType("range"); }}
            className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300"
          >
            <Text className={`text-sm font-medium ${selectedRange ? 'text-gray-800' : 'text-gray-400'}`}>
              {dynamicRanges[parseInt(selectedRange)]?.label || "Select Range"}
            </Text>
            <ChevronDown color="#6b7280" size={16} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={fetchCars}
          disabled={loading || !selectedSegment}
          className={`flex-row items-center justify-center p-3 rounded-lg ${loading || !selectedSegment ? 'bg-blue-300' : 'bg-blue-600'}`}
        >
          {loading ? <ActivityIndicator color="#fff" size="small" /> : <Search color="#fff" size={16} />}
          <Text className="text-white font-bold ml-2">Search Cars</Text>
        </TouchableOpacity>
      </View>
      {loading && (
        <View className="py-10 items-center">
          <ActivityIndicator color="#2563eb" size="large" />
          <Text className="text-gray-500 mt-2 text-sm">Fetching and aligning features...</Text>
        </View>
      )}
      {!loading && cars.length > 0 && searchInfo && (
        <View className="mx-4 bg-blue-50 border-l-4 border-blue-600 p-3 rounded-r-lg mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 pr-2">
            <BarChart2 color="#2563eb" size={18} />
            <Text className="text-sm text-gray-800 ml-2">
              Showing <Text className="font-bold text-blue-600">{searchInfo.segment}</Text> in <Text className="font-bold text-blue-600">{searchInfo.range}</Text>
            </Text>
          </View>
          {/* 
          <TouchableOpacity
            onPress={exportToExcel}
            className="flex-row items-center px-2 py-1.5 bg-green-600 rounded-lg" style={{ gap: 4.0 }}
          >
            <FileSpreadsheet color="#fff" size={12} />
            <Text className="text-xs font-bold text-white">Excel</Text>
          </TouchableOpacity>
          */}
        </View>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <FlatList
        data={cars}
        keyExtractor={(item) => item.car + "_" + item.oem}
        renderItem={renderCarCard}
        ListHeaderComponent={headerComponent}
        ListFooterComponent={<View className="h-2" />}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
      />

      {/* Category Filter Modal */}
      <Modal visible={openModalType === "category" && !!openModalKey} transparent animationType="slide" onRequestClose={closeModal}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-base font-bold text-gray-800">Filter by Category</Text>
              <TouchableOpacity onPress={closeModal}><X color="#374151" size={20} /></TouchableOpacity>
            </View>

            {/* Search */}
            <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
              <Search color="#9ca3af" size={14} />
              <TextInput
                className="flex-1 ml-2 text-sm text-gray-700"
                placeholder="Search categories..."
                value={catSearch}
                onChangeText={setCatSearch}
              />
            </View>

            {/* Select/Deselect All */}
            <View className="flex-row mb-3" style={{ gap: 8.0 }}>
              <TouchableOpacity
                className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                onPress={() => {
                  const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                  if (!car) return;
                  const allC = Object.keys(car.categorized_features || {}).filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag');
                  setTempCategories(prev => ({ ...prev, [openModalKey]: allC }));
                }}
              >
                <Text className="text-xs font-semibold text-gray-700">Select All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                onPress={() => setTempCategories(prev => ({ ...prev, [openModalKey]: [] }))}
              >
                <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
              </TouchableOpacity>
            </View>

            {/* Category List */}
            <ScrollView>
              {(() => {
                const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                if (!car) return null;
                return Object.keys(car.categorized_features || {})
                  .filter(c => c.toLowerCase() !== 'price' && c.toLowerCase() !== 'tag')
                  .sort()
                  .filter(c => c.toLowerCase().includes(catSearch.toLowerCase()))
                  .map(cat => {
                    const isChecked = (tempCategories[openModalKey] || []).includes(cat);
                    const catColor = DIM_COLORS[cat] || '#374151';
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => {
                          setTempCategories(prev => {
                            const current = prev[openModalKey] || [];
                            return { ...prev, [openModalKey]: isChecked ? current.filter(c => c !== cat) : [...current, cat] };
                          });
                        }}
                        className="flex-row items-center py-2.5 border-b border-gray-100" style={{ gap: 12.0 }}
                      >
                        <View className={`w-4 h-4 rounded border-2 items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                          {isChecked && <Text className="text-white text-[10px] font-bold">✓</Text>}
                        </View>
                        <View className="w-2 h-5 rounded-sm mr-1" style={{ backgroundColor: catColor }} />
                        <Text className="text-sm font-semibold" style={{ color: catColor }}>{cat}</Text>
                      </TouchableOpacity>
                    );
                  });
              })()}
            </ScrollView>

            {/* Apply Button */}
            <TouchableOpacity
              className={`mt-3 py-3 rounded-xl items-center ${(tempCategories[openModalKey] || []).length === 0 ? 'bg-blue-300' : 'bg-blue-600'}`}
              disabled={(tempCategories[openModalKey] || []).length === 0}
              onPress={() => {
                const currentCats = tempCategories[openModalKey] || [];
                const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                if (!car) { closeModal(); return; }
                const allFeaturesInCats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                setSelectedCategories(prev => ({ ...prev, [openModalKey]: currentCats }));
                setVisibleFeatures(prev => ({ ...prev, [openModalKey]: allFeaturesInCats }));
                setTempFeatures(prev => ({ ...prev, [openModalKey]: allFeaturesInCats }));
                closeModal();
              }}
            >
              <Text className="text-white font-bold">Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Feature Filter Modal */}
      <Modal visible={openModalType === "features" && !!openModalKey} transparent animationType="slide" onRequestClose={closeModal}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-2xl p-4 max-h-[75%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-base font-bold text-gray-800">Filter Features</Text>
              <TouchableOpacity onPress={closeModal}><X color="#374151" size={20} /></TouchableOpacity>
            </View>

            {/* Search */}
            <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
              <Search color="#9ca3af" size={14} />
              <TextInput
                className="flex-1 ml-2 text-sm text-gray-700"
                placeholder="Search features..."
                value={filterSearch}
                onChangeText={setFilterSearch}
              />
            </View>

            {/* Select/Deselect All */}
            <View className="flex-row mb-3" style={{ gap: 8.0 }}>
              <TouchableOpacity
                className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                onPress={() => {
                  const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                  if (!car) return;
                  const currentCats = selectedCategories[openModalKey] || [];
                  const feats = currentCats.flatMap(cat => car.categorized_features![cat] || []);
                  setTempFeatures(prev => ({ ...prev, [openModalKey]: [...new Set([...(prev[openModalKey] || []), ...feats])] }));
                }}
              >
                <Text className="text-xs font-semibold text-gray-700">Select All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center"
                onPress={() => {
                  const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                  if (!car) return;
                  const currentCats = selectedCategories[openModalKey] || [];
                  const featsToClear = new Set(currentCats.flatMap(cat => car.categorized_features![cat] || []));
                  setTempFeatures(prev => ({ ...prev, [openModalKey]: (prev[openModalKey] || []).filter(f => !featsToClear.has(f)) }));
                }}
              >
                <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
              </TouchableOpacity>
            </View>

            {/* Feature List grouped by category */}
            <ScrollView>
              {(() => {
                const car = cars.find(c => c.car + "_" + c.oem === openModalKey);
                if (!car) return null;
                const currentCats = selectedCategories[openModalKey] || [];
                const items = currentCats
                  .flatMap(cat => (car.categorized_features![cat] || []).map(f => ({ feature: f, category: cat })))
                  .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                  .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()));

                return items.map((item, idx) => {
                  const showHeader = idx === 0 || item.category !== items[idx - 1].category;
                  const isChecked = (tempFeatures[openModalKey] || []).includes(item.feature);
                  const catColor = DIM_COLORS[item.category] || '#3b82f6';
                  return (
                    <View key={idx}>
                      {showHeader && (
                        <View className="px-2 py-1 mt-1 mb-0.5 rounded" style={{ backgroundColor: getCatColorRgba(item.category, 0.08), borderLeftWidth: 2, borderLeftColor: catColor }}>
                          <Text className="text-[9px] font-bold uppercase tracking-wider" style={{ color: catColor }}>{item.category}</Text>
                        </View>
                      )}
                      <TouchableOpacity
                        onPress={() => {
                          setTempFeatures(prev => {
                            const current = prev[openModalKey] || [];
                            return { ...prev, [openModalKey]: isChecked ? current.filter(f => f !== item.feature) : [...current, item.feature] };
                          });
                        }}
                        className="flex-row items-center py-2 border-b border-gray-100" style={{ gap: 12.0 }}
                      >
                        <View className={`w-4 h-4 rounded border-2 items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                          {isChecked && <Text className="text-white text-[10px] font-bold">✓</Text>}
                        </View>
                        <Text className="text-sm text-gray-700">{item.feature}</Text>
                      </TouchableOpacity>
                    </View>
                  );
                });
              })()}
            </ScrollView>

            {/* Apply Button */}
            <TouchableOpacity
              className={`mt-3 py-3 rounded-xl items-center ${(selectedCategories[openModalKey] || []).length === 0 || (tempFeatures[openModalKey] || []).length === 0 ? 'bg-blue-300' : 'bg-blue-600'}`}
              disabled={(selectedCategories[openModalKey] || []).length === 0 || (tempFeatures[openModalKey] || []).length === 0}
              onPress={() => {
                setVisibleFeatures(prev => ({ ...prev, [openModalKey]: [...(tempFeatures[openModalKey] || [])] }));
                closeModal();
              }}
            >
              <Text className="text-white font-bold">Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Segment / Range Modals */}
      {(openModalType === "segment" || openModalType === "range") && (
        <Modal visible transparent animationType="slide" onRequestClose={closeModal}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <Text className="text-base font-bold text-gray-800">
                  {openModalType === "segment" ? "Select Segment" : "Select Price Range"}
                </Text>
                <TouchableOpacity onPress={closeModal}>
                  <Text className="text-gray-500 font-bold text-lg">✕</Text>
                </TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={pickerSearch} onChangeText={setPickerSearch} />
              </View>
              <ScrollView>
                {openModalType === "segment" && segments.filter(s => s.toLowerCase().includes(pickerSearch.toLowerCase())).map(seg => (
                  <TouchableOpacity key={seg} onPress={() => { setSelectedSegment(seg); closeModal(); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedSegment === seg ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedSegment === seg ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{seg}</Text>
                  </TouchableOpacity>
                ))}
                {openModalType === "range" && dynamicRanges.filter(r => r.label.toLowerCase().includes(pickerSearch.toLowerCase())).map((range, idx) => (
                  <TouchableOpacity key={idx} onPress={() => { setSelectedRange(idx.toString()); closeModal(); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedRange === idx.toString() ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedRange === idx.toString() ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{range.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

    </View>
  );
}
