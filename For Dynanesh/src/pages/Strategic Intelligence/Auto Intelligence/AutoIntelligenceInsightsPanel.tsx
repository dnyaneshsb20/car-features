import React from 'react';
import type { AutoIntelligenceInsightsPanelProps } from '../../../types/autointelligence';

const AutoIntelligenceInsightsPanel: React.FC<AutoIntelligenceInsightsPanelProps> = ({ 
  label, 
  tagInfo, 
  items, 
  total, 
  sourceCount 
}) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col h-[320px]">
      <div className="bg-white px-3 py-1.5 border-b border-slate-100 flex justify-between items-center shrink-0">
        <span className="font-bold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2">
          {label}
        </span>
        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${tagInfo.colorClass}`}>
          {tagInfo.label}
        </span>
      </div>
      <div className="p-2 flex-1 overflow-y-auto">
        {total > items.length && (
          <div className="text-[10px] text-slate-400 italic mb-3">
            Showing top {items.length} of {total} combined across {sourceCount} sources
          </div>
        )}
        {items.length === 0 ? (
          <div className="text-slate-400 text-xs italic">No data available</div>
        ) : (
          <ul className="flex flex-col gap-1">
            {items.map((item, i) => (
              <li key={i} className="flex gap-2 bg-white border border-slate-100 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition-colors group">
                <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${tagInfo.bulletClass}`}></div>
                <span className="text-[12px] text-slate-700 leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AutoIntelligenceInsightsPanel;
