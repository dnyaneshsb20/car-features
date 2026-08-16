import React from 'react';
import { View, Text } from 'react-native';
import { AlertCircle } from 'lucide-react-native';

export default function ScenarioErrorMessage({ message }: { message: string }) {
  return (
    <View className="bg-red-50 flex-row items-center p-4 rounded-xl border border-red-200 mt-4">
      <AlertCircle color="#dc2626" size={20} />
      <Text className="text-red-700 font-medium ml-3 flex-1">{message}</Text>
    </View>
  );
}
