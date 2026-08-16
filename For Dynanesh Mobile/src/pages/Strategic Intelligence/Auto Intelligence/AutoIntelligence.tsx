import React from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import { Menu, Activity } from 'lucide-react-native';
import AutoIntelligenceDashboard from './AutoIntelligenceDashboard';
import AutoIntelligenceInsightsPanel from './AutoIntelligenceInsightsPanel';

interface AutoIntelligenceProps {
  onToggleSidebar?: () => void;
}

export default function AutoIntelligence({ onToggleSidebar }: AutoIntelligenceProps) {
  return (
    <ScrollView className="flex-1 bg-gray-50 p-4">
      {/* HEADER SECTION */}
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <Activity color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Auto Intelligence</Text>
        </View>
      </View>
      <AutoIntelligenceDashboard />
      <View className="h-4" />
    </ScrollView>
  );
}
