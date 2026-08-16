import React from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import { Activity, Lightbulb, Menu, LayoutDashboard } from 'lucide-react-native';
import { competitorActionNews, intelligencedBriefNews } from '../../../data/command-center-data';
import CategoryPanel from './CategoryPanel';

const COMPETITOR_CATEGORIES = [
  'Launches & Models',
  'Market Strategy & Expansion',
  'Pricing, Financing & Ownership Benefits',
  'Technology Updates',
];

const INTELLIGENCE_CATEGORIES = [
  'EV & Automotive',
  'Metals & Commodities',
  'Semiconductors & Tech',
  'Energy & Oil',
  'Policy & Regulation',
  'Geopolitics & Trade',
];

interface CommandCenterProps {
  onToggleSidebar?: () => void;
}

export default function CommandCenterScreen({ onToggleSidebar }: CommandCenterProps) {
  return (
    <ScrollView className="flex-1 bg-white p-4">
      {/* HEADER SECTION */}
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <LayoutDashboard color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Command Centre</Text>
        </View>
      </View>

      <CategoryPanel
        title="Competitor Actions"
        icon={<Activity color="#dc2626" size={24} />}
        borderColor="red"
        newsData={competitorActionNews}
        categories={COMPETITOR_CATEGORIES}
        defaultCategory=""
      />

      <View className="h-6" />

      <CategoryPanel
        title="Intelligence Brief"
        icon={<Lightbulb color="#2563eb" size={24} />}
        borderColor="blue"
        newsData={intelligencedBriefNews}
        categories={INTELLIGENCE_CATEGORIES}
        defaultCategory="All"
      />
      
      <View className="h-10" />
    </ScrollView>
  );
}
