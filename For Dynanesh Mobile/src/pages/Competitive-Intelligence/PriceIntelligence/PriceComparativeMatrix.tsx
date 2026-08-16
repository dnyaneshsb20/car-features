import React from 'react';
import { View, Text } from 'react-native';

export default function PriceComparativeMatrix({ filters }: { filters: any }) {
  return (
    <View className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm min-h-[300px] justify-center items-center pb-10">
      <Text className="text-gray-800 font-bold text-lg mb-2 text-center">Comparative Price Matrix</Text>
      <Text className="text-gray-500 text-center">Comparative pricing charts and heatmaps will be rendered here based on data.</Text>
    </View>
  );
}
