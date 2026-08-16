import React from 'react';
import { View, ScrollView, Text } from 'react-native';
import SupplyChainPanel from './Supply-Chain-Intelligence/SupplyChainPanel';
import { Truck } from 'lucide-react-native';

export default function SupplyChainIntelligence() {
  return (
    <ScrollView className="flex-1 bg-white p-4">
      <View className="flex-row items-center gap-2 mb-4 pb-2 border-b-2 border-blue-600">
        <Truck color="#2563eb" size={22} />
        <Text className="text-xl text-gray-800 font-bold">Supply Chain Intelligence</Text>
      </View>
      <SupplyChainPanel />
    </ScrollView>
  );
}
