import { useState } from "react";
import { Car, Layers, TrendingUp } from "lucide-react";
import ModelWiseProgression from "./ModelWiseProgression";
import SegmentWiseProgression from "./SegmentWiseProgression";

interface Props {
  vehicleType?: string;
}

const FeatureTrendAnalysis = ({ vehicleType = "ICE" }: Props) => {
  const [viewMode, setViewMode] = useState<"model" | "segment">("model");

  return (
    <div className="w-full mx-auto pt-1.5 pb-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4 pb-3 border-b-2 border-blue-600 bg-white p-3 rounded-xl shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg md:text-xl text-slate-800 font-bold m-0 tracking-tight">
              Feature Trend Analysis
            </h2>
            <p className="text-xs text-slate-500 m-0">
              Cross-generational feature adoption and segment-level competitive trends
            </p>
          </div>
        </div>

        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("model")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === "model"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Model Wise
          </button>
          <button
            type="button"
            onClick={() => setViewMode("segment")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === "segment"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Segment Wise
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
