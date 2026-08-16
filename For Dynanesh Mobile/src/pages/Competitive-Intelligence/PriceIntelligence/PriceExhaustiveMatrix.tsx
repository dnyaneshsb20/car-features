import React from 'react';
import { View, Text } from 'react-native';

export default function PriceExhaustiveMatrix({ filters }: { filters: any }) {
  return (
    <View className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm min-h-[300px] justify-center items-center pb-10">
      <Text className="text-gray-800 font-bold text-lg mb-2 text-center">Exhaustive Price Matrix</Text>
      <Text className="text-gray-500 text-center">Exhaustive matrix data table goes here.</Text>
    </View>
  );
}
