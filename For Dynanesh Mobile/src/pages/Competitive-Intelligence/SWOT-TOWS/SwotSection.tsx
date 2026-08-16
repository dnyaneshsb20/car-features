import React from 'react';
import { View, Text } from 'react-native';

interface SwotSectionProps {
  data: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
}

export default function SwotSection({ data }: SwotSectionProps) {
  return (
    <View>
      <View className="bg-green-50 p-4 rounded-xl border border-green-200 mb-4">
        <Text className="text-green-800 font-bold text-lg mb-2">Strengths</Text>
        {data.strengths.map((s, i) => (
          <Text key={i} className="text-green-700 text-sm mb-1">• {s}</Text>
        ))}
      </View>
      
      <View className="bg-red-50 p-4 rounded-xl border border-red-200 mb-4">
        <Text className="text-red-800 font-bold text-lg mb-2">Weaknesses</Text>
        {data.weaknesses.map((w, i) => (
          <Text key={i} className="text-red-700 text-sm mb-1">• {w}</Text>
        ))}
      </View>
      
      <View className="bg-blue-50 p-4 rounded-xl border border-blue-200 mb-4">
        <Text className="text-blue-800 font-bold text-lg mb-2">Opportunities</Text>
        {data.opportunities.map((o, i) => (
          <Text key={i} className="text-blue-700 text-sm mb-1">• {o}</Text>
        ))}
      </View>
      
      <View className="bg-orange-50 p-4 rounded-xl border border-orange-200 mb-4">
        <Text className="text-orange-800 font-bold text-lg mb-2">Threats</Text>
        {data.threats.map((t, i) => (
          <Text key={i} className="text-orange-700 text-sm mb-1">• {t}</Text>
        ))}
      </View>
    </View>
  );
}
