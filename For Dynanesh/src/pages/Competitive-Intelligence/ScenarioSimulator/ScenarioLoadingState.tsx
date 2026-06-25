import { Sparkles } from 'lucide-react';
import React from 'react';

const ScenarioLoadingState: React.FC = () => {
  return (
    <section
  id="SCEN_loadingState"
  className="flex flex-col items-center justify-center py-14 space-y-6 min-h-[320px] rounded-2xl bg-white/60  backdrop-blur-md  "
>

  {/* Spinner Container */}
  <div className="relative flex items-center justify-center">

    {/* Outer Ring */}
    <div className="w-16 h-16 border-4 border-green-100 rounded-full"></div>

    {/* Spinning Ring */}
    <div
      className="absolute w-16 h-16 border-4 border-t-green-200 border-r-green-500 rounded-full animate-spin">
    </div>

    {/* Glow Layer */}
    <div className="absolute w-20 h-20 rounded-full animate-pulse"></div>

    {/* Center Icon */}
    <Sparkles className="absolute text-green-400 w-8 h-8 animate-pulse" />

  </div>

  {/* Text */}
  <div className="text-center space-y-1">
    <h3
      id="SCEN_loaderText"
      className="text-base font-semibold text-slate-600  tracking-wide"
    >
      Analyzing scenario...
    </h3>

    <p className="text-xs text-slate-400">
      Generating strategic intelligence
    </p>

    <p className="text-[11px] text-slate-400 italic">
      Usually takes a few seconds
    </p>
  </div>

</section>

  );
};

export default ScenarioLoadingState;