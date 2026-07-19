import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { 
  CheckSquare, Square, ChevronDown, Activity, Search
} from 'lucide-react';
import { strategicIntelligenceData } from '../../../data/strategic-intelligence-data';
import AutoIntelligenceInsightsPanel from './AutoIntelligenceInsightsPanel';
import type { InsightKey, TagInfo } from '../../../types/autointelligence';

// Color Palette (TATA Theme + Dashboard accents)
const COLORS = ["#0047b3", "#005ce6", "#3385ff", "#66a3ff", "#00a3cc", "#00ccff", "#33d6ff"];
const BAR_COLORS = COLORS;

const INSIGHT_KEYS: InsightKey[] = [
  'key_insights', 'trends', 'competitive', 'market_opportunity', 
  'product_intelligence', 'customer_intelligence', 'recommendations'
];

const CAP_PER_CATEGORY = 20;



const CATEGORY_LABELS: Record<InsightKey, string> = {
  key_insights: "Key Insights",
  trends: "Market Trends",
  competitive: "Competitive Landscape",
  market_opportunity: "Market Opportunities",
  product_intelligence: "Product Intelligence",
  customer_intelligence: "Customer Intelligence",
  recommendations: "Strategic Recommendations"
};

const PANEL_TAGS: Record<InsightKey, TagInfo> = {
  key_insights: { label: 'Top Signals', colorClass: 'bg-orange-50 text-orange-600', bulletClass: 'bg-orange-500' },
  trends: { label: 'Directional', colorClass: 'bg-blue-50 text-blue-600', bulletClass: 'bg-blue-600' },
  competitive: { label: 'Competitive', colorClass: 'bg-red-50 text-red-600', bulletClass: 'bg-red-500' },
  market_opportunity: { label: 'Opportunity', colorClass: 'bg-teal-50 text-teal-700', bulletClass: 'bg-teal-600' },
  product_intelligence: { label: 'Product', colorClass: 'bg-orange-50 text-orange-600', bulletClass: 'bg-orange-500' },
  customer_intelligence: { label: 'Customer', colorClass: 'bg-blue-50 text-blue-600', bulletClass: 'bg-blue-600' },
  recommendations: { label: 'Action Items', colorClass: 'bg-teal-50 text-teal-700', bulletClass: 'bg-teal-600' }
};

const AutoIntelligenceDashboard: React.FC = () => {
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const sourcesList = strategicIntelligenceData.metadata.sources.map(s => s.name);
  const filteredSources = sourcesList.filter(src => src.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSourceToggle = (source: string) => {
    setSelectedSources(prev => 
      prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]
    );
  };

  const handleSelectAll = () => {
    setSelectedSources([]);
  };

  const isAll = selectedSources.length === 0;
  const activeSources = isAll ? sourcesList : selectedSources;

  // Round-robin merge
  const { mergedInsights, totals } = useMemo(() => {
    const data: Record<string, string[]> = {};
    const countTotals: Record<string, number> = {};
    
    if (isAll && strategicIntelligenceData.insights) {
      // If we are showing all and there's a global insights object, use it directly
      INSIGHT_KEYS.forEach(k => {
        data[k] = (strategicIntelligenceData.insights as any)[k] || [];
        countTotals[k] = (strategicIntelligenceData.insights as any)[k]?.length || 0;
      });
      return { mergedInsights: data, totals: countTotals };
    }

    INSIGHT_KEYS.forEach(k => {
      const perSource = activeSources.map(name => {
        const src = (strategicIntelligenceData.source_insights as any)?.[name];
        return (src && src[k]) ? (src[k] as string[]) : [];
      });

      const uniqueAll = new Set<string>();
      perSource.forEach(arr => arr.forEach(item => uniqueAll.add(item)));
      countTotals[k] = uniqueAll.size;

      const pointers = perSource.map(() => 0);
      const added = new Set<string>();
      const result: string[] = [];
      let madeProgress = true;
      
      while (result.length < CAP_PER_CATEGORY && madeProgress) {
        madeProgress = false;
        for (let s = 0; s < perSource.length && result.length < CAP_PER_CATEGORY; s++) {
          const arr = perSource[s];
          while (pointers[s] < arr.length) {
            const item = arr[pointers[s]++];
            if (!added.has(item)) {
              added.add(item);
              result.push(item);
              madeProgress = true;
              break;
            }
          }
        }
      }
      data[k] = result;
    });

    return { mergedInsights: data, totals: countTotals };
  }, [activeSources, isAll]);

  // Chart data
  const chartData = INSIGHT_KEYS.map((key) => ({
    name: CATEGORY_LABELS[key],
    shortName: key === 'product_intelligence' ? 'Product' : key === 'customer_intelligence' ? 'Customer' : key === 'market_opportunity' ? 'Opportunity' : CATEGORY_LABELS[key],
    value: totals[key] || 0
  }));

  const activeFeedsCount = activeSources.length;
  const strategicSignalsCount = totals['key_insights'] || 0;
  const actionItemsCount = totals['recommendations'] || 0;

  return (
    <div className="bg-[#f8fafc] min-h-[calc(100vh-64px)] text-slate-800 pb-4 animate-fadeIn rounded-xl">


      <div className="max-w-[1600px] mx-auto px-3 py-2">
        
        {/* Controls */}
        <div className="flex justify-end mb-3">
          <div className="relative">
            <div className="relative flex items-center">
              <Search className="absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={isAll ? 'All sources' : `${selectedSources.length} sources`}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!isFilterOpen) setIsFilterOpen(true);
                }}
                onClick={() => setIsFilterOpen(true)}
                className="bg-white border border-slate-200 shadow-sm text-sm font-semibold pl-9 pr-9 py-2 rounded-lg text-slate-700 w-[240px] focus:outline-none focus:border-blue-400 transition-colors placeholder:text-slate-700 placeholder:font-semibold"
              />
              <button 
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className="absolute right-2 p-1 text-slate-500 hover:text-slate-700 rounded-md"
              >
                <ChevronDown size={16} />
              </button>
            </div>
            {isFilterOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsFilterOpen(false)}></div>
                <div className="absolute right-0 mt-2 w-[320px] bg-white border border-slate-200 shadow-xl rounded-xl p-2 z-50 flex flex-col">
                  <div className="max-h-[280px] overflow-y-auto pr-1">
                    {searchQuery === "" && (
                      <>
                        <div 
                          className="flex items-center gap-3 px-3 py-2 hover:bg-blue-50 rounded-lg cursor-pointer transition-colors"
                          onClick={handleSelectAll}
                        >
                          {isAll ? <CheckSquare className="text-blue-600 flex-shrink-0" size={16} /> : <Square className="text-slate-400 flex-shrink-0" size={16} />}
                          <span className="text-sm font-medium text-slate-700">All Sources</span>
                        </div>
                        <div className="h-px bg-slate-100 my-1"></div>
                      </>
                    )}
                    {filteredSources.length > 0 ? (
                      filteredSources.map(src => (
                        <div 
                          key={src}
                          className="flex items-center gap-3 px-3 py-2 hover:bg-blue-50 rounded-lg cursor-pointer transition-colors"
                          onClick={() => handleSourceToggle(src)}
                        >
                          {!isAll && selectedSources.includes(src) ? <CheckSquare className="text-blue-600 flex-shrink-0" size={16} /> : <Square className="text-slate-400 flex-shrink-0" size={16} />}
                          <span className="text-xs font-medium text-slate-600 truncate" title={src}>{src}</span>
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-4 text-center text-sm text-slate-500">No sources found</div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* STAT STRIP */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 relative overflow-hidden border-l-4 border-l-blue-600 hover:shadow-md transition-shadow">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Intelligence Feeds</div>
            <div className="text-4xl font-black text-slate-800 leading-none">{activeFeedsCount}</div>
            <div className="text-xs text-slate-500 mt-2 font-medium">active data sources tracked</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 relative overflow-hidden border-l-4 border-l-blue-400 hover:shadow-md transition-shadow">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Strategic Signals</div>
            <div className="text-4xl font-black text-slate-800 leading-none">{strategicSignalsCount}</div>
            <div className="text-xs text-slate-500 mt-2 font-medium">insights synthesised this cycle</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 relative overflow-hidden border-l-4 border-l-[#00a3cc] hover:shadow-md transition-shadow">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Action Items</div>
            <div className="text-4xl font-black text-slate-800 leading-none">{actionItemsCount}</div>
            <div className="text-xs text-slate-500 mt-2 font-medium">recommendations for leadership</div>
          </div>
        </div>

        {/* RECOMMENDATIONS */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-3 hover:shadow-md transition-shadow">
          <div className="bg-slate-50/80 px-3 py-1.5 border-b border-slate-100 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-800 uppercase tracking-wide flex items-center gap-2">
              <CheckSquare size={16} className="text-blue-600" /> Strategic Recommendations
            </span>
            <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Action Items</span>
          </div>
          <div className="p-3">
            {totals['recommendations'] > mergedInsights['recommendations'].length && (
              <div className="text-[10px] text-slate-400 italic mb-4">
                Showing top {mergedInsights['recommendations'].length} of {totals['recommendations']} combined across {activeSources.length} sources
              </div>
            )}
            {mergedInsights['recommendations'].length === 0 ? (
              <div className="text-slate-400 text-sm">No recommendations</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 max-h-[220px] overflow-y-auto pr-2">
                {mergedInsights['recommendations'].map((rec, i) => (
                  <div key={i} className="bg-blue-50/50 border border-blue-100 px-3 py-2 rounded-lg flex flex-col gap-1 hover:bg-blue-50 transition-colors">
                    <span className="text-2xl font-black text-blue-200 leading-none">{String(i + 1).padStart(2, '0')}</span>
                    <span className="text-xs text-slate-700 font-medium leading-relaxed">{rec}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* GRID LAYOUT FOR INSIGHTS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          {['key_insights', 'trends'].map(key => {
            const insightKey = key as InsightKey;
            return (
              <AutoIntelligenceInsightsPanel 
                key={insightKey} 
                label={CATEGORY_LABELS[insightKey]}
                tagInfo={PANEL_TAGS[insightKey]}
                items={mergedInsights[insightKey]} 
                total={totals[insightKey]} 
                sourceCount={activeSources.length} 
              />
            );
          })}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          {['competitive', 'market_opportunity'].map(key => {
            const insightKey = key as InsightKey;
            return (
              <AutoIntelligenceInsightsPanel 
                key={insightKey} 
                label={CATEGORY_LABELS[insightKey]}
                tagInfo={PANEL_TAGS[insightKey]}
                items={mergedInsights[insightKey]} 
                total={totals[insightKey]} 
                sourceCount={activeSources.length} 
              />
            );
          })}
        </div>

        {/* BOTTOM ROW WITH CHART */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {['product_intelligence', 'customer_intelligence'].map(key => {
            const insightKey = key as InsightKey;
            return (
              <AutoIntelligenceInsightsPanel 
                key={insightKey} 
                label={CATEGORY_LABELS[insightKey]}
                tagInfo={PANEL_TAGS[insightKey]}
                items={mergedInsights[insightKey]} 
                total={totals[insightKey]} 
                sourceCount={activeSources.length} 
              />
            );
          })}
          
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col h-[320px]">
            <div className="bg-slate-50/80 px-3 py-1.5 border-b border-slate-100 flex justify-between items-center shrink-0">
              <span className="font-bold text-sm text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <Activity size={16} className="text-[#00a3cc]" /> Coverage by Category
              </span>
              <span className="text-[10px] bg-[#e6f9ff] text-[#00a3cc] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Chart</span>
            </div>
            <div className="p-3 flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="shortName" 
                    tick={{ fontSize: 10, fill: '#94a3b8' }} 
                    axisLine={false} 
                    tickLine={false}
                    angle={-45}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}
                    cursor={{ fill: 'rgba(241,245,249,0.5)' }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {chartData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};



export default AutoIntelligenceDashboard;
