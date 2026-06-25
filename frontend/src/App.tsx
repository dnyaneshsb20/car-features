import { useState } from "react";
import PricePoint from "./components/PricePoint.tsx";
import MinimumPriceFeature from "./components/MinimumPriceFeature.tsx";
import { SiTata } from "react-icons/si";
import { FaRupeeSign, FaTags, FaSearch, FaCar, FaChartLine, FaBell } from "react-icons/fa";
import { GiGearHammer } from "react-icons/gi";
import { BsFillFuelPumpFill } from "react-icons/bs";
import { FaChargingStation } from "react-icons/fa6";
import FeaturePriceBucket from "./components/FeaturePriceBucket.tsx";
import MarketPositioning from "./components/MarketPositioning.tsx";
import CompetitiveGapAlerts from "./components/CompetitiveGapAlerts.tsx";
import VariantSimulator from "./components/VariantSimulator.tsx";
import { FaFlask } from "react-icons/fa";

function App() {
  const [mode, setMode] = useState<string>("price");
  const [vehicleType, setVehicleType] = useState<string>("ICE");

  return (
    <div>
      {/* 🔥 FULL WIDTH HEADER */}
      <div className="w-full relative overflow-hidden bg-gradient-to-r from-blue-800 via-blue-700 to-blue-900 px-6 py-5 md:px-8 md:py-2 shadow-xl">
        <div className="relative z-10">
          <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white text-center flex items-center justify-center gap-3 md:gap-4">
            <SiTata className="text-4xl md:text-5xl lg:text-6xl" />
            <span className="tracking-tight">TATA MOTORS</span>
          </h2>

          <p className="text-blue-100 text-center mb-1 text-sm md:text-base">
            Connecting Aspirations with Driving Innovation and Delivering Excellence
          </p>
        </div>
      </div>

      {/* 🔥 BUTTON SECTION */}
      <div className="flex flex-col items-center gap-4 py-5 md:py-6 px-4 bg-gradient-to-b from-gray-50 to-gray-100 shadow-inner">
        {/* 🔋 VEHICLE TYPE TOGGLE */}
        <div className="bg-gray-200 p-1.5 rounded-2xl flex items-center gap-2 shadow-inner mb-2">
          <button
            onClick={() => setVehicleType("ICE")}
            className={`px-6 py-2.5 rounded-xl font-bold text-sm md:text-base transition-all duration-300 flex items-center gap-2 ${
              vehicleType === "ICE"
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/30"
                : "text-gray-600 hover:bg-gray-300 hover:text-gray-800"
            }`}
          >
            <BsFillFuelPumpFill className="text-base md:text-lg" />
            ICE (Petrol/Diesel/CNG)
          </button>
          <button
            onClick={() => setVehicleType("EV")}
            className={`px-6 py-2.5 rounded-xl font-bold text-sm md:text-base transition-all duration-300 flex items-center gap-2 ${
              vehicleType === "EV"
                ? "bg-gradient-to-r from-green-600 to-green-700 text-white shadow-lg shadow-green-500/30"
                : "text-gray-600 hover:bg-gray-300 hover:text-gray-800"
            }`}
          >
            <FaChargingStation className="text-base md:text-lg" />
            EV (Electric)
          </button>
        </div>

        <div className="flex flex-col sm:flex-row justify-center items-center gap-4 md:gap-5 w-full">
          {/* BUTTON 1 */}
        <button
          onClick={() => setMode("price")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "price"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaRupeeSign
              className={`text-lg md:text-xl transition-transform duration-300 group-hover:rotate-180 ${
                mode === "price" ? "text-white" : "text-blue-600"
              }`}
            />
            Price Point Wise Feature Comparison
            <FaTags
              className={`text-sm md:text-base transition-all duration-300 group-hover:scale-110 ${
                mode === "price" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "price" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>

        {/* BUTTON 2 */}
        <button
          onClick={() => setMode("feature")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "feature"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaSearch
              className={`text-lg md:text-xl transition-all duration-300 group-hover:scale-110 ${
                mode === "feature" ? "text-white" : "text-blue-600"
              }`}
            />
            Minimum Price Starting for Any Feature
            <GiGearHammer
              className={`text-sm md:text-base transition-all duration-300 group-hover:translate-x-1 ${
                mode === "feature" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "feature" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>

        {/* BUTTON 3 */}
        <button
          onClick={() => setMode("tab3")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "tab3"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaCar
              className={`text-lg md:text-xl transition-all duration-300 group-hover:scale-110 ${
                mode === "tab3" ? "text-white" : "text-blue-600"
              }`}
            />
            Feature By Price Buckets
            <GiGearHammer
              className={`text-sm md:text-base transition-all duration-300 group-hover:translate-x-1 ${
                mode === "tab3" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "tab3" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>

        {/* BUTTON 4 */}
        <button
          onClick={() => setMode("market")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "market"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaChartLine
              className={`text-lg md:text-xl transition-all duration-300 group-hover:scale-110 ${
                mode === "market" ? "text-white" : "text-blue-600"
              }`}
            />
            Model to Model Comparison
            <GiGearHammer
              className={`text-sm md:text-base transition-all duration-300 group-hover:translate-x-1 ${
                mode === "market" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "market" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>

        {/* BUTTON 5 */}
        <button
          onClick={() => setMode("alerts")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "alerts"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaBell
              className={`text-lg md:text-xl transition-all duration-300 group-hover:scale-110 ${
                mode === "alerts" ? "text-white" : "text-blue-600"
              }`}
            />
            Competitive Gap Alerts
            <GiGearHammer
              className={`text-sm md:text-base transition-all duration-300 group-hover:translate-x-1 ${
                mode === "alerts" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "alerts" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>

        {/* BUTTON 6: Simulator */}
        <button
          onClick={() => setMode("simulator")}
          className={`group relative px-5 md:px-6 py-2.5 md:py-3 rounded-xl font-semibold text-sm md:text-base transition-all duration-300 transform hover:scale-105 hover:shadow-xl overflow-hidden ${
            mode === "simulator"
              ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30"
              : "bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <span className="relative z-10 flex items-center gap-2">
            <FaFlask
              className={`text-lg md:text-xl transition-all duration-300 group-hover:scale-110 ${
                mode === "simulator" ? "text-white" : "text-blue-600"
              }`}
            />
            Variant Simulator & Planner
            <GiGearHammer
              className={`text-sm md:text-base transition-all duration-300 group-hover:translate-x-1 ${
                mode === "simulator" ? "text-white" : "text-blue-500"
              }`}
            />
          </span>

          {mode !== "simulator" && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-blue-100 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
          )}
        </button>
        </div>
      </div>

      {/* 🔽 CONTENT */}
      <div className="p-5 font-sans">
        {mode === "" && (
          <div className="flex flex-col items-center justify-center py-16 md:py-10 px-4 animate-fadeIn">
            <div className="text-center max-w-2xl mx-auto">
              <SiTata className="text-6xl md:text-8xl text-blue-400 mx-auto mb-6 animate-float" />
              <h3 className="text-2xl md:text-3xl font-bold text-gray-800 mb-3">
                Welcome to TATA MOTORS Comparison Tool
              </h3>
              <p className="text-gray-600 text-base md:text-lg mb-6">
                Choose an option above to compare prices or search for specific features across TATA MOTORS and their Competitor Vehicles
              </p>
            </div>
          </div>
        )}
        {mode === "price" && <PricePoint vehicleType={vehicleType} />}
        {mode === "feature" && <MinimumPriceFeature vehicleType={vehicleType} />}
        {mode === "tab3" && <FeaturePriceBucket vehicleType={vehicleType} />}
        {mode === "market" && <MarketPositioning vehicleType={vehicleType} />}
        {mode === "alerts" && <CompetitiveGapAlerts vehicleType={vehicleType} />}
        {mode === "simulator" && <VariantSimulator vehicleType={vehicleType} />}
      </div>
    </div>
  );
}

export default App;
