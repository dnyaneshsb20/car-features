import React, { useMemo } from "react";
import {
  Clock,
  MessageCircle,
  Info,
  Zap,
  Building2,
  ThumbsUp,
  ThumbsDown,
  Truck, // Added for suppliers
} from "lucide-react";
import { Button } from "../../../components/button";
import { Badge } from "../../../components/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../../components/tooltip";
import type { RiskEvent, OpportunityEvent } from "../../../types/types";
import {
  getBorderColor,
  getSeverityColor,
  getSeverityRangeLabel,
  getTimeAgo,
  getUniqueCompetitors,
  getUniqueSuppliers, // Added
  getUniqueStrings,
} from "../../../utils/eventHelpers";

interface EventCardProps {
  item: RiskEvent | OpportunityEvent;
  isRisk: boolean;
  onAskAI: (item: RiskEvent | OpportunityEvent) => void;
  onLike: (item: RiskEvent | OpportunityEvent) => void;
  onDislike: (item: RiskEvent | OpportunityEvent) => void;
  style?: React.CSSProperties;
}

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

// ── Generic Source Avatar ─────────────────────────────────────────────────────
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
      <div
        className={`${dim} ${color} rounded-full flex items-center justify-center font-bold text-white shadow-md hover:shadow-lg hover:scale-110 transition-all select-none`}
      >
        {letter}
      </div>
    </a>
  );
};

// ── Build flat sources list from item ─────────────────────────────────────────
const buildSources = (item: RiskEvent | OpportunityEvent) => {
  const primary = item.primarySource?.source_name
    ? { name: item.primarySource.source_name, url: item.newsUrl || "#" }
    : null;

  const others = (item.otherSources ?? [])
    .filter((s) => s?.source_name && s?.source_url)
    .slice(0, 4)
    .map((s) => ({ name: s.source_name, url: s.source_url }));

  return { primary, others };
};

const EventCard: React.FC<EventCardProps> = React.memo(({
  item, isRisk, onAskAI, onLike, onDislike, style,
}) => {
  const severity = isRisk ? (item as RiskEvent).severity : (item as OpportunityEvent).potential;

  const { primary, others }    = useMemo(() => buildSources(item), [item]);
  const categories: string[]   = useMemo(() => (item as any).categories || ["Uncategorized"], [item]);
  const uniqueSuggestions      = useMemo(() => getUniqueStrings(item.suggestions), [item.suggestions]);
  const uniqueKPIs             = useMemo(() => getUniqueStrings(item.kpisImpacted), [item.kpisImpacted]);
  const uniqueCompetitors      = useMemo(() => getUniqueCompetitors((item as any).competitors), [(item as any).competitors]);
  const uniqueSuppliers        = useMemo(() => getUniqueSuppliers((item as any).suppliers), [(item as any).suppliers]);

  const { brief, impact, hasBriefLabel, hasImpactLabel } = useMemo(() => {
    const desc = item.description;
    const briefMatch  = desc.match(/(?:\*\*Brief\*\*\s*:|Brief\s*:|\*\*Brief:\*\*|Brief:)\s*(.+?)(?=(?:\*\*Impact\*\*\s*:|Impact\s*:|\*\*Impact:\*\*|Impact:|$))/is);
    const impactMatch = desc.match(/(?:\*\*Impact\*\*\s*:|Impact\s*:|\*\*Impact:\*\*|Impact:)\s*(.+?)$/is);
    return {
      brief: briefMatch?.[1]?.trim() || desc,
      impact: impactMatch?.[1]?.trim() || "",
      hasBriefLabel: !!briefMatch,
      hasImpactLabel: !!impactMatch,
    };
  }, [item.description]);
  
  const timeAgo = useMemo(() => getTimeAgo(item.timestamp), [item.timestamp]);
  const borderColor = useMemo(() => getBorderColor(severity, isRisk), [severity, isRisk]);
  const severityColor = useMemo(() => getSeverityColor(severity, isRisk), [severity, isRisk]);
  const severityLabel = useMemo(() => getSeverityRangeLabel(severity, isRisk), [severity, isRisk]);
  
  return (
    <div style={style} className="mb-4">
      <TooltipProvider delayDuration={300}>
        <div
          className={`border rounded-lg p-4 hover:bg-accent/50 transition-colors ${borderColor} h-full flex flex-col`}
        >
          <div className="flex items-start justify-between mb-2 gap-2">
            <h4 className="font-semibold text-sm line-clamp-2 flex-1">
              {item.title}
            </h4>
            <div 
              className={`shrink-0 h-5 w-12 rounded-full ${severityColor}`}
              title={severityLabel}
            />
          </div>
          
          <div className="mb-3 space-y-1 flex-shrink-0">
            {/* ✅ Single tooltip wrapping both brief and impact */}
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="space-y-1 cursor-pointer">
                  <p className="text-sm text-muted-foreground line-clamp-1">
                    {hasBriefLabel && <span className="font-semibold">Brief: </span>}
                    {brief}
                  </p>
                  {impact && (
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {hasImpactLabel && <span className="font-semibold">Impact: </span>}
                      {impact}
                    </p>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                align="start"
                className="max-w-lg max-h-80 overflow-y-auto bg-white shadow-lg border border-gray-200 p-3"
                sideOffset={8}
              >
                <div className="space-y-2">
                  <p className="text-xs whitespace-normal leading-relaxed text-gray-700">
                    {hasBriefLabel && <span className="font-semibold">Brief: </span>}
                    {brief}
                  </p>
                  {impact && (
                    <p className="text-xs whitespace-normal leading-relaxed text-gray-700">
                      {hasImpactLabel && <span className="font-semibold">Impact: </span>}
                      {impact}
                    </p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
          
          <div className="flex items-center justify-between flex-shrink-0">
            <div className="flex gap-2 flex-wrap">
              {categories.map((cat, idx) => (
                <Badge key={idx} variant="outline" className="text-xs">{cat}</Badge>
              ))}
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>{timeAgo}</span>
            </div>
          </div>
          
          <div className="mt-3 flex items-center justify-between gap-3 flex-shrink-0">
            <div className="flex items-center gap-2">
              {/* Primary source — shown alone, slightly larger */}
              {primary && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span><SourceAvatar name={primary.name} url={primary.url} size="md" /></span>
                  </TooltipTrigger>
                  <TooltipContent side="right"><p className="text-xs">{primary.name}</p></TooltipContent>
                </Tooltip>
              )}

              {/* Other sources — overlapping */}
              {others.length > 0 && (
                <div className="flex items-center -space-x-1.5">
                  {others.map((src, idx) => (
                    <Tooltip key={idx}>
                      <TooltipTrigger asChild>
                        <span><SourceAvatar name={src.name} url={src.url ?? ""} size="sm" /></span>
                      </TooltipTrigger>
                      <TooltipContent side="top"><p className="text-xs">{src.name}</p></TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button 
                    onClick={() => onLike(item)}
                    className="h-7 w-7 rounded-full hover:bg-green-50 transition-colors flex items-center justify-center group"
                  >
                    <ThumbsUp className="h-3.5 w-3.5 text-slate-500 group-hover:text-green-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="text-xs">Like this event</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button 
                    onClick={() => onDislike(item)}
                    className="h-7 w-7 rounded-full hover:bg-red-50 transition-colors flex items-center justify-center group"
                  >
                    <ThumbsDown className="h-3.5 w-3.5 text-slate-500 group-hover:text-red-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="text-xs">Dislike this event</p>
                </TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="h-7 w-7 rounded-full hover:bg-slate-100 transition-colors flex items-center justify-center">
                    <Info className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                </TooltipTrigger>
                <TooltipContent 
                  side="left" 
                  align="start"
                  className="max-w-md w-80 bg-white shadow-lg border border-gray-200 p-2 z-50"
                  sideOffset={12}
                >
                  {uniqueSuggestions.length > 0 ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-xs text-gray-700">Suggested Actions:</p>
                      <ul className="text-xs space-y-1">
                        {uniqueSuggestions.slice(0, 3).map((suggestion, idx) => (
                          <li key={idx} className="flex gap-2 items-start">
                            <span className="text-blue-500 flex-shrink-0 mt-0.5">•</span>
                            <span className="text-gray-700 break-words leading-relaxed">{suggestion}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No suggested actions</p>
                  )}
                </TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="h-7 w-7 rounded-full hover:bg-slate-100 transition-colors flex items-center justify-center">
                    <Zap className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  {uniqueKPIs.length > 0 ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-xs">KPIs Impacted:</p>
                      <ul className="text-xs space-y-1">
                        {uniqueKPIs.map((kpi, idx) => (
                          <li key={idx} className="flex items-start gap-1">
                            <span className={isRisk ? "text-red-500" : "text-green-500"}>{isRisk ? "▼" : "▲"}</span>
                            <span>{kpi}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No KPIs impacted</p>
                  )}
                </TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="h-7 w-7 rounded-full hover:bg-slate-100 transition-colors flex items-center justify-center">
                    <Building2 className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  {uniqueCompetitors.length > 0 ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-xs">Competitors:</p>
                      <ul className="text-xs space-y-1">
                        {uniqueCompetitors.map((competitor, idx) => (
                          <li key={idx} className="flex items-start gap-1">
                            <span className="text-orange-500">•</span>
                            <span>{competitor}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No competitors</p>
                  )}
                </TooltipContent>
              </Tooltip>
              
              {/* NEW: Supplier Icon */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="h-7 w-7 rounded-full hover:bg-slate-100 transition-colors flex items-center justify-center">
                    <Truck className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  {uniqueSuppliers.length > 0 ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-xs">Suppliers:</p>
                      <ul className="text-xs space-y-1">
                        {uniqueSuppliers.map((supplier, idx) => (
                          <li key={idx} className="flex items-start gap-1">
                            <span className="text-blue-500">•</span>
                            <span>{supplier}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No suppliers</p>
                  )}
                </TooltipContent>
              </Tooltip>
              
              <Button
                onClick={() => onAskAI(item)}
                className="h-7 px-3 text-xs gap-1.5 bg-gradient-to-br from-blue-600 to-green-500 hover:from-blue-700 hover:to-green-600 text-white rounded-full font-medium"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Ask AI</span>
              </Button>
            </div>
          </div>
        </div>
      </TooltipProvider>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for memo - only re-render if these change
  return (
    prevProps.item.id === nextProps.item.id &&
    prevProps.isRisk === nextProps.isRisk &&
    prevProps.style === nextProps.style
  );
});

EventCard.displayName = 'EventCard';

export default EventCard;