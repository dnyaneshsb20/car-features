import React, { useMemo } from "react";
import { View, Text, TouchableOpacity, Linking } from "react-native";
import {
  Clock,
  MessageCircle,
  Info,
  Zap,
  Building2,
  ThumbsUp,
  ThumbsDown,
  Truck,
} from "lucide-react-native";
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
  getUniqueSuppliers,
  getUniqueStrings,
} from "../../../utils/eventHelpers";

interface EventCardProps {
  item: RiskEvent | OpportunityEvent;
  isRisk: boolean;
  onAskAI: (item: RiskEvent | OpportunityEvent) => void;
  onLike: (item: RiskEvent | OpportunityEvent) => void;
  onDislike: (item: RiskEvent | OpportunityEvent) => void;
}

const SOURCE_COLORS = [
  "bg-blue-600", "bg-emerald-600", "bg-violet-600", "bg-orange-500",
  "bg-rose-600",  "bg-teal-600",   "bg-indigo-600", "bg-amber-600",
];

const getSourceColor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return SOURCE_COLORS[Math.abs(hash) % SOURCE_COLORS.length];
};

const SourceAvatar: React.FC<{
  name: string; url: string; size?: "md" | "sm";
}> = ({ name, url, size = "md" }) => {
  const color = getSourceColor(name);
  const letter = name.trim()[0]?.toUpperCase() ?? "?";
  const dim = size === "md" ? "w-7 h-7" : "w-6 h-6";

  return (
    <TouchableOpacity onPress={() => url && Linking.openURL(url)}>
      <View className={`${dim} ${color} rounded-full flex items-center justify-center border-2 border-white shadow-sm`}>
        <Text className="font-bold text-white text-xs">{letter}</Text>
      </View>
    </TouchableOpacity>
  );
};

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
  item, isRisk, onAskAI, onLike, onDislike,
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
  
  return (
    <View className="mb-4 px-1 pb-3">
      <TooltipProvider delayDuration={300}>
        <View className={`border rounded-lg p-4 bg-white shadow-sm h-full flex-col ${borderColor}`}>
          <View className="flex-row items-start justify-between mb-2">
            <Text className="font-semibold text-sm flex-1 mr-2 text-gray-900" numberOfLines={2}>
              {item.title}
            </Text>
            <View className={`h-4 w-10 rounded-full ${severityColor}`} />
          </View>
          
          <View className="mb-3 flex-shrink-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <View>
                  <Text className="text-sm text-gray-500" numberOfLines={1}>
                    {hasBriefLabel && <Text className="font-semibold">Brief: </Text>}
                    {brief}
                  </Text>
                  {impact ? (
                    <Text className="text-sm text-gray-500 mt-1" numberOfLines={1}>
                      {hasImpactLabel && <Text className="font-semibold">Impact: </Text>}
                      {impact}
                    </Text>
                  ) : null}
                </View>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="start">
                <View>
                  <Text className="text-xs text-gray-700">
                    {hasBriefLabel && <Text className="font-semibold">Brief: </Text>}
                    {brief}
                  </Text>
                  {impact ? (
                    <Text className="text-xs text-gray-700 mt-1">
                      {hasImpactLabel && <Text className="font-semibold">Impact: </Text>}
                      {impact}
                    </Text>
                  ) : null}
                </View>
              </TooltipContent>
            </Tooltip>
          </View>
          
          <View className="flex-row items-center justify-between flex-shrink-0 mb-3">
            <View className="flex-row gap-1 flex-wrap">
              {categories.map((cat, idx) => (
                <Badge key={idx} variant="outline" className="mb-1">{cat}</Badge>
              ))}
            </View>
            <View className="flex-row items-center gap-1">
              <Clock color="#6b7280" size={12} />
              <Text className="text-xs text-gray-500">{timeAgo}</Text>
            </View>
          </View>
          
          <View className="mt-3 flex-row items-center justify-between flex-shrink-0 flex-wrap">
            <View className="flex-row items-center gap-1">
              {primary && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <View><SourceAvatar name={primary.name} url={primary.url} size="md" /></View>
                  </TooltipTrigger>
                  <TooltipContent side="right"><Text>{primary.name}</Text></TooltipContent>
                </Tooltip>
              )}

              {others.length > 0 && (
                <View className="flex-row items-center -ml-1">
                  {others.map((src, idx) => (
                    <Tooltip key={idx}>
                      <TooltipTrigger asChild>
                        <View><SourceAvatar name={src.name} url={src.url ?? ""} size="sm" /></View>
                      </TooltipTrigger>
                      <TooltipContent side="top"><Text>{src.name}</Text></TooltipContent>
                    </Tooltip>
                  ))}
                </View>
              )}
            </View>
            
            <View className="flex-row items-center gap-1.5 flex-wrap justify-end">
              <TouchableOpacity onPress={() => onLike(item)} className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                <ThumbsUp color="#64748b" size={14} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onDislike(item)} className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                <ThumbsDown color="#64748b" size={14} />
              </TouchableOpacity>
              
              {uniqueSuggestions.length > 0 && (
                <View className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                  <Info color="#3b82f6" size={14} />
                </View>
              )}
              
              {uniqueKPIs.length > 0 && (
                <View className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                  <Zap color="#eab308" size={14} />
                </View>
              )}
              
              {uniqueCompetitors.length > 0 && (
                <View className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                  <Building2 color="#f97316" size={14} />
                </View>
              )}
              
              {uniqueSuppliers.length > 0 && (
                <View className="h-7 w-7 rounded-full flex items-center justify-center bg-gray-50">
                  <Truck color="#8b5cf6" size={14} />
                </View>
              )}
              
              <Button
                onPress={() => onAskAI(item)}
                className="bg-blue-600 h-8 px-3 ml-2 rounded-full flex-row"
              >
                <MessageCircle color="#fff" size={14} />
                <Text className="text-white text-xs font-semibold ml-1">Ask AI</Text>
              </Button>
            </View>
          </View>
        </View>
      </TooltipProvider>
    </View>
  );
}, (prevProps, nextProps) => prevProps.item.id === nextProps.item.id);

EventCard.displayName = 'EventCard';
export default EventCard;
