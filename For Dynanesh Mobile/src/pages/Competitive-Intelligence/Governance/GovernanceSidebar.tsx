import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image } from 'react-native';

interface Company {
  id: string;
  name: string;
  icon: string;
  location: string;
  description?: string;
}

interface Props {
  companies: Company[];
  currentId: string;
  onSelect: (id: string) => void;
}

export default function GovernanceSidebar({ companies, currentId, onSelect }: Props) {
  return (
    <View className="bg-white border-b border-gray-100">
      <View className="p-4 border-b border-gray-100">
        <Text className="text-base font-semibold text-gray-800">Companies</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-2 py-2">
        {companies.map(c => (
          <TouchableOpacity
            key={c.id}
            onPress={() => onSelect(c.id)}
            className={`flex-row items-center gap-3 p-2 mx-1 rounded-lg border transition ${
              currentId === c.id ? 'bg-blue-50 border-blue-600' : 'bg-white border-gray-200'
            }`}
            style={{ minWidth: 150 }}
          >
            <View className="w-8 h-8 rounded-md bg-gray-50 items-center justify-center">
              <Image source={{ uri: c.icon }} className="w-6 h-6" resizeMode="contain" />
            </View>
            <View>
              <Text className={`text-sm font-medium ${currentId === c.id ? 'text-blue-800' : 'text-gray-800'}`}>
                {c.name}
              </Text>
              <Text className="text-xs text-gray-500">{c.location}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
