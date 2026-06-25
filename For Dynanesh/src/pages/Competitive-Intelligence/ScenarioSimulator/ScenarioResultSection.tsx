import React, { useEffect, useState } from 'react';
import type { ScenarioData } from './ScenarioSimulator';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';

interface ScenarioResultSectionProps {
  data: ScenarioData;
}

const ScenarioResultSection: React.FC<ScenarioResultSectionProps> = ({ data }) => {
  const [summaryText, setSummaryText] = useState('');
  const [currentCharIndex, setCurrentCharIndex] = useState(0);

  // Typewriter effect for summary
  useEffect(() => {
    if (!data.summary) return;

    const interval = setInterval(() => {
      if (currentCharIndex < data.summary.length) {
        setSummaryText(prev => prev + data.summary[currentCharIndex]);
        setCurrentCharIndex(prev => prev + 1);
      } else {
        clearInterval(interval);
      }
    }, 12);

    return () => clearInterval(interval);
  }, [data.summary, currentCharIndex]);

  // Reset when data changes
  useEffect(() => {
    setSummaryText('');
    setCurrentCharIndex(0);
  }, [data]);

  return (
    <section id="SCEN_resultSection" className="space-y-6 fade-in mt-6">
      {/* Summary Card */}
      <div className="bg-white  rounded-2xl p-6 border-2 border-blue-200 ">
        <h3 className="font-black text-xs text-gray-600 uppercase tracking-[0.25em] mb-4 flex items-center gap-2">
          <FileText className="text-green-400 w-5 h-5" />
          Executive Summary
        </h3>
        <p id="SCEN_summaryText" className="text-base text-gray-500  leading-relaxed">
          {summaryText}
          {currentCharIndex < data.summary.length && (
            <span className="animate-pulse">▌</span>
          )}
        </p>
      </div>

      {/* Strategies & Risks */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="space-y-4">
          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-1">
            <CheckCircle2 className="text-emerald-500 w-4 h-4" />
            Mitigation Strategies
          </h4>
          <div id="SCEN_strategyList" className="space-y-3">
            {data.strategies && data.strategies.length > 0 ? (
              data.strategies.map((strategy, index) => (
                <div
                  key={index}
                  className="bg-emerald-50/70  p-4 rounded-xl border border-emerald-100  flex items-start gap-3"
                >
                  <CheckCircle2 className="text-emerald-500 mt-0.5 w-5 h-5" />
                  <span className="text-sm leading-relaxed">{strategy}</span>
                </div>
              ))
            ) : (
              <div className="text-sm text-slate-500 p-4 italic">
                No mitigation strategies returned
              </div>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-1">
            <AlertTriangle className="text-rose-500 w-4 h-4" />
            Key Threats
          </h4>
          <div id="SCEN_riskList" className="space-y-3">
            {data.risks && data.risks.length > 0 ? (
              data.risks.map((risk, index) => (
                <div
                  key={index}
                  className="bg-rose-50/70  p-4 rounded-xl border border-rose-100  flex items-start gap-3"
                >
                  <AlertTriangle className="text-rose-500 mt-0.5 w-5 h-5" />
                  <span className="text-sm leading-relaxed">{risk}</span>
                </div>
              ))
            ) : (
              <div className="text-sm text-slate-500 p-4 italic">
                No critical risks identified
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScenarioResultSection;