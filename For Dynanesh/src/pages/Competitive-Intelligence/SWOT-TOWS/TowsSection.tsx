import React from 'react';
import type { TowsSectionProps } from '../../../types/swot_tows';

const TowsSection: React.FC<TowsSectionProps> = ({ strategies }) => {
  const towsItems = [
    { key: 'so', title: 'SO Strategy', description: strategies.so, color: 'bg-emerald-50 border-emerald-200' },
    { key: 'wo', title: 'WO Strategy', description: strategies.wo, color: 'bg-amber-50 border-amber-200' },
    { key: 'st', title: 'ST Strategy', description: strategies.st, color: 'bg-blue-50 border-blue-200' },
    { key: 'wt', title: 'WT Strategy', description: strategies.wt, color: 'bg-rose-50 border-rose-200' },
  ];

  return (
    <div className="tows-section mt-8">
      <h2 className="swot-subheading text-lg font-bold text-slate-700 mb-4 pb-2 border-b border-slate-200">
        TOWS Strategies
      </h2>
      <div className="tows-grid grid grid-cols-1 md:grid-cols-2 gap-4">
        {towsItems.map((item) => (
          <div 
            key={item.key} 
            className={`tows-item p-4 rounded-xl border ${item.color} shadow-sm hover:shadow-md transition-shadow duration-200`}
          >
            <strong className="block text-sm font-bold text-slate-800 mb-2">{item.title}</strong>
            <p className="text-sm text-slate-700 leading-relaxed">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TowsSection;