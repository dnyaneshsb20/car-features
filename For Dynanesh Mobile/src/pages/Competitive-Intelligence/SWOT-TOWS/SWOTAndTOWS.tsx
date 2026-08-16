import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import HeaderSection from './HeaderSection';
import SwotSection from './SwotSection';
import TowsSection from './TowsSection';
import { swotData } from '../../../data/swot-tows-data';

interface SWOTAndTOWSProps {
  onToggleSidebar?: () => void;
}

export default function SWOTAndTOWS({ onToggleSidebar }: SWOTAndTOWSProps) {
  const [activeTab, setActiveTab] = useState<'SWOT' | 'TOWS'>('SWOT');
  const [selectedCompany, setSelectedCompany] = useState<string>('maruti');

  const companyData = swotData[selectedCompany as keyof typeof swotData];

  return (
    <ScrollView className="flex-1 bg-gray-50 p-4">
      <HeaderSection 
        onToggleSidebar={onToggleSidebar} 
        selectedCompany={selectedCompany}
        onCompanyChange={setSelectedCompany}
      />
      
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', padding: 4, borderRadius: 12, marginBottom: 24 }}>
        <TouchableOpacity
          onPress={() => setActiveTab('SWOT')}
          style={[{ flex: 1, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' }, activeTab === 'SWOT' ? { backgroundColor: '#2563eb' } : { backgroundColor: 'transparent' }]}
        >
          <Text style={[{ fontWeight: 'bold' }, activeTab === 'SWOT' ? { color: '#ffffff' } : { color: '#4b5563' }]}>SWOT Analysis</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('TOWS')}
          style={[{ flex: 1, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' }, activeTab === 'TOWS' ? { backgroundColor: '#2563eb' } : { backgroundColor: 'transparent' }]}
        >
          <Text style={[{ fontWeight: 'bold' }, activeTab === 'TOWS' ? { color: '#ffffff' } : { color: '#4b5563' }]}>TOWS Matrix</Text>
        </TouchableOpacity>
      </View>

      <View className="bg-white rounded-xl border border-gray-200 p-4 mb-10">
        {!companyData ? (
          <View className="py-10 items-center justify-center">
            <Text className="text-gray-500">No data available for selected company.</Text>
          </View>
        ) : activeTab === 'SWOT' ? (
          <SwotSection data={companyData} />
        ) : (
          <TowsSection strategies={companyData.tows} />
        )}
      </View>
    </ScrollView>
  );
}
