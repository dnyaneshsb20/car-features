import { useState } from 'react';
import {
  AlertOctagon, AlertTriangle, CheckCircle, Target,
  Compass, BookOpen, ArrowRight, User, Info
} from 'lucide-react';

interface MissingCheck {
  area: string;
  detail: string;
  severity: string;
  reference?: string | null;
}

interface PartialCoverage {
  area: string;
  what_is_covered: string;
  what_is_missing: string;
  severity: string;
  reference?: string | null;
}

interface DoneRight {
  area: string;
  detail: string;
  severity: string;
  reference?: string | null;
}

interface Recommendation {
  recommendation: string;
  rationale: string;
  priority: string;
}

interface ImplementationStrategy {
  phase: string;
  action: string;
  expected_outcome: string;
  owner?: string;
}

interface AnalysisData {
  theme_name: string;
  summary: string;
  overall_coverage_score: number;
  missing_checks: MissingCheck[];
  partial_coverage: PartialCoverage[];
  done_right: DoneRight[];
  recommendations: Recommendation[];
  implementation_strategy: ImplementationStrategy[];
  _meta?: {
    generated_at?: string;
    model_used?: string;
  };
}

interface AuditPlanContentProps {
  analysis: AnalysisData;
}

export default function AuditIntelligenceContent({ analysis }: AuditPlanContentProps) {
  const [activeTab, setActiveTab] = useState<'gaps' | 'partial' | 'strengths' | 'recommendations' | 'strategy'>('gaps');

  const {
    theme_name,
    summary,
    overall_coverage_score = 0,
    missing_checks = [],
    partial_coverage = [],
    done_right = [],
    recommendations = [],
    implementation_strategy = []
  } = analysis;

  // Helper for Severity Badge styling in Light Mode
  const getSeverityBadge = (severity: string) => {
    const s = severity?.toLowerCase();
    if (s === 'high' || s === 'critical') {
      return 'bg-rose-50 border-rose-200 text-rose-700';
    } else if (s === 'medium') {
      return 'bg-amber-50 border-amber-200 text-amber-700';
    } else {
      return 'bg-emerald-50 border-emerald-200 text-emerald-700';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-4 animate-fade">
      {/* Overview Block */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 flex flex-col md:flex-row gap-4 items-center md:items-start justify-between shadow-sm shadow-slate-100/50 shrink-0">
        <div className="flex flex-col md:flex-row gap-4 items-center md:items-start flex-1 min-w-0">
          {/* Gauge score container - smaller */}
          <div className="relative select-none flex-shrink-0 animate-pulse-slow">
            <svg width={80} height={80} className="transform -rotate-90">
              <circle cx={40} cy={40} r={32} fill="none" stroke="#F1F5F9" strokeWidth={7} />
              <circle
                cx={40} cy={40} r={32} fill="none"
                stroke="url(#scoreGradient)"
                strokeWidth={7}
                strokeDasharray={`${(overall_coverage_score / 100) * (2 * Math.PI * 32)} ${2 * Math.PI * 32}`}

                strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 1.2s cubic-bezier(0.4, 0, 0.2, 1)' }}
              />
              <defs>
                <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#4F46E5" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold font-mono tracking-tighter text-slate-800">{overall_coverage_score}</span>
              <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider -mt-0.5">Score</span>
            </div>
          </div>

          {/* Title and summary info */}
          <div className="flex flex-col text-center md:text-left gap-1 min-w-0">
            <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest">Audit Plan Compliance Assessment</span>
            <h2 className="font-sans font-bold text-base text-slate-800 tracking-tight leading-snug">{theme_name}</h2>
            {/* Remove line-clamp — summary is in a scrollable area, let it wrap fully */}
            <p className="text-[11px] text-slate-500 leading-relaxed">{summary}</p>
            {analysis._meta?.generated_at && (
              <span className="text-[9px] text-slate-400 font-mono mt-0.5">
                Generated: {new Date(analysis._meta.generated_at).toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs navigation panel - single line, compact */}
      <div className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md p-1 rounded-xl flex gap-1 shadow-inner border border-slate-200/40 select-none shrink-0 overflow-x-auto">
       {[
          { key: 'gaps', icon: <AlertOctagon className={`text-xs shrink-0 ${activeTab === 'gaps' ? 'text-rose-600' : ''}`} />, label: `Gaps (${missing_checks.length})` },
          { key: 'partial', icon: <AlertTriangle className={`text-xs shrink-0 ${activeTab === 'partial' ? 'text-amber-600' : ''}`} />, label: `Partial (${partial_coverage.length})` },
          { key: 'strengths', icon: <CheckCircle className={`text-xs shrink-0 ${activeTab === 'strengths' ? 'text-emerald-600' : ''}`} />, label: `Compliant (${done_right.length})` },
          { key: 'recommendations', icon: <Target className={`text-xs shrink-0 ${activeTab === 'recommendations' ? 'text-blue-600' : ''}`} />, label: `Actions (${recommendations.length})` },
          { key: 'strategy', icon: <Compass className={`text-xs shrink-0 ${activeTab === 'strategy' ? 'text-indigo-600' : ''}`} />, label: `Roadmap (${implementation_strategy.length})` },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`flex-1 py-2 px-2 rounded-lg text-[11px] font-semibold tracking-tight transition-all duration-200 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-blue-100 text-blue-800 shadow-sm border border-blue-500'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels Contents */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm shadow-slate-100/50 transition-all duration-300">

        {/* Critical Gaps Tab */}
        {activeTab === 'gaps' && (
          <div className="space-y-4 animate-fade">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <h3 className="font-sans font-bold text-sm text-slate-800">Critical Check Gaps</h3>
              <span className="text-[10px] text-slate-400 font-mono">(Action Required)</span>
            </div>

            {missing_checks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <CheckCircle className="text-3xl text-emerald-500 mb-2 animate-bounce-slow" />
                <p className="text-xs font-semibold text-slate-600">Zero Critical Gaps Found</p>
                <p className="text-[10px] text-slate-400 mt-0.5">The current audit plan maps correctly to critical baseline regulations.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {missing_checks.map((item, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 hover:bg-slate-100/50 border border-slate-200/60 hover:border-slate-300 rounded-2xl transition-all duration-300 flex flex-col gap-3 group relative overflow-hidden">
                    <div className="absolute top-0 left-0 bottom-0 w-1 bg-rose-500"></div>
                    <div className="flex items-start justify-between gap-4">
                      {/* No truncation — wrap naturally */}
                      <h4 className="text-xs font-bold text-slate-800 leading-snug tracking-tight">
                        {item.area}
                      </h4>
                      <span className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 ${getSeverityBadge(item.severity)}`}>
                        {item.severity}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      {item.detail}
                    </p>
                    {item.reference && (
                      <div className="flex items-start gap-1.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200/60 rounded px-2.5 py-1">
                        <BookOpen className="text-xs text-slate-500 shrink-0 mt-0.5" />
                        {/* Break long reference text */}
                        <span className="break-all">Source Ref: {item.reference}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Partial Gaps Tab */}
        {activeTab === 'partial' && (
          <div className="space-y-4 animate-fade">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <h3 className="font-sans font-bold text-sm text-slate-800">Partial Guideline Coverages</h3>
              <span className="text-[10px] text-slate-400 font-mono">(Requires Enhancement)</span>
            </div>

            {partial_coverage.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <Info className="text-3xl text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No Partial Gaps Registered</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {partial_coverage.map((item, idx) => (
                  <div key={idx} className="p-4 bg-slate-50/50 border border-slate-200/60 rounded-2xl transition-all duration-300 flex flex-col gap-3 relative overflow-hidden">
                    <div className="absolute top-0 left-0 bottom-0 w-1 bg-amber-500"></div>
                    <div className="flex items-start justify-between gap-4">
                      <h4 className="text-xs font-bold text-slate-800 leading-snug tracking-tight">
                        {item.area}
                      </h4>
                      <span className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 ${getSeverityBadge(item.severity)}`}>
                        {item.severity}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                      {/* Covered section */}
                      <div className="p-3.5 bg-emerald-50/40 border border-emerald-100 rounded-xl flex flex-col gap-1.5">
                        <span className="text-[9px] font-bold font-mono uppercase tracking-wider text-emerald-700 flex items-center gap-1 select-none">
                          <CheckCircle /> What Is Checked
                        </span>
                        <p className="text-[11px] leading-relaxed text-slate-600">
                          {item.what_is_covered}
                        </p>
                      </div>

                      {/* Missing section */}
                      <div className="p-3.5 bg-amber-50/40 border border-amber-100 rounded-xl flex flex-col gap-1.5">
                        <span className="text-[9px] font-bold font-mono uppercase tracking-wider text-amber-700 flex items-center gap-1 select-none">
                          <AlertTriangle /> Remaining Compliance Gap
                        </span>
                        <p className="text-[11px] leading-relaxed text-slate-600">
                          {item.what_is_missing}
                        </p>
                      </div>
                    </div>

                    {item.reference && (
                      <div className="flex items-start gap-1.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200/60 rounded px-2.5 py-1">
                        <BookOpen className="text-xs text-slate-500 shrink-0 mt-0.5" />
                        <span className="break-all">Source Ref: {item.reference}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Strengths Tab */}
        {activeTab === 'strengths' && (
          <div className="space-y-4 animate-fade">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <h3 className="font-sans font-bold text-sm text-slate-800">Confirmed Compliance Blocks</h3>
              <span className="text-[10px] text-slate-400 font-mono">(Strengths)</span>
            </div>

            {done_right.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <Info className="text-3xl text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No Compliant Items Recorded</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {done_right.map((item, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 hover:bg-slate-100/30 border border-slate-200/50 hover:border-slate-300 rounded-2xl transition-all duration-300 flex flex-col gap-2 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 bottom-0 w-1 bg-emerald-500"></div>
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-xs font-bold text-slate-800 leading-snug tracking-tight">
                        {item.area}
                      </h4>
                      <span className="text-[9px] font-bold font-mono bg-emerald-50 border border-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full select-none shrink-0">
                        Compliant
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      {item.detail}
                    </p>
                    {item.reference && (
                      <span className="text-[9px] font-mono text-slate-400 break-all">Ref: {item.reference}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recommendations Tab */}
        {activeTab === 'recommendations' && (
          <div className="space-y-4 animate-fade">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <h3 className="font-sans font-bold text-sm text-slate-800">Actionable Enhancements</h3>
              <span className="text-[10px] text-slate-400 font-mono">(Tactical Recommendations)</span>
            </div>

            {recommendations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <Info className="text-3xl text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No Action Items Available</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {recommendations.map((item, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 border border-slate-200/60 rounded-2xl flex flex-col gap-3 relative overflow-hidden">
                    <div className="absolute top-0 left-0 bottom-0 w-1 bg-blue-500"></div>

                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-2 min-w-0">
                        <Target className="text-blue-500 text-sm shrink-0 mt-0.5" />
                        <h4 className="text-xs font-semibold text-slate-800 leading-snug tracking-tight">
                          {item.recommendation}
                        </h4>
                      </div>
                      <span className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 ${getSeverityBadge(item.priority)}`}>
                        Priority: {item.priority}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-150 rounded-xl p-3 flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                        Rationale & Impact
                      </span>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {item.rationale}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Roadmap Tab */}
        {activeTab === 'strategy' && (
          <div className="space-y-4 animate-fade">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <h3 className="font-sans font-bold text-sm text-slate-800">Tactical Implementation Roadmap</h3>
              <span className="text-[10px] text-slate-400 font-mono">(Execution Phases)</span>
            </div>

            {implementation_strategy.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <Info className="text-3xl text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No Implementation Strategies Mapped</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {implementation_strategy.map((item, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 border border-slate-200/60 rounded-2xl flex flex-col gap-3 relative overflow-hidden transition-transform duration-300 hover:-translate-y-0.5 shadow-sm hover:shadow-md hover:shadow-slate-100/50">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-blue-500"></div>

                    <div className="flex items-center justify-between border-b border-slate-200/50 pb-2 mt-1">
                      <span className="text-[10px] font-bold font-mono text-indigo-700 bg-indigo-50 border border-indigo-150 px-2.5 py-0.5 rounded-md">
                        {item.phase?.split('(')[0]?.trim() || `Phase ${idx + 1}`}
                      </span>
                      {item.owner && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold font-sans">
                          <User className="text-slate-400" />
                          <span>Owner: {item.owner}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Action Task</span>
                      <h4 className="text-xs font-bold text-slate-800 leading-snug">
                        {item.action}
                      </h4>
                    </div>

                    <div className="bg-white border border-slate-150 rounded-xl p-3 flex flex-col gap-1.5">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1">
                        <ArrowRight /> Expected Deliverable Outcome
                      </span>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {item.expected_outcome}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}