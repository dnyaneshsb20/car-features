import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal } from "react-native";
import {
  Fuel,
  BatteryCharging,
  IndianRupee,
  Search,
  Car,
  LineChart,
  Badge,
  FlaskConical,
  AlertTriangle,
  Menu,
  Megaphone
} from "lucide-react-native";
import PricePoint from "./PricePoint";
import MinimumPriceFeature from "./MinimumPriceFeature";
import FeaturePriceBucket from "./FeaturePriceBucket";
import ModelComparison from "./ModelComparison";
import VariantSimulator from "./VariantSimulator";
import CompetitiveGapAlerts from "./CompetitiveGapAlerts";

interface BrandIntelligenceProps {
  onToggleSidebar?: () => void;
}

export default function BrandIntelligence({ onToggleSidebar }: BrandIntelligenceProps) {
  const [mode, setMode] = useState<string>("pricepoint");
  const [vehicleType, setVehicleType] = useState<string>("ICE");
  const [navModalVisible, setNavModalVisible] = useState<boolean>(false);

  const navOptions = [
    { id: "pricepoint", label: "Price Point Wise Feature Comparison", icon: IndianRupee },
    { id: "pricefeature", label: "Minimum Price Starting for Any Feature", icon: Search },
    { id: "pricebucket", label: "Feature By Price Buckets", icon: Car },
    { id: "modelcomparison", label: "Model to Model Comparison", icon: LineChart },
    { id: "gapalerts", label: "Competitive Gap Alerts", icon: AlertTriangle },
    { id: "variantsimulator", label: "Digital Laboratory", icon: FlaskConical }
  ];

  const currentNav = navOptions.find(n => n.id === mode) || navOptions[0];
  const CurrentIcon = currentNav.icon;

  return (
    <View className="flex-1 bg-white">
      {/* HEADER SECTION */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b-2 border-blue-600">
        <View className="flex-row items-center " style={{ gap: 8.0 }}>
          {onToggleSidebar && (
            <TouchableOpacity onPress={onToggleSidebar} className="mr-2">
              <Menu color="#2563eb" size={24} />
            </TouchableOpacity>
          )}
          <Megaphone color="#2563eb" size={22} />
          <Text className="text-xl text-gray-800 font-bold">Brand Intelligence</Text>
        </View>
      </View>

      {/* HEADER TABS SECTION */}
      <View className="bg-gray-50 z-10 pb-2" style={{ elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:1}, shadowOpacity: 0.1, shadowRadius: 2 }}>
        {/* VEHICLE TYPE TOGGLE */}
        <View className="flex-row items-center justify-center p-2">
          <View className="flex-row bg-gray-200 rounded-full p-1">
            <TouchableOpacity
              onPress={() => setVehicleType("ICE")}
              className={`px-4 py-1.5 rounded-full flex-row items-center ${
        vehicleType === "ICE" ? "bg-green-600 " : "bg-transparent"
       }`}>
              <Fuel color={vehicleType === "ICE" ? "#fff" : "#4b5563"} size={16} />
              <Text
                className={`ml-1 text-xs font-bold ${
         vehicleType === "ICE" ? "text-white" : "text-gray-600"
        }`}
              >
                ICE (Petrol/Diesel/CNG)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setVehicleType("EV")}
              className={`px-4 py-1.5 rounded-full flex-row items-center ${
        vehicleType === "EV" ? "bg-green-600 " : "bg-transparent"
       }`} >
              <BatteryCharging color={vehicleType === "EV" ? "#fff" : "#4b5563"} size={16} />
              <Text
                className={`ml-1 text-xs font-bold ${
         vehicleType === "EV" ? "text-white" : "text-gray-600"
        }`}
              >
                EV (Electric)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* MAIN NAV BUTTONS - Dropdown Selector */}
        <View className="px-4 mt-2">
          <TouchableOpacity 
            onPress={() => setNavModalVisible(true)}
            className="flex-row items-center justify-between bg-white border border-gray-300 rounded-xl px-4 py-3"
          >
            <View className="flex-row items-center">
              <CurrentIcon color="#2563eb" size={18} />
              <Text className="ml-3 font-bold text-gray-800">{currentNav.label}</Text>
            </View>
            <Text className="text-gray-400 text-xs">▼</Text>
          </TouchableOpacity>
        </View>

        {/* Modal for Navigation */}
        <Modal visible={navModalVisible} transparent animationType="slide" onRequestClose={() => setNavModalVisible(false)}>
          <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View className="bg-white rounded-t-2xl p-4 max-h-[70%]">
              <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <Text className="text-base font-bold text-gray-800">Select View</Text>
                <TouchableOpacity onPress={() => setNavModalVisible(false)}>
                  <Text className="text-gray-500 font-bold text-lg">✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView>
                {navOptions.map((nav) => {
                  const Icon = nav.icon;
                  const isSelected = mode === nav.id;
                  return (
                    <TouchableOpacity
                      key={nav.id}
                      onPress={() => { setMode(nav.id); setNavModalVisible(false); }}
                      className={`flex-row items-center p-4 border-b border-gray-50 ${isSelected ? 'bg-blue-50' : ''}`}
                    >
                      <View className={`w-8 h-8 rounded-full items-center justify-center ${isSelected ? 'bg-blue-600' : 'bg-gray-100'}`}>
                        <Icon color={isSelected ? "#fff" : "#4b5563"} size={16} />
                      </View>
                      <Text className={`ml-3 text-sm ${isSelected ? 'text-blue-700 font-bold' : 'text-gray-700 font-semibold'}`}>
                        {nav.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>

      {/* CONTENT AREA */}
      <View className="flex-1">
        {mode === "" && (
          <View className="flex-1 items-center justify-center p-4">
            <Badge color="#60a5fa" size={48} className="mb-4" />
            <Text className="text-xl font-bold text-gray-800 mb-2 text-center">
              Welcome to Comparison Tool
            </Text>
            <Text className="text-gray-500 text-center text-sm">
              Choose an option above to compare prices or search for specific features across Vehicles.
            </Text>
          </View>
        )}
        {mode === "pricepoint" && <PricePoint vehicleType={vehicleType} />}
        {mode === "pricefeature" && <MinimumPriceFeature vehicleType={vehicleType} />}
        {mode === "pricebucket" && <FeaturePriceBucket vehicleType={vehicleType} />}
        {mode === "modelcomparison" && <ModelComparison vehicleType={vehicleType} />}
        {mode === "variantsimulator" && <VariantSimulator vehicleType={vehicleType} />}
        {mode === "gapalerts" && <CompetitiveGapAlerts vehicleType={vehicleType} />}
      </View>
    </View>
  );
}
