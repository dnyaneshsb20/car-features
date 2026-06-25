import React, { useState, useMemo, useCallback } from 'react';
import { Clock, MessageCircle, Info, Zap, MapPin } from 'lucide-react';
import { mockRiskEvents, mockOpportunityEvents } from '../../data/heat-map-data';
import type { OpportunityEvent, RiskEvent } from '../../types/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/dialog';
import { ScrollArea } from '../../components/scroll-area';
import { Badge } from '../../components/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../components/tooltip';
import { Button } from '../../components/button';
import ChatbotModal from '../../components/ChatbotModal';

// ── Deterministic color from source name ─────────────────────────────────────
const SOURCE_COLORS = [
  "bg-blue-600", "bg-emerald-600", "bg-violet-600", "bg-orange-500",
  "bg-rose-600",  "bg-teal-600",   "bg-indigo-600", "bg-amber-600",
];

const getSourceColor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return SOURCE_COLORS[Math.abs(hash) % SOURCE_COLORS.length];
};

// ── Generic Source Avatar — works for ANY source name ────────────────────────
const SourceAvatar: React.FC<{
  name: string; url: string; size?: "md" | "sm";
}> = ({ name, url, size = "md" }) => {
  const color = getSourceColor(name);
  const letter = name.trim()[0]?.toUpperCase() ?? "?";
  const dim = size === "md"
    ? "w-7 h-7 text-[11px] ring-2 ring-white border-2 border-slate-600"
    : "w-6 h-6 text-[10px] ring-2 ring-white border-2 border-slate-400";

  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <div className={`${dim} ${color} rounded-full flex items-center justify-center font-bold text-white shadow-md hover:shadow-lg hover:scale-110 transition-all select-none`}>
        {letter}
      </div>
    </a>
  );
};

interface LocationDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  locationData: {
    name: string;
    coordinates: [number, number];
    newsCount: number;
    avgScore: number;
    type: 'country' | 'state' | 'city';
  } | null;
  mode: 'risk' | 'opportunity';
}

type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';
type OpportunitySeverity = 'fair' | 'good' | 'excellent' | 'outstanding';

// News channels — no logo images needed anymore
const newsChannels = [
  { name: 'The Economic Times', url: 'https://economictimes.indiatimes.com/defaultinterstitial.cms' },
  { name: 'Hindustan Times',    url: 'https://www.hindustantimes.com/' },
  { name: 'Autocar Pro',        url: 'https://www.autocarpro.in/' },
  { name: 'Indian Autos Blog',  url: 'https://indianautosblog.com/' },
  { name: 'CarToq',             url: 'https://www.cartoq.com/' },
];

const LocationDetailsModal: React.FC<LocationDetailsModalProps> = ({
  isOpen,
  onClose,
  locationData,
  mode,
}) => {
  const isRiskMode = mode === 'risk';
  
  // Severity filter states
  const [riskSeverities, setRiskSeverities] = useState<RiskSeverity[]>(['critical', 'high', 'medium', 'low']);
  const [opportunitySeverities, setOpportunitySeverities] = useState<OpportunitySeverity[]>(['outstanding', 'excellent', 'good', 'fair']);
  
  // Chat modal state
  const [chatContext, setChatContext] = useState<any>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // ✅ Get real data directly from mockRiskEvents/mockOpportunityEvents
  const locationNews = useMemo(() => {
    if (!locationData) return [];
    const allEvents = isRiskMode ? mockRiskEvents : mockOpportunityEvents;
    return allEvents.filter((event: any) =>
      event.location === locationData.name ||
      event.location === 'Global' ||
      (locationData.type === 'country' && event.location.includes(locationData.name))
    );
  }, [locationData?.name, mode, isRiskMode]);

  // ✅ Memoize severity calculations
  const { riskSeveritiesAvailable, opportunitySeveritiesAvailable } = useMemo(() => {
    const risk = { critical: 0, high: 0, medium: 0, low: 0 };
    const opp = { outstanding: 0, excellent: 0, good: 0, fair: 0 };
    
    locationNews.forEach((n:any) => {
      if (isRiskMode && 'severity' in n) {
        risk[n.severity as RiskSeverity]++;
      } else if (!isRiskMode && 'potential' in n) {
        opp[n.potential as OpportunitySeverity]++;
      }
    });
    
    return { riskSeveritiesAvailable: risk, opportunitySeveritiesAvailable: opp };
  }, [locationNews, isRiskMode]);

  // ✅ Memoize filtered and sorted data
  const sortedData = useMemo(() => {
    const filtered = locationNews.filter((item:any) => {
      if (isRiskMode && 'severity' in item) {
        return riskSeverities.length === 0 || riskSeverities.includes(item.severity);
      } else if (!isRiskMode && 'potential' in item) {
        return opportunitySeverities.length === 0 || opportunitySeverities.includes(item.potential);
      }
      return false;
    });

    const getSeverityOrder = (severity: string): number => {
      if (!isRiskMode) {
        const order = { outstanding: 0, excellent: 1, good: 2, fair: 3 };
        return order[severity as OpportunitySeverity] ?? 4;
      }
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[severity as RiskSeverity] ?? 4;
    };

    return [...filtered].sort((a, b) => {
      const severityA = isRiskMode && 'severity' in a ? a.severity : !isRiskMode && 'potential' in a ? a.potential : '';
      const severityB = isRiskMode && 'severity' in b ? b.severity : !isRiskMode && 'potential' in b ? b.potential : '';
      
      const severityDiff = getSeverityOrder(severityA) - getSeverityOrder(severityB);
      if (severityDiff !== 0) return severityDiff;
      
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [locationNews, isRiskMode, riskSeverities, opportunitySeverities]);

  // ✅ Use useCallback for handlers
  const toggleRiskSeverity = useCallback((sev: RiskSeverity) => {
    setRiskSeverities(prev => 
      prev.includes(sev) ? prev.filter(s => s !== sev) : [...prev, sev]
    );
  }, []);

  const toggleOpportunitySeverity = useCallback((sev: OpportunitySeverity) => {
    setOpportunitySeverities(prev => 
      prev.includes(sev) ? prev.filter(s => s !== sev) : [...prev, sev]
    );
  }, []);

  const handleAskAI = useCallback((item: RiskEvent | OpportunityEvent) => {
    setChatContext({
      type: 'news' as const,
      company: locationData?.name || '',
      category: 'category' in item ? item.category : '',
      newsTitle: item.title,
      newsDescription: item.description,
      newsSource: item.source,
      sentiment: isRiskMode ? 'negative' : 'positive',
      impact: isRiskMode ? 'high' : 'positive',
    });
    setIsChatOpen(true);
  }, [locationData?.name, isRiskMode]);

  // Helper functions
  const getSeverityColor = useCallback((severity: string) => {
    if (!isRiskMode) {
      return severity === 'outstanding' ? 'default' : 'outline';
    }
    return severity === 'critical' || severity === 'high' ? 'destructive' : 'outline';
  }, [isRiskMode]);

  const getBorderColor = useCallback((severity: string): string => {
    if (!isRiskMode) {
      const colors = {
        outstanding: 'border-l-4 border-l-[#005000]',
        excellent: 'border-l-4 border-l-[#007601]',
        good: 'border-l-4 border-l-[#00a000]',
        fair: 'border-l-4 border-l-[#a6f601]'
      };
      return colors[severity as OpportunitySeverity] || '';
    }
    const colors = {
      critical: 'border-l-4 border-l-[#820401]',
      high: 'border-l-4 border-l-[#DE542C]',
      medium: 'border-l-4 border-l-[#EE9A2A]',
      low: 'border-l-4 border-l-[#E7E34E]'
    };
    return colors[severity as RiskSeverity] || '';
  }, [isRiskMode]);

  const getSeverityBadgeColor = useCallback((severity: string): string => {
    if (!isRiskMode) {
      const colors = {
        outstanding: 'bg-[#005000] text-white border-[#005000]',
        excellent: 'bg-[#007601] text-white border-[#007601]',
        good: 'bg-[#00a000] text-white border-[#00a000]',
        fair: 'bg-[#a6f601] text-gray-900 border-[#a6f601]'
      };
      return colors[severity as OpportunitySeverity] || '';
    }
    const colors = {
      critical: 'bg-[#820401] text-white border-[#820401]',
      high: 'bg-[#DE542C] text-white border-[#DE542C]',
      medium: 'bg-[#EE9A2A] text-white border-[#EE9A2A]',
      low: 'bg-[#E7E34E] text-gray-900 border-[#E7E34E]'
    };
    return colors[severity as RiskSeverity] || '';
  }, [isRiskMode]);

  const getTimeAgo = (timestamp: string) => {
    const now = new Date();
    const eventTime = new Date(timestamp);
    const diffInHours = Math.floor((now.getTime() - eventTime.getTime()) / (1000 * 60 * 60));
    if (diffInHours < 1) return "Just now";
    if (diffInHours < 24) return `${diffInHours}h ago`;
    return `${Math.floor(diffInHours / 24)}d ago`;
  };

  if (!locationData) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-5xl w-full h-[85vh] p-0 flex flex-col gap-0 overflow-hidden">
          {/* Header*/}
          <DialogHeader className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-green-50 dark:from-blue-950/20 dark:to-green-950/20 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="h-5 w-5 text-primary" />
                  <DialogTitle className="text-xl font-bold">
                    <span className="bg-gradient-to-r from-blue-600 to-green-600 bg-clip-text text-transparent">
                      {locationData.name}
                    </span>
                  </DialogTitle>
                </div>
              </div>
            </div>
          </DialogHeader>

          {/* Content */}
          <div className="flex-1 overflow-hidden px-6 py-4">
            {/* Severity Filters */}
            <div className="mb-4 pb-4 border-b">
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">
                  {isRiskMode ? 'Severity Filter:' : 'Opportunity Filter:'}
                </span>
                {isRiskMode ? (
                  (['critical', 'high', 'medium', 'low'] as const).map(sev => {
                    const colors = {
                      critical: 'bg-[#820401] text-white border-[#820401]',
                      high: 'bg-[#DE542C] text-white border-[#DE542C]',
                      medium: 'bg-[#EE9A2A] text-white border-[#EE9A2A]',
                      low: 'bg-[#E7E34E] text-gray-900 border-[#E7E34E]'
                    };
                    return riskSeveritiesAvailable[sev] > 0 ? (
                      <button
                        key={sev}
                        onClick={() => toggleRiskSeverity(sev)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                          riskSeverities.includes(sev) ? colors[sev] : 'bg-transparent border-gray-200 text-muted-foreground hover:bg-accent'
                        }`}
                      >
                        {sev.charAt(0).toUpperCase() + sev.slice(1)} ({riskSeveritiesAvailable[sev]})
                      </button>
                    ) : null;
                  })
                ) : (
                  (['outstanding', 'excellent', 'good', 'fair'] as const).map(sev => {
                    const colors = {
                      outstanding: 'bg-[#005000] text-white border-[#005000]',
                      excellent: 'bg-[#007601] text-white border-[#007601]',
                      good: 'bg-[#00a000] text-white border-[#00a000]',
                      fair: 'bg-[#a6f601] text-gray-900 border-[#a6f601]'
                    };
                    return opportunitySeveritiesAvailable[sev] > 0 ? (
                      <button
                        key={sev}
                        onClick={() => toggleOpportunitySeverity(sev)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                          opportunitySeverities.includes(sev) ? colors[sev] : 'bg-transparent border-gray-200 text-muted-foreground hover:bg-accent'
                        }`}
                      >
                        {sev.charAt(0).toUpperCase() + sev.slice(1)} ({opportunitySeveritiesAvailable[sev]})
                      </button>
                    ) : null;
                  })
                )}
              </div>
            </div>

            {/* News List */}
            <ScrollArea className="h-[calc(98vh-240px)]">
              <div className="space-y-4 pr-4">
                {sortedData.length === 0 ? (
                  <div className="text-center text-muted-foreground py-12">
                    <MapPin className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p className="text-sm font-medium">No {isRiskMode ? 'risks' : 'opportunities'} found for {locationData.name}</p>
                    <p className="text-xs mt-2">Try adjusting your severity filters or check other sources</p>
                  </div>
                ) : (
                  sortedData.map(item => {
                    const severity = isRiskMode && 'severity' in item ? item.severity : !isRiskMode && 'potential' in item ? item.potential : '';
                    const suggestions = 'suggestions' in item ? item.suggestions : [];
                    const kpisImpacted = 'kpisImpacted' in item ? item.kpisImpacted : [];

                    return (
                      <div key={item.id} className={`border rounded-lg p-4 hover:bg-accent/50 transition-colors ${getBorderColor(severity)}`}>
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-semibold text-sm line-clamp-2 flex-1">{item.title}</h4>
                          <Badge variant={getSeverityColor(severity)} className={`ml-2 shrink-0 ${getSeverityBadgeColor(severity)}`}>
                            {severity.charAt(0).toUpperCase() + severity.slice(1)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{item.description}</p>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex gap-2">
                            <Badge variant="outline" className="text-xs">{item.category}</Badge>
                            <Badge variant="outline" className="text-xs">{item.subcategory}</Badge>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            <span>{getTimeAgo(item.timestamp)}</span>
                          </div>
                        </div>
                        
                        {/* News Source & Actions */}
                        <TooltipProvider delayDuration={300}>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">

                              {/* Primary source — larger, standalone */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span>
                                    <SourceAvatar name={newsChannels[0].name} url={newsChannels[0].url} size="md" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top"><p className="text-xs">{newsChannels[0].name}</p></TooltipContent>
                              </Tooltip>

                              {/* Other sources — smaller, overlapping */}
                              <div className="flex items-center -space-x-1.5">
                                {newsChannels.slice(1, 4).map((channel, idx) => (
                                  <Tooltip key={idx}>
                                    <TooltipTrigger asChild>
                                      <span>
                                        <SourceAvatar name={channel.name} url={channel.url} size="sm" />
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top"><p className="text-xs">{channel.name}</p></TooltipContent>
                                  </Tooltip>
                                ))}
                              </div>

                            </div>

                            <div className="flex items-center gap-2">
                              {suggestions.length > 0 && (
                                <TooltipProvider delayDuration={200}>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <button className="inline-flex items-center justify-center h-7 w-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                        <Info className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs">
                                      <div className="space-y-2">
                                        <p className="font-semibold text-xs">Suggested Actions:</p>
                                        <ul className="text-xs space-y-1">
                                          {suggestions.slice(0, 3).map((suggestion: string, idx: number) => (
                                            <li key={idx} className="flex items-start gap-1">
                                              <span className="text-blue-500 mt-0.5">•</span>
                                              <span>{suggestion}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}

                              {kpisImpacted.length > 0 && (
                                <TooltipProvider delayDuration={200}>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <button className="inline-flex items-center justify-center h-7 w-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                        <Zap className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs">
                                      <div className="space-y-2">
                                        <p className="font-semibold text-xs">KPIs Impacted:</p>
                                        <ul className="text-xs space-y-1">
                                          {kpisImpacted.map((kpi: string, idx: number) => (
                                            <li key={idx} className="flex items-start gap-1">
                                              <span className={isRiskMode ? "text-red-500 mt-0.5" : "text-green-500 mt-0.5"}>
                                                {isRiskMode ? "▼" : "▲"}
                                              </span>
                                              <span>{kpi}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}

                              <Button
                                onClick={() => handleAskAI(item)}
                                className="h-7 px-3 text-xs gap-1.5 bg-gradient-to-br from-blue-600 to-green-500 hover:from-blue-700 hover:to-green-600 text-white rounded-full font-medium shadow-sm"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>Ask AI</span>
                              </Button>
                            </div>
                          </div>
                        </TooltipProvider>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      <ChatbotModal isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} context={chatContext} />
    </>
  );
};

export default LocationDetailsModal;