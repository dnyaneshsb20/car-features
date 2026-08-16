import React, { useState } from 'react';
import { View, ScrollView, Text, Modal, TouchableOpacity } from 'react-native';

import CompetitiveSidebar from './Competitive-Intelligence/CompetitiveSidebar';
import BrandIntelligence from './Competitive-Intelligence/BrandIntelligence/BrandIntelligence';
import CommandCenterScreen from './Competitive-Intelligence/CommandCenter/CommandCenter';
import CustomerIntelligence from './Competitive-Intelligence/CustomerIntelligence/CustomerIntelligence';
import Governance from './Competitive-Intelligence/Governance/Governance';
import MarketingIntelligence from './Competitive-Intelligence/MarketingIntelligence/MarketingIntelligence';
import PriceIntelligence from './Competitive-Intelligence/PriceIntelligence/PriceIntelligence';
import SWOTAndTOWS from './Competitive-Intelligence/SWOT-TOWS/SWOTAndTOWS';
import ScenarioSimulator from './Competitive-Intelligence/ScenarioSimulator/ScenarioSimulator';

export default function CompetitiveIntelligence() {
  const [activeTab, setActiveTab] = useState('marketing-intelligence');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setIsSidebarOpen(false); // Close sidebar after selecting
  };

  const onToggleSidebar = () => setIsSidebarOpen(true);

  const renderContent = () => {
    switch (activeTab) {
      case 'marketing-intelligence':
        return <MarketingIntelligence onToggleSidebar={onToggleSidebar} />;
      case 'customer-intelligence':
        return <CustomerIntelligence onToggleSidebar={onToggleSidebar} />;
      case 'brand-intelligence':
        return <BrandIntelligence onToggleSidebar={onToggleSidebar} />;
      case 'command-center':
        return <CommandCenterScreen onToggleSidebar={onToggleSidebar} />;
      case 'price-intelligence':
        return <PriceIntelligence onToggleSidebar={onToggleSidebar} />;
      case 'swot':
        return <SWOTAndTOWS onToggleSidebar={onToggleSidebar} />;
      case 'scenario-simulator':
        return <ScenarioSimulator onToggleSidebar={onToggleSidebar} />;
      case 'governance':
        return <Governance onToggleSidebar={onToggleSidebar} />;
      case 'finance':
      case 'market-map':
      default:
        return (
          <View className="flex-1 items-center justify-center">
            <TouchableOpacity onPress={onToggleSidebar} className="mb-4 bg-white p-2 rounded shadow-sm border border-gray-200">
              <Text className="text-blue-600 font-bold">Open Menu</Text>
            </TouchableOpacity>
            <Text className="text-gray-500 font-medium">Coming Soon</Text>
          </View>
        );
    }
  };

  return (
    <View className="flex-1 bg-gray-50">
      <View className="flex-1">
        {renderContent()}
      </View>

      <Modal
        visible={isSidebarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSidebarOpen(false)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/50"
          activeOpacity={1}
          onPress={() => setIsSidebarOpen(false)}
        >
          <TouchableOpacity activeOpacity={1} className="absolute left-0 top-0 bottom-0 w-3/4 bg-white shadow-xl">
            <CompetitiveSidebar activeTab={activeTab} onTabChange={handleTabChange} />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
