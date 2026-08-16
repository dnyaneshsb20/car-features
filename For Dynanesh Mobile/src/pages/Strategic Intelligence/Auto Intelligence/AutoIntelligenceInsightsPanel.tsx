import React from 'react';
import { View, Text, ScrollView } from 'react-native';

export type TagInfo = {
  label: string;
  colorClass: string;
  bulletClass: string;
};

export interface AutoIntelligenceInsightsPanelProps {
  label: string;
  tagInfo: TagInfo;
  items: string[];
  total: number;
  sourceCount: number;
}

export default function AutoIntelligenceInsightsPanel({ 
  label, 
  tagInfo, 
  items, 
  total, 
  sourceCount 
}: AutoIntelligenceInsightsPanelProps) {
  return (
    <View className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-col h-[320px] mb-2">
      {/* Header */}
      <View className="bg-white px-3 py-2 border-b border-slate-100 flex-row justify-between items-center">
        <Text className="font-bold text-sm text-slate-800 uppercase tracking-wider">
          {label}
        </Text>
        <View className={`px-2 py-0.5 rounded ${tagInfo.colorClass}`}>
          <Text className={`text-[10px] font-bold uppercase tracking-wider ${tagInfo.colorClass}`}>
            {tagInfo.label}
          </Text>
        </View>
      </View>

      {/* Content Area */}
      <ScrollView className="flex-1 p-2" showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
        {total > items.length && (
          <Text className="text-[10px] text-slate-400 italic mb-3">
            Showing top {items.length} of {total} combined across {sourceCount} sources
          </Text>
        )}
        
        {items.length === 0 ? (
          <Text className="text-slate-400 text-xs italic">No data available</Text>
        ) : (
          <View className="flex-col gap-2 pb-4">
            {items.map((item, i) => (
              <View key={i} className="flex-row items-start gap-2 bg-white border border-slate-100 px-2 py-2 rounded-lg">
                <View className={`w-1.5 h-1.5 rounded-full mt-1.5 ${tagInfo.bulletClass}`} />
                <Text className="text-xs text-slate-700 leading-relaxed flex-1">
                  {item}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
