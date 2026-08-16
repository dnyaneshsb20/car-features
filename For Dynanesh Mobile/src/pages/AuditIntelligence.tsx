import React, { useState, useEffect, useCallback } from 'react';
import { View, ActivityIndicator, Text, Modal, TouchableOpacity } from 'react-native';
import { Menu, FileSearch } from 'lucide-react-native';

import AuditIntelligenceSidebar, { DepartmentInfo } from './Audit-Intelligence/AuditIntelligenceSidebar';
import AuditIntelligenceContent from './Audit-Intelligence/AuditIntelligenceContent';

const API = 'https://audit-intelligence-q4dr.onrender.com';

async function api(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${API}/api${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

export default function AuditIntelligence() {
  const [departments, setDepartments] = useState<DepartmentInfo[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarLoading, setSidebarLoading] = useState(false);
  const [contentLoading, setContentLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [versions, setVersions] = useState<any[]>([]);
  const [currentStatus, setCurrentStatus] = useState<any>(null);
  const [hashMatch, setHashMatch] = useState<boolean | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);

  const onToggleSidebar = () => setIsSidebarOpen(true);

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
    loadCsvThemes();
  }, [loadCsvThemes]);

  const transformComplianceToAnalysis = (analysisData: any) => {
    if (!analysisData || !analysisData.analysis) {
      return analysisData;
    }

    const apiAnalysis = analysisData.analysis;
    const data = apiAnalysis.analysis || apiAnalysis; 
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

  const selectDepartmentHandler = async (themeName: string) => {
    setSelectedDepartment(themeName);
    setAnalyzing(false);
    setAnalysis(null);
    setVersions([]);
    setCurrentStatus(null);
    setHashMatch(null);
    setSelectedVersion(null);
    setError(null);
    setContentLoading(true);
    setIsSidebarOpen(false);

    try {
      const statusData = await api(`/department/${encodeURIComponent(themeName)}/status`);
      setCurrentStatus(statusData);

      const versionsData = await api(`/department/${encodeURIComponent(themeName)}/versions`);
      const list = versionsData.versions || [];
      setVersions(list);

      const latestData = await api(`/department/${encodeURIComponent(themeName)}/latest`);
      const transformed = transformComplianceToAnalysis(latestData);
      setAnalysis(transformed.analysis);

      if (latestData.version_number) {
        setSelectedVersion(latestData.version_number);
      } else if (list.length > 0) {
        setSelectedVersion(list[0].version_number);
      }

      if (statusData.current_hash && transformed.analysis?.compliance_baseline_hash) {
        setHashMatch(statusData.current_hash === transformed.analysis.compliance_baseline_hash);
      }

      setError(null);
    } catch (e: any) {
      setAnalysis({ _not_stored: true });
      setVersions([]);
      setError(null);
    } finally {
      setContentLoading(false);
    }
  };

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
      } catch (e) {}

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

  const performVersionComparison = async (v1: number, v2: number) => {
    if (!selectedDepartment) return;
    return await api(`/department/${encodeURIComponent(selectedDepartment)}/compare/${v1}/${v2}`);
  };

  useEffect(() => {
    if (departments.length > 0 && !selectedDepartment) {
      selectDepartmentHandler(departments[0].name);
    }
  }, [departments]);

  return (
    <View className="flex-1 bg-gray-50">
      {/* HEADER */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12, marginBottom: 12, paddingBottom: 8, borderBottomWidth: 2, borderBottomColor: '#2563eb' }}>
        <TouchableOpacity onPress={onToggleSidebar} style={{ marginRight: 8 }}>
          <Menu color="#2563eb" size={24} />
        </TouchableOpacity>
        <FileSearch color="#2563eb" size={22} />
        <Text style={{ flex: 1, fontSize: 18, color: '#1f2937', fontWeight: '700', marginLeft: 8 }}>
          {selectedDepartment || "Audit Intelligence"}
        </Text>
      </View>

      <View className="flex-1">
        {contentLoading ? (
          <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" color="#2563eb" />
            <Text className="mt-4 text-gray-500 font-medium">Loading analysis...</Text>
          </View>
        ) : (
          <AuditIntelligenceContent 
            analysis={analysis} 
            selectedDepartment={selectedDepartment} 
            onToggleSidebar={onToggleSidebar}
            versions={versions}
            currentStatus={currentStatus}
            hashMatch={hashMatch}
            selectedVersion={selectedVersion}
            analyzing={analyzing}
            error={error}
            triggerAnalysis={triggerAnalysis}
            forceReanalyze={forceReanalyze}
            loadVersionAnalysis={loadVersionAnalysis}
            performVersionComparison={performVersionComparison}
          />
        )}
      </View>

      <Modal
        visible={isSidebarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSidebarOpen(false)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/50"
          activeOpacity={1}
          onPress={() => setIsSidebarOpen(false)}
        >
          <TouchableOpacity activeOpacity={1} className="absolute left-0 top-0 bottom-0 w-3/4 bg-white shadow-xl">
            <AuditIntelligenceSidebar 
              departments={departments}
              selectedDepartment={selectedDepartment}
              onSelectDepartment={selectDepartmentHandler}
              onRefresh={loadCsvThemes}
              loading={sidebarLoading}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
