import React, { useState } from "react";
import { TrendingUp, Car, Layers } from "lucide-react";
import ModelWiseProgression from "./ModelWiseProgression";
import SegmentWiseProgression from "./SegmentWiseProgression";

interface Props {
  vehicleType?: string;
}

const FeatureTrendAnalysis: React.FC<Props> = ({ vehicleType = "ICE" }) => {
  // Mode Selection: 'model' is primary, 'segment' is secondary
  const [viewMode, setViewMode] = useState<"model" | "segment">("model");

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      {/* 1. TOP TITLE & MODE TOGGLE */}
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <div className="flex items-center gap-2">
          <TrendingUp className="text-[22px] text-blue-600" />
          <h2 className="text-[20px] text-[#333] font-bold m-0">Feature Trend Analysis</h2>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
          <button
            onClick={() => setViewMode("model")}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === "model"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Model Wise Progression
          </button>
          <button
            onClick={() => setViewMode("segment")}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === "segment"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Segment Wise Progression
          </button>
        </div>
      </div>

      {viewMode === "model" ? (
        <ModelWiseProgression vehicleType={vehicleType} />
      ) : (
        <SegmentWiseProgression vehicleType={vehicleType} />
      )}
    </div>
  );
};

export default FeatureTrendAnalysis;

