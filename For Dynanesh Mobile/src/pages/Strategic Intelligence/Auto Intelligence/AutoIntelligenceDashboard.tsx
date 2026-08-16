import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Pressable } from 'react-native';
import { CheckSquare, Square, ChevronDown, Activity, Search, Filter, X } from 'lucide-react-native';
import { strategicIntelligenceData } from '../../../data/strategic-intelligence-data';
import AutoIntelligenceInsightsPanel, { TagInfo } from './AutoIntelligenceInsightsPanel';

// Assuming InsightKey types based on web version
type InsightKey = 'key_insights' | 'trends' | 'competitive' | 'market_opportunity' | 'product_intelligence' | 'customer_intelligence' | 'recommendations';

const INSIGHT_KEYS: InsightKey[] = [
  'key_insights', 'trends', 'competitive', 'market_opportunity', 
  'product_intelligence', 'customer_intelligence', 'recommendations'
];

const CAP_PER_CATEGORY = 20;

const CATEGORY_LABELS: Record<InsightKey, string> = {
  key_insights: "Key Insights",
  trends: "Market Trends",
  competitive: "Competitive Landscape",
  market_opportunity: "Market Opportunities",
  product_intelligence: "Product Intelligence",
  customer_intelligence: "Customer Intelligence",
  recommendations: "Strategic Recommendations"
};

const PANEL_TAGS: Record<InsightKey, TagInfo> = {
  key_insights: { label: 'Top Signals', colorClass: 'bg-orange-50 text-orange-600', bulletClass: 'bg-orange-500' },
  trends: { label: 'Directional', colorClass: 'bg-blue-50 text-blue-600', bulletClass: 'bg-blue-600' },
  competitive: { label: 'Competitive', colorClass: 'bg-red-50 text-red-600', bulletClass: 'bg-red-500' },
  market_opportunity: { label: 'Opportunity', colorClass: 'bg-teal-50 text-teal-700', bulletClass: 'bg-teal-600' },
  product_intelligence: { label: 'Product', colorClass: 'bg-orange-50 text-orange-600', bulletClass: 'bg-orange-500' },
  customer_intelligence: { label: 'Customer', colorClass: 'bg-blue-50 text-blue-600', bulletClass: 'bg-blue-600' },
  recommendations: { label: 'Action Items', colorClass: 'bg-teal-50 text-teal-700', bulletClass: 'bg-teal-600' }
};

const COLORS = ["#0047b3", "#005ce6", "#3385ff", "#66a3ff", "#00a3cc", "#00ccff", "#33d6ff"];

export default function AutoIntelligenceDashboard() {
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const sourcesList = strategicIntelligenceData.metadata.sources.map((s: any) => s.name);
  const filteredSources = sourcesList.filter((src: string) => src.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSourceToggle = (source: string) => {
    setSelectedSources(prev => 
      prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]
    );
  };

  const handleSelectAll = () => {
    setSelectedSources([]);
  };

  const isAll = selectedSources.length === 0;
  const activeSources = isAll ? sourcesList : selectedSources;

  const { mergedInsights, totals } = useMemo(() => {
    const data: Record<string, string[]> = {};
    const countTotals: Record<string, number> = {};
    
    if (isAll && (strategicIntelligenceData as any).insights) {
      INSIGHT_KEYS.forEach(k => {
        data[k] = (strategicIntelligenceData as any).insights[k] || [];
        countTotals[k] = (strategicIntelligenceData as any).insights[k]?.length || 0;
      });
      return { mergedInsights: data, totals: countTotals };
    }

    INSIGHT_KEYS.forEach(k => {
      const perSource = activeSources.map((name: string) => {
        const src = (strategicIntelligenceData as any).source_insights?.[name];
        return (src && src[k]) ? (src[k] as string[]) : [];
      });

      const uniqueAll = new Set<string>();
      perSource.forEach((arr: string[]) => arr.forEach((item: string) => uniqueAll.add(item)));
      countTotals[k] = uniqueAll.size;

      const pointers = perSource.map(() => 0);
      const added = new Set<string>();
      const result: string[] = [];
      let madeProgress = true;
      
      while (result.length < CAP_PER_CATEGORY && madeProgress) {
        madeProgress = false;
        for (let s = 0; s < perSource.length && result.length < CAP_PER_CATEGORY; s++) {
          const arr = perSource[s];
          while (pointers[s] < arr.length) {
            const item = arr[pointers[s]++];
            if (!added.has(item)) {
              added.add(item);
              result.push(item);
              madeProgress = true;
              break;
            }
          }
        }
      }
      data[k] = result;
    });

    return { mergedInsights: data, totals: countTotals };
  }, [activeSources, isAll]);

  const chartData = INSIGHT_KEYS.map((key) => ({
    name: CATEGORY_LABELS[key],
    shortName: key === 'product_intelligence' ? 'Product' : key === 'customer_intelligence' ? 'Customer' : key === 'market_opportunity' ? 'Opportunity' : CATEGORY_LABELS[key],
    value: totals[key] || 0
  }));

  const maxChartValue = Math.max(...chartData.map(d => d.value), 1); // Avoid division by zero

  const activeFeedsCount = activeSources.length;
  const strategicSignalsCount = totals['key_insights'] || 0;
  const actionItemsCount = totals['recommendations'] || 0;

  return (
    <View className="flex-1 bg-gray-50 pb-4">
      {/* Search / Filter Button */}
      <View className="flex-row justify-end mb-4 z-10 px-1 w-full">
        <TouchableOpacity 
          onPress={() => setIsFilterOpen(true)}
          className="flex-row items-center bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm w-full"
        >
          <Search size={16} color="#94a3b8" />
          <Text className="ml-2 text-sm text-slate-700 font-semibold flex-1">
            {isAll ? 'All sources' : `${selectedSources.length} sources`}
          </Text>
          <Filter size={16} color="#94a3b8" />
        </TouchableOpacity>
      </View>

      {/* Overview Stats */}
      <View className="flex-row gap-3 mb-4 flex-wrap">
        <View className="flex-1 bg-white p-4 rounded-xl border border-slate-200 shadow-sm min-w-[150px]">
          <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Active Feeds</Text>
          <View className="flex-row items-end gap-1">
            <Text className="text-2xl font-black text-slate-800">{activeFeedsCount}</Text>
            <Text className="text-xs font-semibold text-slate-400 mb-1">/{sourcesList.length}</Text>
          </View>
        </View>
        <View className="flex-1 bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm min-w-[150px]">
          <Text className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-1">Strategic Signals</Text>
          <Text className="text-2xl font-black text-blue-700">{strategicSignalsCount}</Text>
        </View>
        <View className="flex-1 bg-teal-50 p-4 rounded-xl border border-teal-100 shadow-sm min-w-[150px]">
          <Text className="text-[10px] font-bold text-teal-600 uppercase tracking-wider mb-1">Action Items</Text>
          <Text className="text-2xl font-black text-teal-700">{actionItemsCount}</Text>
        </View>
      </View>

      {/* Bar Chart Equivalent */}
      <View className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-4">
        <Text className="text-sm font-bold text-slate-800 mb-4">Signal Distribution</Text>
        <View className="flex-col gap-3">
          {chartData.map((data, idx) => {
            const percentage = (data.value / maxChartValue) * 100;
            return (
              <View key={idx} className="flex-row items-center gap-2">
                <Text className="text-[10px] text-slate-600 w-24" numberOfLines={1}>{data.shortName}</Text>
                <View className="flex-1 h-5 bg-slate-100 rounded-md overflow-hidden flex-row">
                  <View 
                    style={{ width: `${percentage}%`, backgroundColor: COLORS[idx % COLORS.length] }} 
                    className="h-full rounded-md items-end justify-center pr-2"
                  >
                    {data.value > 0 && <Text className="text-[10px] text-white font-bold">{data.value}</Text>}
                  </View>
                </View>
                {data.value === 0 && <Text className="text-[10px] text-slate-400 w-6 font-bold">{data.value}</Text>}
              </View>
            );
          })}
        </View>
      </View>

      {/* Insight Panels Grid */}
      <View className="flex-col gap-2">
        {INSIGHT_KEYS.map((key) => (
          <AutoIntelligenceInsightsPanel
            key={key}
            label={CATEGORY_LABELS[key]}
            tagInfo={PANEL_TAGS[key]}
            items={mergedInsights[key] || []}
            total={totals[key] || 0}
            sourceCount={activeSources.length}
          />
        ))}
      </View>

      {/* Filter Modal */}
      <Modal visible={isFilterOpen} transparent animationType="slide">
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="bg-white rounded-t-2xl h-[70%]">
            <View className="flex-row justify-between items-center p-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-800">Filter Sources</Text>
              <TouchableOpacity onPress={() => setIsFilterOpen(false)} className="p-2">
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            
            <View className="p-4 border-b border-gray-100 bg-slate-50 flex-row justify-between items-center">
              <TouchableOpacity 
                onPress={handleSelectAll}
                className="bg-white border border-slate-200 px-3 py-1.5 rounded-md"
              >
                <Text className="text-xs font-semibold text-slate-700">Clear All (Show All)</Text>
              </TouchableOpacity>
              <Text className="text-xs font-bold text-blue-600">
                {isAll ? 'All Sources' : `${selectedSources.length} Selected`}
              </Text>
            </View>

            <View className="p-4 border-b border-gray-100">
              <View className="flex-row items-center bg-gray-100 rounded-lg px-3 py-2">
                <Search size={16} color="#9ca3af" />
                <TextInput
                  className="flex-1 ml-2 text-sm text-gray-700"
                  placeholder="Search sources..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>

            <ScrollView className="flex-1">
              {filteredSources.map((source: string) => {
                const checked = isAll || selectedSources.includes(source);
                return (
                  <TouchableOpacity
                    key={source}
                    onPress={() => handleSourceToggle(source)}
                    className="flex-row items-center gap-3 p-4 border-b border-slate-100"
                  >
                    {checked ? (
                      <CheckSquare size={20} color="#2563eb" />
                    ) : (
                      <Square size={20} color="#cbd5e1" />
                    )}
                    <Text className={`text-sm flex-1 ${checked ? 'text-slate-800 font-medium' : 'text-slate-500'}`}>
                      {source}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
