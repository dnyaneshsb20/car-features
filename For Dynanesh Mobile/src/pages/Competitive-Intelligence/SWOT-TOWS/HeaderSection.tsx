import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Map, Zap, Menu } from 'lucide-react-native';

interface HeaderSectionProps {
  onToggleSidebar?: () => void;
  selectedCompany: string;
  onCompanyChange: (company: string) => void;
}

export default function HeaderSection({ onToggleSidebar, selectedCompany, onCompanyChange }: HeaderSectionProps) {
  const companies = [
    { id: 'maruti', label: 'Maruti Suzuki' },
    { id: 'hyundai', label: 'Hyundai' },
    { id: 'toyota', label: 'Toyota' },
    { id: 'mahindra', label: 'Mahindra' }
  ];
  return (
    <View className="mb-6 w-full">
      {/* HEADER SECTION */}
      <View className="flex-row items-center justify-between mb-4 pb-2 border-b-2 border-blue-600">
        <View className="flex-row items-center gap-2">
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <Map color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">SWOT & TOWS</Text>
        </View>
      </View>
      
      <Text className="text-gray-500 text-sm mb-4">
        Deep dive into our competitive position and strategic action plans.
      </Text>

      <View className="flex-row items-center justify-center flex-wrap gap-2">
        {companies.map(c => (
          <TouchableOpacity
            key={c.id}
            onPress={() => onCompanyChange(c.id)}
            className={`px-3 py-1.5 rounded-full border ${selectedCompany === c.id ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`}
          >
            <Text className={`font-semibold text-sm ${selectedCompany === c.id ? 'text-white' : 'text-gray-600'}`}>
              {c.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
