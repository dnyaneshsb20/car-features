// @ts-nocheck
import React, { useEffect, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  TextInput, Modal, Platform
} from "react-native";
import axios from "axios";
import {
  Search, BarChart2, ChevronRight, XCircle, Settings,
  Star, Layers, Filter, X, ChevronDown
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

const BUCKET_PALETTES = [
  { bg: '#eff6ff', border: '#3b82f6', text: '#1e3a8a' },
  { bg: '#f0f9ff', border: '#0ea5e9', text: '#0c4a6e' },
  { bg: '#eef2ff', border: '#6366f1', text: '#312e81' },
  { bg: '#f8fafc', border: '#64748b', text: '#1e293b' },
  { bg: '#ecfeff', border: '#06b6d4', text: '#164e63' },
  { bg: '#dbeafe', border: '#2563eb', text: '#1e40af' },
  { bg: '#e0f2fe', border: '#0284c7', text: '#075985' },
  { bg: '#e0e7ff', border: '#4f46e5', text: '#3730a3' },
];

interface CarData {
  car_model: string;
  company: string[];
  features_by_price: Record<string, string[]>;
  categorized_features?: Record<string, string[]>;
}

export default function FeaturePriceBucket({ vehicleType = "ICE" }: { vehicleType?: string }) {
  const [segments, setSegments] = useState<string[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<string>("");
  const [featuresData, setFeaturesData] = useState<{ data: CarData[] } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [segmentsLoading, setSegmentsLoading] = useState<boolean>(true);
  const [expandedCarKey, setExpandedCarKey] = useState<string | null>(null);
  const [selectedBuckets, setSelectedBuckets] = useState<Record<string, string>>({});
  const [featureSearch, setFeatureSearch] = useState<string>("");
  const [segmentModalOpen, setSegmentModalOpen] = useState<boolean>(false);
  const [pickerSearch, setPickerSearch] = useState<string>("");
  const [filterType, setFilterType] = useState<'features' | 'specs' | null>(null);
  const [visibleFeatures, setVisibleFeatures] = useState<Record<string, string[]>>({});
  const [tempFeatures, setTempFeatures] = useState<Record<string, string[]>>({});
  const [selectedCategories, setSelectedCategories] = useState<Record<string, string[]>>({});
  const [featureToCategory, setFeatureToCategory] = useState<Record<string, Record<string, string>>>({});

  // Modal state
  const [modalCarKey, setModalCarKey] = useState<string>("");
  const [modalType, setModalType] = useState<"category" | "features" | "">("");
  const [catSearch, setCatSearch] = useState<string>("");
  const [filterSearch, setFilterSearch] = useState<string>("");

  useEffect(() => {
    setSegmentsLoading(true);
    setSelectedSegment("");
    setFeaturesData(null);
    axios.post(`${BASE_URL}/first-dropdown`, { type: "tab3-segment", vehicle_type: vehicleType })
      .then(res => {
        setSegments([...res.data.segments].sort((a, b) => a.localeCompare(b)));
        setSegmentsLoading(false);
      })
      .catch(() => setSegmentsLoading(false));
  }, [vehicleType]);

  const fetchFeatures = () => {
    if (!selectedSegment) return;
    setLoading(true);
    setFeaturesData(null);
    setExpandedCarKey(null);
    setFeatureSearch("");

    axios.post(`${BASE_URL}/car_feature_comparison`, {
      module: "tab3", action: "features", vehicle_type: vehicleType, segment: selectedSegment
    })
      .then(res => {
        const sortedData = [...res.data.data].sort((a, b) => {
          const aT = a.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
          const bT = b.company.some(c => c.toLowerCase().includes('tata')) ? 0 : 1;
          if (aT !== bT) return aT - bT;
          return a.car_model.localeCompare(b.car_model);
        });

        const featToCatMap: Record<string, Record<string, string>> = {};
        const initialCats: Record<string, string[]> = {};
        const initialVisible: Record<string, string[]> = {};
        const initialTemp: Record<string, string[]> = {};
        const initialBuckets: Record<string, string> = {};

        sortedData.forEach(car => {
          const oem = (car.company && car.company[0]) || "unknown";
          const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
          const map: Record<string, string> = {};
          const categorized = car.categorized_features;

          if (categorized) {
            const cleanCat: Record<string, string[]> = {};
            Object.entries(categorized).forEach(([cat, feats]) => {
              if (cat.toLowerCase() !== "tag" && cat.toLowerCase() !== "tags") {
                cleanCat[cat] = feats as string[];
              }
            });
            car.categorized_features = cleanCat;
            const allFeats = Object.values(cleanCat).flat();

            initialCats[carKey] = Object.keys(cleanCat);
            initialVisible[carKey] = allFeats;
            initialTemp[carKey] = allFeats;

            Object.entries(cleanCat).forEach(([cat, feats]) => {
              (feats as string[]).forEach(f => { map[f] = cat; });
            });

            const validBuckets = Object.entries(car.features_by_price)
              .filter(([, feats]) => (feats as string[]).filter(f => !f.toLowerCase().startsWith("tag:")).length > 0);
            if (validBuckets.length > 0) initialBuckets[carKey] = validBuckets[0][0];
          }
          featToCatMap[carKey] = map;
        });

        setFeaturesData({ data: sortedData });
        setFeatureToCategory(featToCatMap);
        setSelectedCategories(initialCats);
        setVisibleFeatures(initialVisible);
        setTempFeatures(initialTemp);
        setSelectedBuckets(initialBuckets);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const getFilteredFeatures = (features: string[], carKey: string, applySearch = true) => {
    let filtered = features.filter(f => !f.toLowerCase().startsWith("tag:"));
    if (visibleFeatures[carKey]) {
      const allowed = new Set(visibleFeatures[carKey]);
      filtered = filtered.filter(f => allowed.has(f));
    }
    if (filterType === 'features') filtered = filtered.filter(f => !f.includes(':'));
    else if (filterType === 'specs') filtered = filtered.filter(f => f.includes(':'));
    if (applySearch && featureSearch.trim()) {
      filtered = filtered.filter(f => f.toLowerCase().includes(featureSearch.toLowerCase()));
    }
    return [...filtered].sort((a, b) => {
      const catA = featureToCategory[carKey]?.[a] || "Other";
      const catB = featureToCategory[carKey]?.[b] || "Other";
      if (catA !== catB) return catA.localeCompare(catB);
      return a.localeCompare(b);
    });
  };

  const getTotalFeatures = (car: CarData) => {
    const sum = Object.values(car.features_by_price || {}).reduce((s, feats) => {
      return s + (feats as string[]).filter(f => !f.toLowerCase().startsWith("tag:")).length;
    }, 0);
    if (sum > 0) return sum;
    if (car.categorized_features) {
      return Object.values(car.categorized_features).reduce((s, feats) =>
        s + (feats as string[]).filter(f => !f.toLowerCase().startsWith("tag:")).length, 0);
    }
    return 0;
  };

  const openModal = (carKey: string, type: "category" | "features") => {
    setModalCarKey(carKey);
    setModalType(type);
    if (type === "category") setCatSearch("");
    else setFilterSearch("");
  };

  const closeModal = () => { setModalCarKey(""); setModalType(""); };

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center mx-4 mt-4 mb-3 pb-2 border-b-2 border-blue-600" style={{ gap: 8.0 }}>
        <BarChart2 color="#2563eb" size={22} />
        <Text className="text-xl text-gray-800 font-bold">Car Feature Comparison</Text>
      </View>

      {/* Segment Selector */}
      <View className="bg-white mx-4 rounded-xl p-4 mb-4 " style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <View className="flex-row items-center mb-2" style={{ gap: 4.0 }}>
          <Layers color="#2563eb" size={14} />
          <Text className="text-xs font-semibold text-gray-600 uppercase">Select Segment</Text>
        </View>
        {segmentsLoading ? (
          <View className="flex-row items-center py-2" style={{ gap: 8.0 }}>
            <ActivityIndicator color="#2563eb" size="small" />
            <Text className="text-gray-500 text-sm">Loading segments...</Text>
          </View>
        ) : (
          <TouchableOpacity 
            onPress={() => { setPickerSearch(""); setSegmentModalOpen(true); }}
            className="flex-row items-center justify-between px-3 py-2.5 rounded-lg border bg-white border-gray-300 mb-3"
          >
            <Text className={`text-sm font-medium ${selectedSegment ? 'text-gray-800' : 'text-gray-400'}`}>
              {selectedSegment || "Select Segment"}
            </Text>
            <ChevronDown color="#6b7280" size={16} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={fetchFeatures}
          disabled={loading || !selectedSegment}
          className={`flex-row items-center justify-center p-3 rounded-lg ${loading || !selectedSegment ? 'bg-blue-300' : 'bg-blue-600'}`}
        >
          {loading ? <ActivityIndicator color="#fff" size="small" /> : <Search color="#fff" size={16} />}
          <Text className="text-white font-bold ml-2">Analyze Cars</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <View className="py-10 items-center">
          <ActivityIndicator color="#2563eb" size="large" />
          <Text className="text-gray-500 mt-2 text-sm">Analyzing features across price ranges...</Text>
        </View>
      )}

      {/* Car Cards */}
      {featuresData && !loading && featuresData.data.map((car, carIdx) => {
        const oem = (car.company && car.company[0]) || "unknown";
        const carKey = `${car.car_model}_${oem}`.toLowerCase().replace(/\s+/g, '_');
        const isExpanded = expandedCarKey === carKey;
        const totalFeatures = getTotalFeatures(car);
        const activeBucket = selectedBuckets[carKey];

        const bucketEntries = Object.entries(car.features_by_price)
          .map(([bucket, feats], idx) => ({
            bucket,
            filtered: getFilteredFeatures(feats as string[], carKey, false),
            palette: BUCKET_PALETTES[idx % BUCKET_PALETTES.length]
          }))
          .filter(e => e.filtered.length > 0);

        const filteredInActive = activeBucket
          ? getFilteredFeatures(car.features_by_price[activeBucket] || [], carKey, true)
          : [];

        const activePalette = bucketEntries.find(e => e.bucket === activeBucket)?.palette || BUCKET_PALETTES[0];

        const allCatsCount = Object.keys(car.categorized_features || {}).length;
        const selCatsCount = (selectedCategories[carKey] || []).length;

        return (
          <View key={carKey} className={`mx-4 mb-3 rounded-xl bg-white ${isExpanded ? 'border border-blue-600' : ''}`} style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
            {/* Car Header Row */}
            <TouchableOpacity
              onPress={() => {
                setExpandedCarKey(isExpanded ? null : carKey);
                setFeatureSearch("");
              }}
              className="flex-row items-center justify-between p-3"
            >
              <View className="flex-row items-center flex-1" style={{ gap: 8.0 }}>
                <View className={`w-6 h-6 rounded-lg items-center justify-center ${isExpanded ? 'bg-blue-600' : 'bg-blue-50'}`}>
                  <ChevronRight color={isExpanded ? '#fff' : '#2563eb'} size={14} style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-gray-800">{car.car_model}</Text>
                  <Text className="text-xs text-gray-500">{car.company.join(", ")}</Text>
                </View>
              </View>
              <View className="bg-blue-600 rounded-lg px-2 py-1 items-center">
                <Text className="text-white font-bold text-xs">{totalFeatures}</Text>
                <Text className="text-white text-[7px] uppercase opacity-90">features</Text>
              </View>
            </TouchableOpacity>

            {/* Expanded Content */}
            {isExpanded && (
              <View className="border-t border-gray-100 p-3">
                {/* Filter Bar */}
                <View className="flex-row mb-3" style={{ gap: 8.0 }}>
                  <TouchableOpacity
                    onPress={() => openModal(carKey, 'category')}
                    className="flex-row items-center px-2 py-1.5 border border-gray-200 rounded-lg bg-gray-50" style={{ gap: 4.0 }}
                  >
                    <Filter color="#374151" size={12} />
                    <Text className="text-xs font-medium text-gray-700">Cat: {selCatsCount === allCatsCount ? "All" : selCatsCount}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => openModal(carKey, 'features')}
                    disabled={(selectedCategories[carKey] || []).length === 0}
                    className="flex-row items-center px-2 py-1.5 border border-gray-200 rounded-lg bg-gray-50" style={{ gap: 4.0 }}
                  >
                    <Filter color="#374151" size={12} />
                    <Text className="text-xs font-medium text-gray-700">
                      Feat: {(!visibleFeatures[carKey] || visibleFeatures[carKey].length === new Set((selectedCategories[carKey] || []).flatMap(cat => car.categorized_features?.[cat] || [])).size) ? "All" : visibleFeatures[carKey].length}
                    </Text>
                  </TouchableOpacity>
                  {/* Feature/Spec Toggle */}
                  <View className="flex-row items-center bg-blue-50 px-2 py-1 rounded-lg border border-blue-100" style={{ gap: 8.0 }}>
                    <TouchableOpacity onPress={() => setFilterType(filterType === 'features' ? null : 'features')} className="flex-row items-center " style={{ gap: 4.0 }}>
                      <View className={`w-3.5 h-3.5 rounded border-2 items-center justify-center ${filterType === 'features' ? 'bg-blue-600 border-blue-600' : 'border-gray-400 bg-white'}`}>
                        {filterType === 'features' && <Text className="text-white text-[8px] font-bold">✓</Text>}
                      </View>
                      <Star color="#1e40af" size={10} />
                    </TouchableOpacity>
                    <View className="w-px h-3 bg-blue-200" />
                    <TouchableOpacity onPress={() => setFilterType(filterType === 'specs' ? null : 'specs')} className="flex-row items-center " style={{ gap: 4.0 }}>
                      <View className={`w-3.5 h-3.5 rounded border-2 items-center justify-center ${filterType === 'specs' ? 'bg-blue-600 border-blue-600' : 'border-gray-400 bg-white'}`}>
                        {filterType === 'specs' && <Text className="text-white text-[8px] font-bold">✓</Text>}
                      </View>
                      <Settings color="#1e40af" size={10} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Price Bucket Chips */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                  <View className="flex-row " style={{ gap: 8.0 }}>
                    {bucketEntries.length === 0 ? (
                      <View className="flex-row items-center px-3 py-2 bg-red-50 rounded-lg border border-red-100" style={{ gap: 8.0 }}>
                        <XCircle color="#ef4444" size={14} />
                        <Text className="text-xs text-red-500 font-medium">No features match selected filters</Text>
                      </View>
                    ) : bucketEntries.map(({ bucket, filtered, palette }) => {
                      const isActive = activeBucket === bucket;
                      return (
                        <TouchableOpacity
                          key={bucket}
                          onPress={() => { setSelectedBuckets(prev => ({ ...prev, [carKey]: bucket })); setFeatureSearch(""); }}
                          className="flex-row items-center px-3 py-1.5 rounded-lg border" style={{ gap: 4.0 }}
                          style={isActive ? { backgroundColor: palette.border, borderColor: palette.border } : { backgroundColor: palette.bg, borderColor: palette.border }}
                        >
                          <Text className="text-xs font-bold" style={{ color: isActive ? '#fff' : palette.text }}>{bucket}</Text>
                          <View className="rounded-full px-1" style={{ backgroundColor: 'rgba(255,255,255,0.35)' }}>
                            <Text className="text-[8px] font-bold" style={{ color: isActive ? '#fff' : palette.text }}>{filtered.length}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* Feature Search */}
                {activeBucket && (car.features_by_price[activeBucket]?.length || 0) > 5 && (
                  <View className="flex-row items-center bg-white border border-blue-600 rounded-lg px-3 py-0.5 mb-3">
                    <Search color="#94a3b8" size={14} />
                    <TextInput
                      className="flex-1 ml-2 text-sm text-gray-700 py-1"
                      placeholder="Search features..."
                      value={featureSearch}
                      onChangeText={setFeatureSearch}
                    />
                    {featureSearch ? (
                      <TouchableOpacity onPress={() => setFeatureSearch("")} className="p-1">
                        <XCircle color="#94a3b8" size={16} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}

                {/* Feature Badges */}
                {activeBucket && (
                  filteredInActive.length > 0 ? (
                    <ScrollView style={{ maxHeight: 400 }} nestedScrollEnabled={true} bounces={false}>
                      <View className="flex-row flex-wrap " style={{ gap: 8.0 }}>
                      {filteredInActive.map((f, j) => {
                        const cat = featureToCategory[carKey]?.[f] || "Other";
                        const catColor = DIM_COLORS[cat] || '#374151';
                        return (
                          <View
                            key={j}
                            className="px-2 py-1.5 rounded-lg border bg-white"
                            style={{ borderColor: activePalette.border }}
                          >
                            <View className="flex-row items-center " style={{ gap: 4.0 }}>
                              {f.includes(':') ? (
                                <Settings color={activePalette.border} size={10} />
                              ) : (
                                <Star color={activePalette.border} size={10} />
                              )}
                              <Text className="text-[10px] font-medium text-gray-800">{f}</Text>
                            </View>
                            <View className="mt-0.5 px-1 py-0.5 rounded self-start" style={{ backgroundColor: getCatColorRgba(cat, 0.12) }}>
                              <Text className="text-[7px] font-bold uppercase" style={{ color: catColor }}>{cat}</Text>
                            </View>
                          </View>
                        );
                      })}
                      </View>
                    </ScrollView>
                  ) : (
                    <View className="items-center py-6 bg-red-50 rounded-xl">
                      <XCircle color="#ef4444" size={20} />
                      <Text className="text-xs text-red-500 font-semibold mt-1">
                        {featureSearch ? `No features matching "${featureSearch}"` : "No features match current filters"}
                      </Text>
                    </View>
                  )
                )}
              </View>
            )}
          </View>
        );
      })}

      <View className="h-2" />

      {/* Category Modal */}
      <Modal visible={modalType === "category" && !!modalCarKey} transparent animationType="slide" onRequestClose={closeModal}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-base font-bold text-gray-800">Filter by Category</Text>
              <TouchableOpacity onPress={closeModal}><X color="#374151" size={20} /></TouchableOpacity>
            </View>
            <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
              <Search color="#9ca3af" size={14} />
              <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search categories..." value={catSearch} onChangeText={setCatSearch} />
            </View>
            <View className="flex-row mb-3" style={{ gap: 8.0 }}>
              <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => {
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (car) setSelectedCategories(prev => ({ ...prev, [modalCarKey]: Object.keys(car.categorized_features || {}) }));
              }}>
                <Text className="text-xs font-semibold text-gray-700">Select All</Text>
              </TouchableOpacity>
              <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => setSelectedCategories(prev => ({ ...prev, [modalCarKey]: [] }))}>
                <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {(() => {
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (!car) return null;
                return Object.keys(car.categorized_features || {}).sort().filter(c => c.toLowerCase().includes(catSearch.toLowerCase())).map(cat => {
                  const isChecked = (selectedCategories[modalCarKey] || []).includes(cat);
                  const catColor = DIM_COLORS[cat] || '#374151';
                  return (
                    <TouchableOpacity key={cat} onPress={() => {
                      setSelectedCategories(prev => {
                        const cur = prev[modalCarKey] || [];
                        return { ...prev, [modalCarKey]: isChecked ? cur.filter(c => c !== cat) : [...cur, cat] };
                      });
                    }} className="flex-row items-center py-2.5 border-b border-gray-100" style={{ gap: 12.0 }}>
                      <View className={`w-4 h-4 rounded border-2 items-center justify-center ${isChecked ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                        {isChecked && <Text className="text-white text-[10px] font-bold">✓</Text>}
                      </View>
                      <View className="w-2 h-5 rounded-sm" style={{ backgroundColor: catColor }} />
                      <Text className="text-sm font-semibold" style={{ color: catColor }}>{cat}</Text>
                    </TouchableOpacity>
                  );
                });
              })()}
            </ScrollView>
            <TouchableOpacity className="mt-3 py-3 bg-blue-600 rounded-xl items-center" onPress={() => {
              const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
              if (car) {
                const cats = selectedCategories[modalCarKey] || [];
                const feats = cats.flatMap(cat => car.categorized_features?.[cat] || []);
                setVisibleFeatures(prev => ({ ...prev, [modalCarKey]: feats }));
                setTempFeatures(prev => ({ ...prev, [modalCarKey]: feats }));
                
                // Automatically open first valid bucket
                const validBuckets = Object.entries(car.features_by_price)
                  .map(([bucket, bucketFeats]) => ({
                    bucket,
                    filtered: getFilteredFeatures(bucketFeats as string[], modalCarKey, false)
                  }))
                  .filter(e => e.filtered.length > 0);
                if (validBuckets.length > 0) {
                  setSelectedBuckets(prev => ({ ...prev, [modalCarKey]: validBuckets[0].bucket }));
                }
              }
              closeModal();
            }}>
              <Text className="text-white font-bold">Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Feature Modal */}
      <Modal visible={modalType === "features" && !!modalCarKey} transparent animationType="slide" onRequestClose={closeModal}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-2xl p-4 max-h-[75%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-base font-bold text-gray-800">Filter Features</Text>
              <TouchableOpacity onPress={closeModal}><X color="#374151" size={20} /></TouchableOpacity>
            </View>
            <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
              <Search color="#9ca3af" size={14} />
              <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search features..." value={filterSearch} onChangeText={setFilterSearch} />
            </View>
            <View className="flex-row mb-3" style={{ gap: 8.0 }}>
              <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => {
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (!car) return;
                const cats = selectedCategories[modalCarKey] || [];
                const feats = cats.flatMap(cat => car.categorized_features?.[cat] || []);
                setTempFeatures(prev => ({ ...prev, [modalCarKey]: [...new Set([...(prev[modalCarKey] || []), ...feats])] }));
              }}>
                <Text className="text-xs font-semibold text-gray-700">Select All</Text>
              </TouchableOpacity>
              <TouchableOpacity className="flex-1 py-1.5 border border-gray-200 rounded-lg items-center" onPress={() => {
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (!car) return;
                const cats = selectedCategories[modalCarKey] || [];
                const toClear = new Set(cats.flatMap(cat => car.categorized_features?.[cat] || []));
                setTempFeatures(prev => ({ ...prev, [modalCarKey]: (prev[modalCarKey] || []).filter(f => !toClear.has(f)) }));
              }}>
                <Text className="text-xs font-semibold text-gray-700">Deselect All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {(() => {
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (!car) return null;
                const cats = selectedCategories[modalCarKey] || [];
                const items = cats.flatMap(cat => (car.categorized_features?.[cat] || []).map(f => ({ feature: f, category: cat })))
                  .sort((a, b) => a.category.localeCompare(b.category) || a.feature.localeCompare(b.feature))
                  .filter(item => item.feature.toLowerCase().includes(filterSearch.toLowerCase()));
                return items.map((item, idx) => {
                  const showHeader = idx === 0 || item.category !== items[idx - 1].category;
                  const isChecked = (tempFeatures[modalCarKey] || []).includes(item.feature);
                  const catColor = DIM_COLORS[item.category] || '#3b82f6';
                  return (
                    <View key={idx}>
                      {showHeader && (
                        <View className="px-2 py-1 mt-1 mb-0.5 rounded" style={{ backgroundColor: getCatColorRgba(item.category, 0.08), borderLeftWidth: 2, borderLeftColor: catColor }}>
                          <Text className="text-[9px] font-bold uppercase tracking-wider" style={{ color: catColor }}>{item.category}</Text>
                        </View>
                      )}
                      <TouchableOpacity onPress={() => {
                        setTempFeatures(prev => {
                          const cur = prev[modalCarKey] || [];
                          return { ...prev, [modalCarKey]: isChecked ? cur.filter(f => f !== item.feature) : [...cur, item.feature] };
                        });
                      }} className="flex-row items-center py-2 border-b border-gray-100" style={{ gap: 12.0 }}>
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
            <TouchableOpacity
              className={`mt-3 py-3 rounded-xl items-center ${(tempFeatures[modalCarKey] || []).length === 0 ? 'bg-blue-300' : 'bg-blue-600'}`}
              disabled={(tempFeatures[modalCarKey] || []).length === 0}
              onPress={() => {
                setVisibleFeatures(prev => ({ ...prev, [modalCarKey]: [...(tempFeatures[modalCarKey] || [])] }));
                
                // Automatically open first valid bucket
                const car = featuresData?.data.find(c => `${c.car_model}_${(c.company[0] || 'unknown')}`.toLowerCase().replace(/\s+/g, '_') === modalCarKey);
                if (car) {
                  const validBuckets = Object.entries(car.features_by_price)
                    .map(([bucket, bucketFeats]) => {
                      let filtered = (bucketFeats as string[]).filter(f => !f.toLowerCase().startsWith("tag:"));
                      const allowed = new Set(tempFeatures[modalCarKey] || []);
                      filtered = filtered.filter(f => allowed.has(f));
                      if (filterType === 'features') filtered = filtered.filter(f => !f.includes(':'));
                      else if (filterType === 'specs') filtered = filtered.filter(f => f.includes(':'));
                      return { bucket, length: filtered.length };
                    })
                    .filter(e => e.length > 0);
                  if (validBuckets.length > 0) {
                    setSelectedBuckets(prev => ({ ...prev, [modalCarKey]: validBuckets[0].bucket }));
                  }
                }
                closeModal();
              }}>
              <Text className="text-white font-bold">Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Segment Dropdown Modal */}
      {segmentModalOpen && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setSegmentModalOpen(false)}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <Text className="text-base font-bold text-gray-800">Select Segment</Text>
                <TouchableOpacity onPress={() => setSegmentModalOpen(false)}>
                  <Text className="text-gray-500 font-bold text-lg">✕</Text>
                </TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2 mb-3">
                <Search color="#9ca3af" size={14} />
                <TextInput className="flex-1 ml-2 text-sm text-gray-700" placeholder="Search..." value={pickerSearch} onChangeText={setPickerSearch} />
              </View>
              <ScrollView>
                {segments.filter(s => s.toLowerCase().includes(pickerSearch.toLowerCase())).map(seg => (
                  <TouchableOpacity key={seg} onPress={() => { setSelectedSegment(seg); setSegmentModalOpen(false); }}
                    className={`py-3 px-2 border-b border-gray-100 ${selectedSegment === seg ? 'bg-blue-50' : ''}`}>
                    <Text className={`text-sm ${selectedSegment === seg ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>{seg}</Text>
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
