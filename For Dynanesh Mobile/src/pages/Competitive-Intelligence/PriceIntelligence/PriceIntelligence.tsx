// @ts-nocheck
import React, { useState } from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import PriceFiltersPanel from './PriceFiltersPanel';
import PriceComparativeMatrix from './PriceComparativeMatrix';
import PriceExhaustiveMatrix from './PriceExhaustiveMatrix';
import { BadgeDollarSign, Menu } from 'lucide-react-native';

interface PriceIntelligenceProps {
  onToggleSidebar?: () => void;
}

export default function PriceIntelligence({ onToggleSidebar }: PriceIntelligenceProps) {
  const [activeTab, setActiveTab] = useState<'comparative' | 'exhaustive'>('comparative');
  const [filters, setFilters] = useState({});

  return (
    <ScrollView className="flex-1 bg-white p-4">
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <BadgeDollarSign color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Price Intelligence</Text>
        </View>
      </View>

      <PriceFiltersPanel filters={filters} setFilters={setFilters} />

      <View className="flex-row bg-gray-100 rounded-lg p-1 my-4">
        <TouchableOpacity
          onPress={() => setActiveTab('comparative')}
          className={`flex-1 items-center py-2 rounded-md ${activeTab === 'comparative' ? 'bg-blue-600' : 'bg-transparent'}`}
        >
          <Text className={`font-bold ${activeTab === 'comparative' ? 'text-white' : 'text-gray-700'}`}>Comparative Matrix</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('exhaustive')}
          className={`flex-1 items-center py-2 rounded-md ${activeTab === 'exhaustive' ? 'bg-blue-600' : 'bg-transparent'}`}
        >
          <Text className={`font-bold ${activeTab === 'exhaustive' ? 'text-white' : 'text-gray-700'}`}>Exhaustive Matrix</Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'comparative' ? (
        <PriceComparativeMatrix filters={filters} />
      ) : (
        <PriceExhaustiveMatrix filters={filters} />
      )}
    </ScrollView>
  );
}
