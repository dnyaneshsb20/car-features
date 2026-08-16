import React from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { Activity } from "lucide-react-native";

interface MenuItem {
  id: string;
  label: string;
  icon: any;
}

const menuItems: MenuItem[] = [
  { 
    id: "auto-intelligence", 
    label: "Auto Intelligence", 
    icon: Activity
  },
];

interface Props {
  activeTab: string;
  onTabChange: (id: string) => void;
}

export default function StrategicSidebar({ activeTab, onTabChange }: Props) {
  return (
    <View className="flex-1 bg-white pt-10 pb-4">
      <View className="px-5 mb-6">
        <Text className="text-xl font-extrabold text-gray-800">Strategic</Text>
        <Text className="text-xl font-extrabold text-gray-800">Intelligence</Text>
        <View className="h-1 w-10 bg-blue-600 mt-2 rounded-full" />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} className="px-3">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => onTabChange(item.id)}
              className={`flex-row items-center px-4 py-3 mb-2 rounded-xl transition-all border ${
                isActive ? "bg-blue-600 border-blue-600 shadow-sm" : "bg-white border-transparent"
              }`}
            >
              <Icon size={20} color={isActive ? "#ffffff" : "#6b7280"} />
              <Text className={`text-[15px] font-semibold ml-3 flex-1 ${isActive ? "text-white" : "text-gray-700"}`}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}
