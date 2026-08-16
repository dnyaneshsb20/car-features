import React, { useState } from 'react';
import { View, Modal, TouchableOpacity } from 'react-native';

import StrategicSidebar from './Strategic Intelligence/StrategicSidebar';
import AutoIntelligence from './Strategic Intelligence/Auto Intelligence/AutoIntelligence';

export default function StrategicIntelligence() {
  const [activeTab, setActiveTab] = useState('auto-intelligence');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setIsSidebarOpen(false);
  };

  const onToggleSidebar = () => setIsSidebarOpen(true);

  const renderContent = () => {
    switch (activeTab) {
      case 'auto-intelligence':
        return <AutoIntelligence onToggleSidebar={onToggleSidebar} />;
      default:
        return <View />;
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
            <StrategicSidebar activeTab={activeTab} onTabChange={handleTabChange} />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
