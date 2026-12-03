// ─────────────────────────────────────────────────────────────────────────────
// BACKEND API URL (BRAND INTELLIGENCE & DIGITAL LAB)
// Change / comment / uncomment here in ONE single place for all Brand Intelligence tabs:
// ─────────────────────────────────────────────────────────────────────────────
//export const BASE_URL: string = "http://127.0.0.1:8000"; // Local
export const BASE_URL: string = "https://scaling-space-giggle-q74rv5j75vxj2xgq-8000.app.github.dev"; // Local
//export const BASE_URL: string = "https://car-features-9hep.onrender.com"; // Render Live
// export const BASE_URL: string =
//   typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
//     ? "http://127.0.0.1:8000"
//     : "https://car-features-9hep.onrender.com";

import axios from "axios";

// ─────────────────────────────────────────────────────────────────────────────
// HIGH-SPEED IN-MEMORY CACHE FOR BRAND INTELLIGENCE
// Caches dropdowns & static queries so tab switching & repeat selects load in 0ms!
// ─────────────────────────────────────────────────────────────────────────────
const apiCache = new Map<string, any>();

export async function cachedPost<T = any>(url: string, data?: any): Promise<{ data: T }> {
  const isMutation = url.endsWith('/save') || url.endsWith('/simulate');
  if (isMutation) {
    return axios.post<T>(url, data);
  }
  const key = `${url}::${JSON.stringify(data || {})}`;
  if (apiCache.has(key)) {
    return { data: apiCache.get(key) };
  }
  const response = await axios.post<T>(url, data);
  apiCache.set(key, response.data);
  return response;
}

import { lazy, Suspense, useState } from "react";
import {
  Fuel,
  BatteryCharging,
  IndianRupee,
  Search,
  Car,
  LineChart,
  TrendingUp,
  Badge,
  FlaskConical,
  AlertTriangle
} from "lucide-react";
import PricePoint from "./PricePoint";
import MinimumPriceFeature from "./MinimumPriceFeature";
import FeaturePriceBucket from "./FeaturePriceBucket";
import ModelComparison from "./ModelComparison";
import VariantSimulator from "./VariantSimulator";
import CompetitiveGapAlerts from "./CompetitiveGapAlerts";

const FeatureTrendAnalysis = lazy(() => import("./feature-trends/FeatureTrendAnalysis"));

function BrandIntelligence() {
  const [mode, setMode] = useState<string>("pricepoint");
  const [vehicleType, setVehicleType] = useState<string>("ICE");

  return (
    <div>
      {/* BUTTON SECTION */}
      <div className="flex flex-col items-center gap-1 py-1 px-1 bg-gradient-to-b from-gray-50 to-gray-100 shadow-inner">
        {/* VEHICLE TYPE TOGGLE */}
        <div className="bg-gray-200 p-0.5 rounded-2xl flex items-center gap-0.5 shadow-inner mb-1">
          <button
            onClick={() => setVehicleType("ICE")}
            className={`px-2 py-1 rounded-lg font-bold text-[11px] transition-all duration-300 flex items-center gap-1 ${vehicleType === "ICE"
                ? "bg-gradient-to-r from-green-600 to-green-700 text-white shadow-lg shadow-green-500/30"
                : "text-gray-600 hover:bg-gray-300 hover:text-gray-800"
              }`}
          >
            <Fuel className="text-[15px]" />
            <span className="ml-1">ICE (Petrol/Diesel/CNG)</span>
          </button>
          <button
            onClick={() => setVehicleType("EV")}
            className={`px-2 py-1 rounded-lg font-bold text-[11px] transition-all duration-300 flex items-center gap-1 ${vehicleType === "EV"
                ? "bg-gradient-to-r from-green-600 to-green-700 text-white shadow-lg shadow-green-500/30"
                : "text-gray-600 hover:bg-gray-300 hover:text-gray-800"
              }`}
          >
            <BatteryCharging className="text-[15px]" />
            <span className="ml-1">EV (Electric)</span>
          </button>
        </div>

        {/* MAIN NAV BUTTONS */}
        <div className="w-full flex flex-row justify-center items-stretch gap-1">
          <button
            onClick={() => setMode("pricepoint")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "pricepoint"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <IndianRupee
                className={`text-[15px] transition-transform duration-300 ${mode === "pricepoint" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Price Point Wise Feature Comparison</span>
            </span>
          </button>
          <button
            onClick={() => setMode("pricefeature")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "pricefeature"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <Search
                className={`text-[15px] transition-all duration-300 ${mode === "pricefeature" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Minimum Price Starting for Any Feature</span>
            </span>
          </button>
          <button
            onClick={() => setMode("pricebucket")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "pricebucket"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <Car
                className={`text-[15px] transition-all duration-300 ${mode === "pricebucket" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Feature By Price Buckets</span>
            </span>
          </button>
          <button
            onClick={() => setMode("modelcomparison")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "modelcomparison"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <LineChart
                className={`text-[15px] transition-all duration-300 ${mode === "modelcomparison" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Model to Model Comparison</span>
            </span>
          </button>
          
          <button
            onClick={() => setMode("gapalerts")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "gapalerts"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <AlertTriangle
                className={`text-[15px] transition-all duration-300 ${mode === "gapalerts" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Competitive Gap Alerts</span>
            </span>
          </button>
          <button
            onClick={() => setMode("variantsimulator")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "variantsimulator"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <FlaskConical
                className={`text-[15px] transition-all duration-300 ${mode === "variantsimulator" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Digital Laboratory</span>
            </span>
          </button>
          <button
            onClick={() => setMode("featuretrends")}
            className={`group relative flex-1 px-2 py-1 rounded-lg font-semibold text-[12px] transition-all duration-300 overflow-hidden flex items-center justify-center ${mode === "featuretrends"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
                : "bg-white border border-gray-300 text-gray-700"
              }`}
          >
            <span className="flex items-center justify-center gap-1 w-full">
              <TrendingUp
                className={`text-[15px] transition-transform duration-300 ${mode === "featuretrends" ? "text-white" : "text-blue-600"
                  }`}
              />
              <span className="ml-1">Feature Trend Analysis</span>
            </span>
          </button>
        </div>
      </div>

      {/* CONTENT */}
      <div className="p-2 font-sans">
        {mode === "" && (
          <div className="flex flex-col items-center justify-center py-8 md:py-6 px-2 animate-fadeIn">
            <div className="text-center max-w-2xl mx-auto">
              <Badge className="text-5xl md:text-6xl text-blue-400 mx-auto mb-4 animate-float" />
              <h3 className="text-xl md:text-2xl font-bold text-gray-800 mb-2">
                Welcome to TATA MOTORS Comparison Tool
              </h3>
              <p className="text-gray-600 text-sm md:text-base mb-4">
                Choose an option above to compare prices or search for specific features across TATA MOTORS and their Competitor Vehicles
              </p>
            </div>
          </div>
        )}
        {mode === "pricepoint" && <PricePoint vehicleType={vehicleType} />}
        {mode === "pricefeature" && <MinimumPriceFeature vehicleType={vehicleType} />}
        {mode === "pricebucket" && <FeaturePriceBucket vehicleType={vehicleType} />}
        {mode === "modelcomparison" && <ModelComparison vehicleType={vehicleType} />}
        {mode === "variantsimulator" && <VariantSimulator vehicleType={vehicleType} />}
        {mode === "gapalerts" && <CompetitiveGapAlerts vehicleType={vehicleType} />}
        {mode === "featuretrends" && (
          <Suspense fallback={<div className="p-4 text-center text-sm text-gray-600">Loading Feature Trend Analysis...</div>}>
            <FeatureTrendAnalysis vehicleType={vehicleType} />
          </Suspense>
        )}
      </div>
    </div>
  );
}

export default BrandIntelligence;