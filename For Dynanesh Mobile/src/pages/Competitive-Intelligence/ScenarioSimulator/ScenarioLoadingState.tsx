import React from 'react';
import { View, Text, ActivityIndicator } from 'react-native';

export default function ScenarioLoadingState() {
  return (
    <View className="p-8 items-center justify-center bg-gray-50 rounded-xl border border-gray-200">
      <ActivityIndicator size="large" color="#2563eb" />
      <Text className="text-gray-500 mt-4 font-medium">Running AI simulation models...</Text>
    </View>
  );
}
