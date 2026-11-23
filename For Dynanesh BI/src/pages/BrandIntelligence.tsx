import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Fuel, BatteryCharging } from "lucide-react-native";

import { TataHeaderLeft, CustomHeaderTitle, UserHeaderRight } from "../components/Header";
import { RENDER_URL, LOCAL_URL, BASE_URL, cachedPost } from "../api/brandIntelligenceApi";
export { RENDER_URL, LOCAL_URL, BASE_URL, cachedPost };

import ModelComparison from "./ModelComparison/ModelComparison";

export default function BrandIntelligence() {
  const [vehicleType, setVehicleType] = useState<string>("ICE");

  // Pre-warm Model to Model Comparison endpoints on mount for instant 0ms dropdowns
  useEffect(() => {
    cachedPost(`${BASE_URL}/tata-model`, { module: 'market', action: 'models', vehicle_type: 'ICE' }).catch(() => {});
    cachedPost(`${BASE_URL}/oem-one`, { module: 'market', action: 'oems', vehicle_type: 'ICE' }).catch(() => {});
  }, []);

  return (
    <View className="flex-1 bg-slate-50">
      {/* ─────────────────────────────────────────────────────────────
          1. TOP SPIRO APP HEADER
      ───────────────────────────────────────────────────────────── */}
      <View
        className="flex-row items-center justify-between px-3 py-2.5 bg-white border-b border-slate-200"
        style={{ elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 3 }}
      >
        <TataHeaderLeft />
        <CustomHeaderTitle />
        <UserHeaderRight />
      </View>

      {/* ─────────────────────────────────────────────────────────────
          2. SUBHEADER: VEHICLE TYPE TOGGLE (ICE / EV)
      ───────────────────────────────────────────────────────────── */}
      <View
        className="bg-white px-3 py-2 border-b border-slate-200"
        style={{ elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2 }}
      >
        <View className="flex-row bg-slate-100 rounded-xl p-1 justify-center">
          <TouchableOpacity
            onPress={() => setVehicleType("ICE")}
            className={`flex-1 py-2 rounded-lg flex-row items-center justify-center ${
              vehicleType === "ICE" ? "bg-emerald-600 shadow-sm" : "bg-transparent"
            }`}
            activeOpacity={0.8}
          >
            <Fuel color={vehicleType === "ICE" ? "#ffffff" : "#64748b"} size={15} />
            <Text
              className={`ml-2 text-xs font-bold ${
                vehicleType === "ICE" ? "text-white" : "text-slate-600"
              }`}
            >
              ICE (Petrol/Diesel/CNG)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setVehicleType("EV")}
            className={`flex-1 py-2 rounded-lg flex-row items-center justify-center ${
              vehicleType === "EV" ? "bg-emerald-600 shadow-sm" : "bg-transparent"
            }`}
            activeOpacity={0.8}
          >
            <BatteryCharging color={vehicleType === "EV" ? "#ffffff" : "#64748b"} size={15} />
            <Text
              className={`ml-2 text-xs font-bold ${
                vehicleType === "EV" ? "text-white" : "text-slate-600"
              }`}
            >
              EV (Electric)
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─────────────────────────────────────────────────────────────
          3. MAIN CONTENT AREA: MODEL TO MODEL COMPARISON ONLY
      ───────────────────────────────────────────────────────────── */}
      <View className="flex-1">
        <ModelComparison vehicleType={vehicleType} />
      </View>
    </View>
  );
}
