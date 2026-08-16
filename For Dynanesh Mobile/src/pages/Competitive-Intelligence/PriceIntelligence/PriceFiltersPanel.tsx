import React from 'react';
import { View, Text } from 'react-native';
import { Filter } from 'lucide-react-native';

export default function PriceFiltersPanel({ filters, setFilters }: { filters: any, setFilters: (f: any) => void }) {
  return (
    <View className="bg-gray-50 rounded-xl p-4 border border-gray-200">
      <View className="flex-row items-center gap-2 mb-3">
        <Filter color="#4b5563" size={16} />
        <Text className="font-bold text-gray-700">Filters</Text>
      </View>
      <Text className="text-sm text-gray-500 italic">Filter configuration will be available here.</Text>
    </View>
  );
}
