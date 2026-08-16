import React from 'react';
import { View, Text } from 'react-native';

export default function SupplyChainPanel() {
  return (
    <View className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm min-h-[400px] justify-center items-center">
      <Text className="text-gray-800 font-bold text-lg mb-2 text-center">Supply Chain Analysis Panel</Text>
      <Text className="text-gray-500 text-center">Data relating to supply chain intelligence components will render here.</Text>
    </View>
  );
}
