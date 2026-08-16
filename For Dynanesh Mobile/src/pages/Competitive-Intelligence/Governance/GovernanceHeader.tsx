import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';

interface Company {
  id: string;
  name: string;
  icon: string;
  location: string;
  description?: string;
  color?: string;
}

interface GovernanceHeaderProps {
  company: Company;
  activeTab: 'board' | 'leadership';
  boardCount: number;
  leadershipCount: number;
  onTabChange: (tab: 'board' | 'leadership') => void;
}

export default function GovernanceHeader({
  company,
  activeTab,
  boardCount,
  leadershipCount,
  onTabChange,
}: GovernanceHeaderProps) {
  return (
    <View className="mb-4">
      <View className="flex-row items-center gap-3 bg-white rounded-xl p-3 shadow-sm border border-gray-100 mb-3">
        <View className="w-12 h-12 rounded-lg bg-gray-50 items-center justify-center">
          <Image source={{ uri: company.icon }} className="w-8 h-8" resizeMode="contain" />
        </View>
        <View className="flex-1">
          <Text className="text-lg font-bold text-gray-900">{company.name}</Text>
          <Text className="text-xs text-gray-600" numberOfLines={1}>{company.description}</Text>
        </View>
      </View>

      <View className="bg-gray-100 rounded-lg p-1 flex-row">
        <TouchableOpacity
          onPress={() => onTabChange('board')}
          className={`flex-1 items-center py-2 rounded-md ${
            activeTab === 'board' ? 'bg-blue-600 shadow-sm' : 'bg-transparent'
          }`}
        >
          <Text className={`font-semibold text-sm ${activeTab === 'board' ? 'text-white' : 'text-gray-700'}`}>
            Board ({boardCount})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onTabChange('leadership')}
          className={`flex-1 items-center py-2 rounded-md ${
            activeTab === 'leadership' ? 'bg-blue-600 shadow-sm' : 'bg-transparent'
          }`}
        >
          <Text className={`font-semibold text-sm ${activeTab === 'leadership' ? 'text-white' : 'text-gray-700'}`}>
            Leadership ({leadershipCount})
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
