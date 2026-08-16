import React from 'react';
import { View, Text } from 'react-native';

export default function ScenarioResultSection({ results }: { results: any }) {
  return (
    <View className="bg-white rounded-xl p-4 border border-blue-200 shadow-sm mt-4">
      <Text className="font-bold text-blue-800 text-lg mb-2">Simulation Results</Text>
      <Text className="text-gray-700">{results.message}</Text>
      <View className="mt-4 bg-blue-50 p-3 rounded-lg">
        <Text className="text-blue-700 text-sm italic">Impact projected based on historical data.</Text>
      </View>
    </View>
  );
}
