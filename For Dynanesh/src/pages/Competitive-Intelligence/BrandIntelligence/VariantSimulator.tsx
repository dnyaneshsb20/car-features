import React, { useState } from 'react';
import { FlaskConical, Car } from "lucide-react";
import ExistingModel from './ExistingModel';
import NewCarModel from './NewCarModel';

interface Props {
  vehicleType?: string;
}

const VariantSimulator: React.FC<Props> = ({ vehicleType = 'ICE' }) => {
  // ── Tab Mode: Existing Models vs New Car Models ──
  const [activeTab, setActiveTab] = useState<'existing' | 'new-model'>('existing');

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      {/* 1. TITLE HEADER */}
      <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-blue-600">
        <FlaskConical className="text-[22px] text-blue-600" />
        <h2 className="text-[20px] text-[#333] font-bold m-0">Digital Laboratory</h2>
      </div>

      {/* FULL-WIDTH TAB SWITCHER */}
      <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 mb-4 w-full">
        <button
          onClick={() => setActiveTab('existing')}
          className={`flex-1 py-2.5 px-4 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'existing'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <Car className="w-4 h-4" />
          <span>Existing Models</span>
        </button>
        <button
          onClick={() => setActiveTab('new-model')}
          className={`flex-1 py-2.5 px-4 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === 'new-model'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <FlaskConical className="w-4 h-4" />
          <span>New Car Models</span>
        </button>
      </div>

      {activeTab === 'new-model' ? (
        <NewCarModel vehicleType={vehicleType} />
      ) : (
        <ExistingModel vehicleType={vehicleType} />
      )}
    </div>
  );
};

export default VariantSimulator;
