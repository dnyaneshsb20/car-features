import { useState, useEffect } from 'react';
import { Clock, GitCommit, Layers, AlertCircle, TrendingUp, TrendingDown, Activity, Minus } from 'lucide-react';

interface VersionInfo {
  version_number: number;
  created_at: string;
  file_count?: number;
  baseline_hash?: string;
  compliance_baseline_hash?: string;
}

interface VersionControlProps {
  versions: VersionInfo[];
  selectedVersion: number | null;
  onSelectVersion: (versionNum: number) => void;
  currentStatus: {
    current_hash?: string;
    latest_version?: number;
    status?: string;
  } | null;
  hashMatch: boolean | null;
  onCompare: (v1: number, v2: number) => Promise<any>;
}

export default function AuditIntelligenceVersion({
  versions,
  selectedVersion,
  onSelectVersion,
  currentStatus,
  hashMatch,
  onCompare
}: VersionControlProps) {
  const [selectedV1, setSelectedV1] = useState<number | null>(null);
  const [selectedV2, setSelectedV2] = useState<number | null>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [comparing, setComparing] = useState(false);

  // Sync default comparison selections when versions list changes
  useEffect(() => {
    if (versions && versions.length >= 2) {
      const sorted = [...versions].sort((a, b) => a.version_number - b.version_number);
      setSelectedV1(sorted[0].version_number);
      setSelectedV2(sorted[sorted.length - 1].version_number);
      setComparison(null);
    } else {
      setSelectedV1(null);
      setSelectedV2(null);
      setComparison(null);
    }
  }, [versions]);

  const handleRunComparison = async () => {
    if (selectedV1 === null || selectedV2 === null) return;
    setComparing(true);
    try {
      const data = await onCompare(selectedV1, selectedV2);
      setComparison(data);
    } catch (error) {
      console.error('Comparison error:', error);
    } finally {
      setComparing(false);
    }
  };

  const sortedVersions = [...versions].sort((a, b) => b.version_number - a.version_number);

  return (
    <div className="flex-1 bg-white rounded-2xl border border-slate-100 p-4 flex flex-col gap-4 shadow-sm shadow-slate-100/50 overflow-hidden animate-fade">
      <div className="shrink-0">
        <h3 className="font-sans font-bold text-xs text-slate-800 tracking-tight flex items-center gap-1.5">
          <Layers className="text-blue-600 text-sm" />
          Version Architecture
        </h3>
        <p className="text-[10px] text-slate-400 mt-0.5">Revision timeline & diff analysis</p>
      </div>

      {/* Sync Status Alert */}
      {currentStatus && (
        <div className={`p-3 rounded-xl border flex flex-col gap-1.5 shrink-0 transition-all duration-300 ${
          hashMatch
            ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800'
            : 'bg-amber-50/50 border-amber-100 text-amber-800'
        }`}>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <AlertCircle className={`text-xs ${hashMatch ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span>{hashMatch ? 'Baseline Synchronized' : 'Revision Available'}</span>
          </div>
          <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-slate-500">
            <div><span className="font-semibold">Version:</span> v{currentStatus.latest_version || 'N/A'}</div>
            <div><span className="font-semibold">Hash:</span> {currentStatus.current_hash?.substring(0, 8) || 'N/A'}</div>
          </div>
          {hashMatch === false && (
            <p className="text-[9px] text-amber-700/80 leading-relaxed font-medium">
              Data drift detected. Run a fresh AI analysis.
            </p>
          )}
        </div>
      )}

      {/* Timeline Section */}
      <div className="flex-1 flex flex-col gap-3 overflow-hidden min-h-0">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0">
          Chronological Revision History
        </span>

        {sortedVersions.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl shrink-0">
            <Clock className="text-slate-300 text-xl mx-auto mb-1.5" />
            <p className="text-xs text-slate-400">No generated runs registered.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto pr-1">
            <div className="relative space-y-2">
              {sortedVersions.map((version, idx) => {
                const isSelected = selectedVersion === version.version_number;
                const isLatest = idx === 0;
                const hash = version.baseline_hash || version.compliance_baseline_hash || '';

                return (
                  <div
                    key={version.version_number}
                    onClick={() => onSelectVersion(version.version_number)}
                    className={`group transition-all duration-200 cursor-pointer`}
                  >
                    {/* Version Card */}
                    <div className={`p-3 rounded-xl border-l-4 transition-all duration-200 ${
                      isSelected 
                        ? 'bg-blue-50 border-l-blue-500 border-t border-r border-b border-t-blue-200 border-r-blue-200 border-b-blue-200 shadow-md shadow-blue-100/60 scale-[1.01]' 
                        : 'bg-white border-l-slate-200 border-t border-r border-b border-slate-200 hover:border-l-slate-400 hover:bg-slate-50/50'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                          Revision v{version.version_number}
                        </span>
                        {isLatest && (
                          <span className="text-[9px] font-mono font-bold bg-indigo-50 border border-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                            LATEST
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-1 mt-2 text-[10px] font-medium">
                        <div className={`flex items-center gap-1 ${isSelected ? 'text-blue-400' : 'text-slate-400'}`}>
                          <Clock className="shrink-0" />
                          <span>{new Date(version.created_at).toLocaleString()}</span>
                        </div>
                        {hash && (
                          <div className={`flex items-center gap-1 font-mono text-[9px] mt-0.5 ${isSelected ? 'text-blue-400/80' : 'text-slate-400/80'}`}>
                            <GitCommit className="shrink-0 text-[10px]" />
                            <span>SHA: {hash.substring(0, 8)}...</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Comparison Panel */}
      {versions.length >= 2 && (
        <div className="border-t border-slate-100 pt-5 flex flex-col gap-3 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Revision Comparison
          </span>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-medium text-slate-500">Base version</label>
              <select
                value={selectedV1 || ''}
                onChange={(e) => setSelectedV1(Number(e.target.value))}
                className="w-full text-xs font-semibold text-slate-700 p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
              >
                {versions.map((v) => (
                  <option key={v.version_number} value={v.version_number}>
                    v{v.version_number}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-medium text-slate-500">Comparison version</label>
              <select
                value={selectedV2 || ''}
                onChange={(e) => setSelectedV2(Number(e.target.value))}
                className="w-full text-xs font-semibold text-slate-700 p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
              >
                {versions.map((v) => (
                  <option key={v.version_number} value={v.version_number}>
                    v{v.version_number}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={handleRunComparison}
            disabled={comparing || selectedV1 === selectedV2}
            className="w-full mt-1 bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs py-2 rounded-lg transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer flex items-center justify-center gap-1.5"
          >
            {comparing ? (
              <>
                <Activity className="animate-spin text-sm" />
                <span>Running Diff Analysis...</span>
              </>
            ) : (
              <span>Perform Diff Analysis</span>
            )}
          </button>

          {/* Comparison Result Display */}
          {comparison && comparison.comparison && (
            <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-xl flex flex-col gap-3 mt-1 animate-fade">
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 border-b border-slate-200/50 pb-2">
                <span>Diff Result</span>
                <span className="font-mono text-slate-400">
                  v{comparison.comparison.version_1} → v{comparison.comparison.version_2}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Coverage Shift */}
                <div className="bg-white p-3 rounded-lg border border-slate-100 flex flex-col gap-1">
                  <span className="text-[9px] font-medium text-slate-400 uppercase tracking-wider">
                    Coverage Shift
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {comparison.comparison.coverage_change > 0 ? (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-emerald-600">
                        <TrendingUp />
                        +{comparison.comparison.coverage_change}%
                      </span>
                    ) : comparison.comparison.coverage_change < 0 ? (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-rose-600">
                        <TrendingDown />
                        {comparison.comparison.coverage_change}%
                      </span>
                    ) : (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-slate-500">
                        <Minus />
                        No Change
                      </span>
                    )}
                  </div>
                </div>

                {/* Gap delta */}
                <div className="bg-white p-3 rounded-lg border border-slate-100 flex flex-col gap-1">
                  <span className="text-[9px] font-medium text-slate-400 uppercase tracking-wider">
                    Gaps Delta
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {comparison.comparison.gaps_change < 0 ? (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-emerald-600">
                        <TrendingDown />
                        {comparison.comparison.gaps_change} Gaps
                      </span>
                    ) : comparison.comparison.gaps_change > 0 ? (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-rose-600">
                        <TrendingUp />
                        +{comparison.comparison.gaps_change} Gaps
                      </span>
                    ) : (
                      <span className="flex items-center gap-0.5 text-xs font-bold text-slate-500">
                        <Minus />
                        No Change
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}