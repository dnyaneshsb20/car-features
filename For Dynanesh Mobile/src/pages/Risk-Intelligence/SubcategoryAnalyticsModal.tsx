import React, { useMemo } from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity } from 'react-native';
import { X } from 'lucide-react-native';
import type { CategoryTrend } from '../../types/types';

interface SubcategoryAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: string;
  mode: 'risk' | 'opportunity';
  categoryData?: CategoryTrend;
}

const SubcategoryAnalyticsModal: React.FC<SubcategoryAnalyticsModalProps> = ({
  isOpen, onClose, category, mode, categoryData,
}) => {
  const isRiskMode = mode === 'risk';

  const chartData = useMemo(() => {
    if (!categoryData || !categoryData.subcategories) return [];
    return Object.entries(categoryData.subcategories)
      .filter(([_, sub]) => sub.avg_score !== 0)
      .map(([name, sub]) => ({
        subcategory: name,
        avgScore: Math.round(sub.avg_score),
        eventCount: sub.news_count,
        size: Math.min(Math.max(30, Math.log10(sub.critical_or_excellent_count + 1) * 30), 100),
      })).sort((a, b) => b.eventCount - a.eventCount);
  }, [categoryData]);

  const getSubcategoryColor = (index: number): string => {
    const colors = isRiskMode
      ? ['#dc2626', '#ea580c', '#f59e0b', '#84cc16', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899']
      : ['#059669', '#0d9488', '#0891b2', '#2563eb', '#4f46e5', '#7c3aed', '#db2777', '#10b981'];
    return colors[index % colors.length];
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide">
      <View className="flex-1 bg-black/50 justify-end">
        <View className="bg-white h-5/6 rounded-t-2xl">
          <View className="p-4 border-b border-gray-200 bg-gray-50 rounded-t-2xl flex-row items-center justify-between">
            <View>
              <Text className="text-xl font-bold text-gray-900">{category}</Text>
              <Text className="text-sm text-gray-500">Subcategory Analysis</Text>
            </View>
            <TouchableOpacity onPress={onClose}><X color="#6b7280" size={24} /></TouchableOpacity>
          </View>

          <ScrollView className="p-4">
            {chartData.length === 0 ? (
              <View className="py-10 items-center">
                <Text className="text-gray-500">No subcategory data available</Text>
              </View>
            ) : (
              <View className="flex-row flex-wrap justify-center py-4">
                {chartData.map((item, idx) => (
                  <View
                    key={idx}
                    className="m-2 items-center justify-center rounded-full"
                    style={{
                      width: item.size * 2,
                      height: item.size * 2,
                      backgroundColor: getSubcategoryColor(idx),
                    }}
                  >
                    <Text className="text-white font-bold text-center text-xs px-2" numberOfLines={2}>{item.subcategory}</Text>
                    <Text className="text-white text-[10px] text-center opacity-90 mt-1">Score: {item.avgScore}</Text>
                    <Text className="text-white text-[10px] text-center opacity-90">Events: {item.eventCount}</Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default SubcategoryAnalyticsModal;
