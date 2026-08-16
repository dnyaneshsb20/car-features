import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Users, Menu } from 'lucide-react-native';

interface CustomerIntelligenceProps {
  onToggleSidebar?: () => void;
}

export default function CustomerIntelligence({ onToggleSidebar }: CustomerIntelligenceProps) {
  return (
    <View className="flex-1 bg-white p-4">
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <Users color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Customer Intelligence</Text>
        </View>
      </View>
      <View className="flex-1 justify-center items-center">
        <Text className="text-2xl font-bold text-gray-400">Coming Soon...</Text>
      </View>
    </View>
  );
}
