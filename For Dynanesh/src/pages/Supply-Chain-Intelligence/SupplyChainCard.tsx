import React, { useMemo } from "react";
import {
  Clock,
  MessageCircle,
  Zap,
  Layers,
  Users,
  Settings,
  MapPin,
  Package,
  Factory,
} from "lucide-react";
import { Button } from "../../components/button";
import { Badge } from "../../components/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../components/tooltip";
import type { SupplyChainNewsItem } from "../../types/supplychainintelligence";

interface SupplyChainCardProps {
  item: SupplyChainNewsItem;
  onAskAI: (item: SupplyChainNewsItem) => void;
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

// ── Build sources from item ───────────────────────────────────────────────────
const buildSources = (item: SupplyChainNewsItem) => {
  const primary = item.primary_source?.source_name
    ? { name: item.primary_source.source_name, url: item.primary_source.news_primary_url }
    : null;

  const others = (item.other_sources ?? [])
    .filter((s) => s?.source_name)
    .slice(0, 4)
    .map((s) => ({ name: s.source_name, url: s.news_primary_url }));

  return { primary, others };
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function getTimeAgo(published_date: string): string {
  const diffDays = Math.floor((Date.now() - new Date(published_date).getTime()) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1 day ago";
  return `${diffDays} days ago`;
}

function getScoreColor(importance_score: number): string {
  if (importance_score >= 85) return "bg-red-500";
  if (importance_score >= 70) return "bg-orange-400";
  if (importance_score >= 50) return "bg-yellow-400";
  return "bg-green-400";
}

function getScoreLabel(importance_score: number): string {
  if (importance_score >= 85) return "Critical";
  if (importance_score >= 70) return "High";
  if (importance_score >= 50) return "Medium";
  return "Low";
}

function getBorderColor(importance_score: number): string {
  if (importance_score >= 85) return "border-l-4 border-l-red-500";
  if (importance_score >= 70) return "border-l-4 border-l-orange-400";
  if (importance_score >= 50) return "border-l-4 border-l-yellow-400";
  return "border-l-4 border-l-green-400";
}

const SupplyChainCard: React.FC<SupplyChainCardProps> = React.memo(
  ({ item, onAskAI, style }) => {
    const timeAgo    = useMemo(() => getTimeAgo(item.published_date), [item.published_date]);
    const scoreColor = useMemo(() => getScoreColor(item.importance_score), [item.importance_score]);
    const scoreLabel = useMemo(() => getScoreLabel(item.importance_score), [item.importance_score]);
    const borderColor = useMemo(() => getBorderColor(item.importance_score), [item.importance_score]);

    const { brief, impact, hasBriefLabel, hasImpactLabel } = useMemo(() => {
      const desc = item.news_summary;
      const briefMatch = desc.match(
        /(?:\*\*Brief\*\*\s*:|Brief\s*:|\*\*Brief:\*\*|Brief:)\s*(.+?)(?=(?:\*\*Impact\*\*\s*:|Impact\s*:|\*\*Impact:\*\*|Impact:|$))/is
      );
      const impactMatch = desc.match(
        /(?:\*\*Impact\*\*\s*:|Impact\s*:|\*\*Impact:\*\*|Impact:)\s*(.+?)$/is
      );
      return {
        brief: briefMatch?.[1]?.trim() || desc,
        impact: impactMatch?.[1]?.trim() || "",
        hasBriefLabel: !!briefMatch,
        hasImpactLabel: !!impactMatch,
      };
    }, [item.news_summary]);

    const { primary, others } = useMemo(() => buildSources(item), [item]);

    return (
      <div style={style} className="px-1 pb-3">
        <TooltipProvider delayDuration={300}>
          <div
            className={`border rounded-lg p-4 hover:bg-accent/50 transition-colors bg-white shadow-sm ${borderColor}`}
          >
            {/* ── Row 1: Title + Score ───────────────────────────────────── */}
            <div className="flex items-start justify-between mb-2 gap-3">
              <h4 className="font-semibold text-sm line-clamp-2 flex-1 leading-snug">
                {item.news_title}
              </h4>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    className={`shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full text-white text-xs font-bold ${scoreColor}`}
                  >
                    {item.importance_score}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" className="text-xs">
                  Impact Score: {scoreLabel} ({item.importance_score}/100)
                </TooltipContent>
              </Tooltip>
            </div>

            {/* ── Row 2: Description ────────────────────────────────────── */}
            <div className="mb-3">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="space-y-0.5 cursor-pointer">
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

            {/* ── Row 3: Categories + Time ──────────────────────────────── */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                {item.risk_category.map((cat, catIdx) => (
                  <Badge key={catIdx} variant="outline" className="text-xs font-medium">
                    {cat}
                  </Badge>
                ))}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                <Clock className="h-3 w-3" />
                <span>{timeAgo}</span>
              </div>
            </div>

            {/* ── Row 4: Sources + Meta icons + Ask AI ─────────────────── */}
            <div className="flex items-center justify-between gap-2">

              {/* ── Sources ──────────────────────────────────────────────── */}
              <div className="flex items-center gap-2">
                {/* Primary source — larger, standalone */}
                {primary && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span><SourceAvatar name={primary.name} url={primary.url} size="md" /></span>
                    </TooltipTrigger>
                    <TooltipContent side="right"><p className="text-xs">{primary.name}</p></TooltipContent>
                  </Tooltip>
                )}

                {/* Other sources — smaller, overlapping */}
                {others.length > 0 && (
                  <div className="flex items-center -space-x-1.5">
                    {others.map((src, idx) => (
                      <Tooltip key={idx}>
                        <TooltipTrigger asChild>
                          <span><SourceAvatar name={src.name} url={src.url} size="sm" /></span>
                        </TooltipTrigger>
                        <TooltipContent side="top"><p className="text-xs">{src.name}</p></TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Meta icons + Ask AI ───────────────────────────────────── */}
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                {/* Matched Vendor Descriptions */}
                {item.matched_vendor_descs.length > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 cursor-default">
                        <Factory className="h-3 w-3 text-indigo-500" />
                        <span className="text-xs text-indigo-600 font-medium">
                          {item.matched_vendor_descs.length}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="font-semibold text-xs mb-1">Vendor Descriptions:</p>
                      <ul className="text-xs space-y-0.5">
                        {item.matched_vendor_descs.map((vd, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-indigo-500">•</span>{vd}
                          </li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Matched Locations */}
                {item.matched_locations.length > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 cursor-default">
                        <MapPin className="h-3 w-3 text-cyan-500" />
                        <span className="text-xs text-cyan-600 font-medium">
                          {item.matched_locations.length}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="font-semibold text-xs mb-1">Locations:</p>
                      <ul className="text-xs space-y-0.5">
                        {item.matched_locations.map((loc, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-cyan-500">•</span>{loc}
                          </li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Matched Norm Materials */}
                {item.matched_norm_materials.length > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-teal-50 border border-teal-200 cursor-default">
                        <Package className="h-3 w-3 text-teal-500" />
                        <span className="text-xs text-teal-600 font-medium">
                          {item.matched_norm_materials.length}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="font-semibold text-xs mb-1">Matched Materials:</p>
                      <ul className="text-xs space-y-0.5 max-h-40 overflow-y-auto">
                        {item.matched_norm_materials.map((nm, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-teal-500">•</span>{nm}
                          </li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Raw Materials */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-50 border border-orange-200 cursor-default">
                      <Layers className="h-3 w-3 text-orange-500" />
                      <span className="text-xs text-orange-600 font-medium">
                        {item.matched_raw_materials.length > 0
                          ? item.matched_raw_materials.length
                          : "0"}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p className="font-semibold text-xs mb-1">Raw Materials:</p>
                    {item.matched_raw_materials.length > 0 ? (
                      <ul className="text-xs space-y-0.5">
                        {item.matched_raw_materials.map((rm, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-orange-500">•</span>{rm}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">0 raw materials</p>
                    )}
                  </TooltipContent>
                </Tooltip>

                {/* Energy Sources */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-yellow-50 border border-yellow-200 cursor-default">
                      <Zap className="h-3 w-3 text-yellow-500" />
                      <span className="text-xs text-yellow-600 font-medium">
                        {item.matched_energy_sources.length > 0
                          ? item.matched_energy_sources.length
                          : "0"}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p className="font-semibold text-xs mb-1">Energy Sources:</p>
                    {item.matched_energy_sources.length > 0 ? (
                      <ul className="text-xs space-y-0.5">
                        {item.matched_energy_sources.map((es, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-yellow-500">•</span>{es}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">0 energy sources</p>
                    )}
                  </TooltipContent>
                </Tooltip>

                {/* Affected Materials */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 cursor-default">
                      <Settings className="h-3 w-3 text-blue-500" />
                      <span className="text-xs text-blue-600 font-medium">
                        {item.affected_norm_materials.length > 0 ? item.affected_norm_materials.length : "0"}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p className="font-semibold text-xs mb-1">Affected Materials:</p>
                    {item.affected_norm_materials.length > 0 ? (
                      <ul className="text-xs space-y-0.5 max-h-40 overflow-y-auto">
                        {item.affected_norm_materials.map((m, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-blue-500">•</span>{m}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">0 materials</p>
                    )}
                  </TooltipContent>
                </Tooltip>

                {/* Affected Material IDs */}
                {item.affected_material_ids.length > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 cursor-default">
                        <Package className="h-3 w-3 text-rose-500" />
                        <span className="text-xs text-rose-600 font-medium">
                          {item.affected_material_ids.length}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="font-semibold text-xs mb-1">Affected Material IDs:</p>
                      <ul className="text-xs space-y-0.5 max-h-40 overflow-y-auto">
                        {item.affected_material_ids.map((mid, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-rose-500">•</span>{mid}
                          </li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Affected Vendors */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-purple-50 border border-purple-200 cursor-default">
                      <Users className="h-3 w-3 text-purple-500" />
                      <span className="text-xs text-purple-600 font-medium">
                        {item.affected_vendor_ids.length > 0 ? item.affected_vendor_ids.length : "0"}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p className="font-semibold text-xs mb-1">Affected Vendors:</p>
                    {item.affected_vendor_ids.length > 0 ? (
                      <ul className="text-xs space-y-0.5 max-h-40 overflow-y-auto">
                        {item.affected_vendor_ids.map((v, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <span className="text-purple-500">•</span>{v}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">0 vendors</p>
                    )}
                  </TooltipContent>
                </Tooltip>

                {/* Ask AI */}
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
  },
  (prev, next) =>
    prev.item.news_id === next.item.news_id && prev.style === next.style
);

SupplyChainCard.displayName = "SupplyChainCard";
export default SupplyChainCard;