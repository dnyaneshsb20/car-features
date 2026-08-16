import React from 'react';
import { View, Text } from 'react-native';

interface TowsSectionProps {
  strategies: {
    so: string;
    wo: string;
    st: string;
    wt: string;
  };
}

export default function TowsSection({ strategies }: TowsSectionProps) {
  if (!strategies) return null;

  return (
    <View>
      <View className="bg-purple-50 p-4 rounded-xl border border-purple-200 mb-4">
        <Text className="text-purple-800 font-bold text-lg mb-2">SO Strategies (Maxi-Maxi)</Text>
        <Text className="text-purple-700 text-sm">{strategies?.so}</Text>
      </View>
      
      <View className="bg-indigo-50 p-4 rounded-xl border border-indigo-200 mb-4">
        <Text className="text-indigo-800 font-bold text-lg mb-2">WO Strategies (Mini-Maxi)</Text>
        <Text className="text-indigo-700 text-sm">{strategies?.wo}</Text>
      </View>
      
      <View className="bg-pink-50 p-4 rounded-xl border border-pink-200 mb-4">
        <Text className="text-pink-800 font-bold text-lg mb-2">ST Strategies (Maxi-Mini)</Text>
        <Text className="text-pink-700 text-sm">{strategies?.st}</Text>
      </View>
      
      <View className="bg-rose-50 p-4 rounded-xl border border-rose-200 mb-4">
        <Text className="text-rose-800 font-bold text-lg mb-2">WT Strategies (Mini-Mini)</Text>
        <Text className="text-rose-700 text-sm">{strategies?.wt}</Text>
      </View>
    </View>
  );
}
