import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Shield, Menu } from 'lucide-react-native';
import GovernanceSidebar from './GovernanceSidebar';
import GovernanceHeader from './GovernanceHeader';
import MembersGrid from './MembersGrid';
// Update path based on actual location in React Native port
import { governanceData } from '../../../data/governance-data';

const companyIcons: Record<string, string> = {
  TATA: 'https://companieslogo.com/img/orig/TATAMOTORS.NS-1c3e3e90.png?t=1720244494',
  Mahindra: 'https://www.carlogos.org/car-logos/mahindra-logo.png',
  BYD: 'https://companieslogo.com/img/orig/002594.SZ_BIG-d04eb0de.png?t=1745059055',
  HONDA: 'https://www.carlogos.org/car-logos/honda-logo.png',
  Hyundai: 'https://www.carlogos.org/car-logos/hyundai-logo.png',
  Kia: 'https://www.carlogos.org/car-logos/kia-logo.png',
  Toyota: 'https://vectorseek.com/wp-content/uploads/2020/12/Toyota-Logo-Vector-600x600.jpg',
  "Maruti Suzuki": 'https://logoeps.com/wp-content/uploads/2014/01/maruti-suzuki-india-vector-logo.png',
};

const companyDescriptions: Record<string, string> = {
  TATA: 'Automotive and commercial vehicles',
  Mahindra: 'Automotive, farm equipment & more',
  BYD: 'Electric vehicles and batteries',
  HONDA: 'Automobiles and motorcycles',
  Hyundai: 'Passenger cars and SUVs',
  Kia: 'Passenger vehicles, SUVs and electric mobility solutions',
  Toyota: 'Automobiles, hybrid vehicles and mobility solutions',
  'Maruti Suzuki': 'Passenger vehicles and compact cars',
};

interface GovernanceProps {
  onToggleSidebar?: () => void;
}

export default function Governance({ onToggleSidebar }: GovernanceProps) {
  const [currentCompany, setCurrentCompany] = useState('TATA');
  const [activeTab, setActiveTab] = useState<'board' | 'leadership'>('board');

  const data = governanceData;

  const companyData = data.companies[currentCompany];
  if (!companyData) {
    return (
      <View className="p-8 items-center justify-center flex-1">
        <Text>Company not found</Text>
      </View>
    );
  }

  const rawMembers = activeTab === 'board'
    ? companyData.board_members.members
    : companyData.leadership_team.members;

  const sidebarCompanies = Object.entries(data.companies).map(([key, c]) => ({
    id: key,
    name: c.meta.name,
    icon: companyIcons[key] || '',
    location: c.meta.country,
    description: companyDescriptions[key] || `${c.meta.name} overview`,
  }));

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <GovernanceSidebar
        companies={sidebarCompanies}
        currentId={currentCompany}
        onSelect={setCurrentCompany}
      />
      <View className="flex-1 p-4 bg-white">
        {/* HEADER SECTION */}
        <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
          <View className="flex-row items-center gap-2">
            {onToggleSidebar && (
              <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
                <Menu color="#2563eb" size={24} />
              </TouchableOpacity>
            )}
            <Shield color="#2563eb" size={22} />
            <Text className="text-xl text-gray-800 font-bold">Governance</Text>
          </View>
        </View>

        <GovernanceHeader
          company={{
            id: currentCompany,
            name: companyData.meta.name,
            icon: companyIcons[currentCompany] || '',
            description: companyDescriptions[currentCompany] || '',
            location: companyData.meta.country,
            color: 'blue',
          }}
          activeTab={activeTab}
          boardCount={companyData.board_members.members.length}
          leadershipCount={companyData.leadership_team.members.length}
          onTabChange={setActiveTab}
        />

        <MembersGrid
          members={rawMembers.map((m: any) => ({
            name: m.Name,
            position: m.Position,
            tenure: m.Tenure,
            compensation: m.Compensation,
            ownership: m.Ownership
          }))}
        />
      </View>
    </View>
  );
}
