import { useState, useEffect, useCallback } from 'react';
import AuditIntelligenceSidebar from './Audit-Intelligence/AuditIntelligenceSidebar';
import AuditIntelligenceContent from './Audit-Intelligence/AuditIntelligenceContent';
import AuditIntelligenceVersion from './Audit-Intelligence/AuditIntelligenceVersion';
import { AlertCircle, Activity, RefreshCw, Play, FileText, RotateCcw } from 'lucide-react';

const API = 'https://audit-intelligence-q4dr.onrender.com';

// ─── API Helper ─────────────────────────────────────────
async function api(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${API}/api${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

// ─── Compliance Requirement Types & Transformations ──────
interface DepartmentInfo {
  name: string;
  scope: string;
  has_analysis: boolean;
  latest_version: number;
  status: string;
}

export default function AuditIntelligence() {
  const [departments, setDepartments] = useState<DepartmentInfo[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [currentStatus, setCurrentStatus] = useState<any>(null);
  const [hashMatch, setHashMatch] = useState<boolean | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [sidebarLoading, setSidebarLoading] = useState(false);

  // ─── Load available themes from backend ──────────────────
  const loadCsvThemes = useCallback(async () => {
    setSidebarLoading(true);
    try {
      const data = await api('/departments/all-status');
      const depts = data.departments || {};

      const themesArray = Object.entries(depts).map(([name, info]: [string, any]) => ({
        name,
        scope: info.scope || '',
        has_analysis: info.has_analysis || false,
        latest_version: info.latest_version || 0,
        status: info.status || 'needs_analysis'
      }));

      setDepartments(themesArray);
      setError(null);
    } catch (e: any) {
      setError(`Failed to load themes: ${e.message}`);
      setDepartments([]);
    } finally {
      setSidebarLoading(false);
    }
  }, []);

  useEffect(() => {
    // api('/health').then(setHealth).catch(() => { });
    loadCsvThemes();
  }, [loadCsvThemes]);

  // ─── Helper: Transform compliance to standard UI layout ──
  const transformComplianceToAnalysis = (analysisData: any) => {
    if (!analysisData || !analysisData.analysis) {
      return analysisData;
    }

    const apiAnalysis = analysisData.analysis;
    const data = apiAnalysis.analysis || apiAnalysis; // Handle nested and flat structures
    const compliance_requirements = data.compliance_requirements || [];

    const missing_checks = data.missing_checks ? [...data.missing_checks] : [];
    const partial_coverage = data.partial_coverage ? [...data.partial_coverage] : [];
    const done_right = data.done_right ? [...data.done_right] : [];
    const recommendations = data.recommendations ? [...data.recommendations] : [];

    if (compliance_requirements.length > 0) {
      compliance_requirements.forEach((req: any) => {
        if (req.status === 'compliant') {
          done_right.push({
            area: req.requirement,
            detail: req.audit_finding || 'Compliant with regulations.',
            severity: req.severity || 'Low',
            reference: null
          });
        } else if (req.status === 'partial') {
          partial_coverage.push({
            area: req.requirement,
            what_is_covered: req.audit_finding || 'Partially addressed',
            what_is_missing: req.recommendation || 'Full compliance required',
            severity: req.severity || 'Medium',
            reference: null
          });
        } else {
          missing_checks.push({
            area: req.requirement,
            detail: req.audit_finding || 'Requirement missing from audit plan.',
            severity: req.severity || 'High',
            reference: null
          });
        }

        if (req.recommendation && req.recommendation !== 'N/A') {
          recommendations.push({
            requirement: req.requirement,
            recommendation: req.recommendation,
            severity: req.severity || 'Medium',
            priority: req.severity || 'Medium',
            rationale: req.audit_finding || 'Enhancement suggested'
          });
        }
      });
    }

    if (data.critical_gaps && data.critical_gaps.length > 0) {
      data.critical_gaps.forEach((gap: any) => {
        missing_checks.push({
          area: gap.gap || gap.area || 'Gap Area',
          detail: gap.impact || gap.description || 'Impact identified',
          severity: gap.priority || gap.severity || 'High',
          reference: gap.reference || null
        });
      });
    }

    return {
      ...analysisData,
      analysis: {
        theme_name: data.theme || data.theme_name || analysisData.theme_name,
        summary: data.summary || 'Summary not provided.',
        overall_coverage_score: data.overall_coverage_score || 0,
        missing_checks,
        partial_coverage,
        done_right,
        recommendations,
        implementation_strategy: data.implementation_strategy || [],
        compliance_baseline_hash: apiAnalysis.metadata?.compliance_baseline_hash || data.compliance_baseline_hash,
        _meta: apiAnalysis.metadata || {}
      }
    };
  };

  // ─── Selection handler for sidebar items ──────────────────
  const selectDepartmentHandler = async (themeName: string) => {
    setSelectedDepartment(themeName);
    setAnalyzing(false);
    setAnalysis(null);
    setVersions([]);
    setCurrentStatus(null);
    setHashMatch(null);
    setSelectedVersion(null);
    setError(null);

    try {
      // 1. Get live database sync status
      const statusData = await api(`/department/${encodeURIComponent(themeName)}/status`);
      setCurrentStatus(statusData);

      // 2. Fetch versions history
      const versionsData = await api(`/department/${encodeURIComponent(themeName)}/versions`);
      const list = versionsData.versions || [];
      setVersions(list);

      // 3. Load latest analysis details
      const latestData = await api(`/department/${encodeURIComponent(themeName)}/latest`);
      const transformed = transformComplianceToAnalysis(latestData);
      setAnalysis(transformed.analysis);

      // 4. Highlight current version
      if (latestData.version_number) {
        setSelectedVersion(latestData.version_number);
      } else if (list.length > 0) {
        setSelectedVersion(list[0].version_number);
      }

      // 5. Compare baseline hashes
      if (statusData.current_hash && transformed.analysis?.compliance_baseline_hash) {
        setHashMatch(statusData.current_hash === transformed.analysis.compliance_baseline_hash);
      }
      setError(null);
    } catch (e: any) {
      // Special state indicating that the department hasn't been analyzed yet
      setAnalysis({ _not_stored: true });
      setVersions([]);
      setError(null);
    }
  };

  // ─── Trigger dynamic analysis with automatic polling loop ──
  const triggerAnalysis = async (themeName: string) => {
    setAnalyzing(true);
    setError(null);

    try {
      const statusData = await api(`/department/${encodeURIComponent(themeName)}/status`);
      setCurrentStatus(statusData);

      let storedHash = null;
      let latestData = null;
      try {
        latestData = await api(`/department/${encodeURIComponent(themeName)}/latest`);
        storedHash = latestData.analysis?.metadata?.compliance_baseline_hash || latestData.analysis?.compliance_baseline_hash;
      } catch (e) {
        // Cached analysis is missing - ok to build a new one
      }

      if (storedHash && statusData.current_hash === storedHash) {
        setHashMatch(true);
        const transformed = transformComplianceToAnalysis(latestData);
        setAnalysis(transformed.analysis);
        setAnalyzing(false);
        setError('No modifications detected. Loaded cached version.');
        return;
      }

      setHashMatch(false);
      const analyzeData = await api(`/department/${encodeURIComponent(themeName)}/analyze-if-changed`, {
        method: 'POST'
      });

      if (analyzeData.status === 'analyzing') {
        setAnalysis({
          _analyzing: true,
          message: 'Extracting guidelines and executing compliance engine...',
          new_version: analyzeData.new_version
        });
        setError('AI compliance pipeline triggered successfully...');

        // Polling loop triggers every 3s as instructed
        const pollInterval = setInterval(async () => {
          try {
            const currentStatusData = await api(`/department/${encodeURIComponent(themeName)}/status`);
            if (currentStatusData.latest_version >= analyzeData.new_version) {
              clearInterval(pollInterval);

              const newLatestData = await api(`/department/${encodeURIComponent(themeName)}/latest`);
              const transformed = transformComplianceToAnalysis(newLatestData);

              setAnalysis(transformed.analysis);
              setAnalyzing(false);
              setError(`AI analysis completed successfully. Created revision version ${analyzeData.new_version}.`);

              // Reload sidebar and version states
              loadCsvThemes();
              const versionsData = await api(`/department/${encodeURIComponent(themeName)}/versions`);
              setVersions(versionsData.versions || []);
              setSelectedVersion(analyzeData.new_version);
              setHashMatch(true);
            }
          } catch (err) {
            console.warn('Polling engine warning: retrying...', err);
          }
        }, 3000);
      } else if (analyzeData.status === 'no_changes') {
        const latestInfo = await api(`/department/${encodeURIComponent(themeName)}/latest`);
        const transformed = transformComplianceToAnalysis(latestInfo);
        setAnalysis(transformed.analysis);
        setAnalyzing(false);
        setHashMatch(true);
        setError('Loaded cached baseline: No document updates since last version.');
      }
    } catch (e: any) {
      setError(`Analysis pipeline halted: ${e.message}`);
      setAnalyzing(false);
      setAnalysis(null);
    }
  };

  // ─── Force-reanalyze command bypassing cache ─────────────
  const forceReanalyze = async (themeName: string) => {
    setAnalyzing(true);
    setError(null);
    setHashMatch(false);

    try {
      const analyzeData = await api(`/department/${encodeURIComponent(themeName)}/force-reanalyze`, {
        method: 'POST'
      });

      if (analyzeData.status === 'analyzing') {
        setAnalysis({
          _analyzing: true,
          message: 'Bypassing baseline check. Forcing fresh compliance audit...',
          new_version: analyzeData.new_version
        });
        setError('Forcing dynamic AI execution...');

        // Polling loop triggers every 3s
        const pollInterval = setInterval(async () => {
          try {
            const currentStatusData = await api(`/department/${encodeURIComponent(themeName)}/status`);
            if (currentStatusData.latest_version >= analyzeData.new_version) {
              clearInterval(pollInterval);

              const newLatestData = await api(`/department/${encodeURIComponent(themeName)}/latest`);
              const transformed = transformComplianceToAnalysis(newLatestData);

              setAnalysis(transformed.analysis);
              setAnalyzing(false);
              setError(`Force reanalysis successful! Created revision version ${analyzeData.new_version}.`);

              // Reload states
              loadCsvThemes();
              const versionsData = await api(`/department/${encodeURIComponent(themeName)}/versions`);
              setVersions(versionsData.versions || []);
              setSelectedVersion(analyzeData.new_version);
              setHashMatch(true);
            }
          } catch (err) {
            console.warn('Forced polling engine warning: retrying...', err);
          }
        }, 3000);
      }
    } catch (e: any) {
      setError(`Force reanalysis failed: ${e.message}`);
      setAnalyzing(false);
    }
  };

  // ─── Load historical revision analysis ────────────────────
  const loadVersionAnalysis = async (themeName: string, versionNum: number) => {
    setSelectedVersion(versionNum);
    setAnalyzing(true);
    setError(null);

    try {
      const versionData = await api(`/department/${encodeURIComponent(themeName)}/version/${versionNum}`);
      const transformed = transformComplianceToAnalysis(versionData);
      setAnalysis(transformed.analysis);
      setAnalyzing(false);
      setError(null);
    } catch (e: any) {
      setError(`Failed to retrieve revision v${versionNum}: ${e.message}`);
      setAnalysis(null);
      setAnalyzing(false);
    }
  };

  // ─── Run dual-version diff evaluation ─────────────────────
  const performVersionComparison = async (v1: number, v2: number) => {
    if (!selectedDepartment) return;
    return await api(`/department/${encodeURIComponent(selectedDepartment)}/compare/${v1}/${v2}`);
  };

  return (
    <div className="h-screen overflow-hidden bg-white flex flex-col font-sans antialiased text-slate-600 transition-colors duration-300">
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side Navigation Panel */}
        <AuditIntelligenceSidebar
          departments={departments}
          selectedDepartment={selectedDepartment}
          onSelectDepartment={selectDepartmentHandler}
          onRefresh={loadCsvThemes}
          loading={sidebarLoading}
        />

        {/* Workspace Layout: Middle content and Right Sidebar */}
        <div className="flex-1 flex overflow-hidden p-3 gap-3">

          {/* Middle Column (Content Workspace) */}
          <main className="flex-1 overflow-hidden flex flex-col gap-3 min-w-0">

            {/* Context/Error Toast Alert */}
            {error && (
              <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-semibold shadow-sm shrink-0 animate-slide ${error.startsWith('✓') || error.includes('success') || error.includes('Loaded')
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : error.startsWith('⏳') || error.includes('progress') || error.includes('triggered')
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                <AlertCircle className="text-sm shrink-0 mt-0.5" />
                <span className="leading-normal">{error}</span>
              </div>
            )}

            {/* Empty Selection State Dashboard */}
            {!selectedDepartment && !analyzing && (
              <div className="flex-1 flex flex-col items-center justify-center py-20 text-center select-none bg-white border border-slate-100 rounded-3xl shadow-sm">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-4 text-blue-600 shadow-sm animate-pulse-slow">
                  <FileText className="text-3xl" />
                </div>
                <h2 className="font-sans font-bold text-lg text-slate-800 tracking-tight">
                  No Audit Plan Selected
                </h2>
                <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed px-4">
                  Select an enterprise department audit category from the navigation sidebar to execute guideline extraction, perform automated gap assessment, or view compiled revisions.
                </p>
              </div>
            )}

            {/* AI Engineering Processing Card */}
            {analyzing && (!analysis || analysis._analyzing) && (
              <div className="flex-1 flex flex-col items-center justify-center py-20 text-center select-none bg-white border border-slate-100 rounded-3xl shadow-sm">
                <div className="w-16 h-16 rounded-2xl bg-blue-50/50 flex items-center justify-center mb-4 text-blue-600">
                  <Activity className="text-3xl animate-spin text-blue-600" />
                </div>
                <h3 className="font-sans font-bold text-base text-slate-800 tracking-tight">
                  {analysis?.new_version
                    ? `Generating Audit Revision v${analysis.new_version}`
                    : 'Launching AI Compliance Pipeline'
                  }
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed px-4">
                  {analysis?.message || 'Connecting to compliance guidelines database, reading schemas, and synthesizing report...'}
                </p>
              </div>
            )}

            {/* Primary Audit Assessment Workspace */}
            {analysis && !analyzing && (
              analysis._not_stored ? (
                /* Unanalyzed department state */
                <div className="flex-1 flex flex-col items-center justify-center py-20 text-center select-none bg-white border border-slate-100 rounded-3xl shadow-sm px-6">
                  <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center mb-4 text-amber-600 shadow-sm animate-bounce-slow">
                    <AlertCircle className="text-2xl" />
                  </div>
                  <h3 className="font-sans font-bold text-base text-slate-800">
                    No Evaluation Database Registered
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed mb-6">
                    This compliance sector has not yet been audited. Triggering this analysis will automatically feed guideline materials to the AI compliance core.
                  </p>
                  <button
                    onClick={() => triggerAnalysis(selectedDepartment!)}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 transition-all shadow-md shadow-blue-100 flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="text-[10px]" />
                    <span>Initiate AI Audit Core</span>
                  </button>
                </div>
              ) : (
                /* Loaded Audit Plan Details */
                <div className="flex-1 flex flex-col gap-6 overflow-hidden">
                  {/* Action Commands Toolbar */}
                  <div className="flex items-center justify-end gap-3 select-none shrink-0">
                    <button
                      onClick={() => forceReanalyze(selectedDepartment!)}
                      className="px-4 py-2.5 bg-white border border-slate-200/80 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 active:scale-95 transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                      title="Run audit bypass and recreate revision regardless of baseline shifts"
                    >
                      <RefreshCw className="text-[10px] text-amber-500" />
                      <span>Bypass Check & Force Run</span>
                    </button>

                    <button
                      onClick={() => triggerAnalysis(selectedDepartment!)}
                      className="px-4 py-2.5 bg-blue-50 border border-blue-100 hover:bg-blue-100 text-blue-700 hover:text-blue-800 rounded-xl text-xs font-bold active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Perform delta verification and update details if local document changes"
                    >
                      <RotateCcw className="text-[11px] text-blue-600" />
                      <span>Check for Document Updates</span>
                    </button>
                  </div>

                  {/* Primary content component */}
                  <AuditIntelligenceContent analysis={analysis} />
                </div>
              )
            )}
          </main>

          {/* Right Column (Version Control Panel) */}
          {selectedDepartment && (
            <aside className="w-64 shrink-0 overflow-hidden flex flex-col">
              <AuditIntelligenceVersion
                versions={versions}
                selectedVersion={selectedVersion}
                onSelectVersion={(vNum:any) => loadVersionAnalysis(selectedDepartment, vNum)}
                currentStatus={currentStatus}
                hashMatch={hashMatch}
                onCompare={performVersionComparison}
              />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}