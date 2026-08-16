import React from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
// Assuming using react-navigation in mobile, but we will port the component logic to be similar
// For now we just use a prop or state to manage active tab since mobile routing is different
import {
  Network, Map as MapIcon, BarChart3, TrendingUp,
  LayoutDashboard, Megaphone, IndianRupee, Shield, BadgeDollarSign, Lock,
  Users
} from "lucide-react-native";

// In a real RN app, navigation would be passed as a prop or hook (useNavigation)
// We will mock the behavior to be a reusable component
interface CompetitiveSidebarProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  selectedRole?: string;
}

const menuItems = [
  { id: "marketing-intelligence", label: "Marketing Intelligence", icon: Network, path: "MarketingIntelligence" },
  { id: "customer-intelligence", label: "Customer Intelligence", icon: Users, path: "CustomerIntelligence" },
  { id: "brand-intelligence", label: "Brand Intelligence", icon: Megaphone, path: "BrandIntelligence" },
  { id: "command-center", label: "Command Centre", icon: LayoutDashboard, path: "CommandCenter" },
  { id: "price-intelligence", label: "Price Intelligence", icon: BadgeDollarSign, path: "PriceIntelligence" },
  { id: "swot", label: "SWOT & TOWS", icon: BarChart3, path: "SWOT" },
  { id: "scenario-simulator", label: "Scenario Simulator", icon: TrendingUp, path: "ScenarioSimulator" },
  { id: "governance", label: "Governance", icon: Shield, path: "Governance" },
  { id: "finance", label: "Finance", icon: IndianRupee, path: "Finance", comingSoon: true },
  { id: "market-map", label: "Market Map", icon: MapIcon, path: "MarketMap", comingSoon: true },
];

// Mock permission logic
const canAccessCITab = (role: string | undefined, tab: string) => {
  return true; // Simplified for now
};

const CompetitiveSidebar: React.FC<CompetitiveSidebarProps> = ({ activeTab, onTabChange, selectedRole }) => {
  return (
    <View className="flex-1 bg-white pt-10 pb-4">
      <View className="px-5 mb-6">
        <Text className="text-xl font-extrabold text-gray-800">Competitive</Text>
        <Text className="text-xl font-extrabold text-gray-800">Intelligence</Text>
        <View className="h-1 w-10 bg-blue-600 mt-2 rounded-full" />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} className="px-3">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isComingSoon = item.comingSoon === true;
          const isRoleRestricted = !!selectedRole && !canAccessCITab(selectedRole, item.id);
          const isDisabled = isComingSoon || isRoleRestricted;

          let buttonClass = "flex-row items-center px-4 py-3 mb-2 rounded-xl border ";
          let textClass = "text-[15px] font-semibold ml-3 flex-1 ";
          let iconColor = "#6b7280";

          if (isComingSoon) {
            buttonClass += "bg-gray-50 border-transparent";
            textClass += "text-gray-400";
            iconColor = "#9ca3af";
          } else if (isRoleRestricted) {
            buttonClass += "bg-red-50 border-red-100";
            textClass += "text-red-400";
            iconColor = "#f87171";
          } else if (isActive) {
            buttonClass += "bg-blue-600 border-blue-600 shadow-sm";
            textClass += "text-white";
            iconColor = "#ffffff";
          } else {
            buttonClass += "bg-white border-transparent";
            textClass += "text-gray-700";
          }

          return (
            <TouchableOpacity
              key={item.id}
              disabled={isDisabled}
              onPress={() => onTabChange(item.id)}
              className={buttonClass}
            >
              <Icon size={20} color={iconColor} />
              <Text className={textClass}>{item.label}</Text>
              {isRoleRestricted && <Lock size={14} color="#f87171" className="ml-1" />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

export default CompetitiveSidebar;
