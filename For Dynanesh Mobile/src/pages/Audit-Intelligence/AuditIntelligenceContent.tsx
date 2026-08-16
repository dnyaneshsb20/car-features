import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, ActivityIndicator } from 'react-native';
import {
  AlertOctagon, AlertTriangle, CheckCircle, Target,
  Compass, BookOpen, ArrowRight, User, Info, Menu,
  RefreshCw, RotateCcw, GitCommit
} from 'lucide-react-native';
import AuditIntelligenceVersion from './AuditIntelligenceVersion';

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
  _not_stored?: boolean;
}

interface AuditPlanContentProps {
  analysis: AnalysisData | null;
  selectedDepartment: string | null;
  onToggleSidebar?: () => void;
  versions?: any[];
  currentStatus?: any;
  hashMatch?: boolean | null;
  selectedVersion?: number | null;
  analyzing?: boolean;
  error?: string | null;
  triggerAnalysis?: (theme: string) => void;
  forceReanalyze?: (theme: string) => void;
  loadVersionAnalysis?: (theme: string, v: number) => void;
  performVersionComparison?: (v1: number, v2: number) => Promise<any>;
}

export default function AuditIntelligenceContent({ 
  analysis, 
  selectedDepartment, 
  onToggleSidebar,
  versions = [],
  currentStatus = null,
  hashMatch = null,
  selectedVersion = null,
  analyzing = false,
  error = null,
  triggerAnalysis,
  forceReanalyze,
  loadVersionAnalysis,
  performVersionComparison
}: AuditPlanContentProps) {
  const [activeTab, setActiveTab] = useState<'gaps' | 'partial' | 'strengths' | 'recommendations' | 'strategy' | 'history'>('gaps');

  if (!selectedDepartment) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50 p-6">
        <Compass color="#cbd5e1" size={48} />
        <Text className="mt-4 text-slate-500 font-medium text-center">Select an audit plan from the sidebar to view analysis.</Text>
      </View>
    );
  }

  if (analysis?._not_stored) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50 p-6">
        <AlertTriangle color="#f59e0b" size={48} />
        <Text className="mt-4 text-amber-600 font-medium text-center">This department needs AI Run.</Text>
      </View>
    );
  }

  if (!analysis) {
    return null;
  }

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

  const getSeverityBadge = (severity: string) => {
    const s = severity?.toLowerCase();
    if (s === 'high' || s === 'critical') {
      return { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700' };
    } else if (s === 'medium') {
      return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' };
    } else {
      return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700' };
    }
  };

  const tabs = [
    { key: 'gaps', icon: AlertOctagon, label: `Gaps (${missing_checks.length})`, activeColor: '#e11d48' },
    { key: 'partial', icon: AlertTriangle, label: `Partial (${partial_coverage.length})`, activeColor: '#d97706' },
    { key: 'strengths', icon: CheckCircle, label: `Compliant (${done_right.length})`, activeColor: '#059669' },
    { key: 'recommendations', icon: Target, label: `Actions (${recommendations.length})`, activeColor: '#2563eb' },
    { key: 'strategy', icon: Compass, label: `Roadmap (${implementation_strategy.length})`, activeColor: '#4f46e5' },
  ] as const;

  const currentTab = tabs.find(t => t.key === activeTab) || tabs[0];
  const CurrentIcon = currentTab.icon;

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 12, paddingBottom: 16 }}>
      {/* Overview Block */}
      <View className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm mb-3">
        <View className="flex-row items-center gap-4">
          <View className="w-16 h-16 rounded-full border-4 border-blue-100 items-center justify-center bg-blue-50">
            <Text className="text-lg font-bold text-blue-700">{overall_coverage_score}</Text>
            <Text className="text-[8px] text-blue-500 font-bold uppercase mt-0.5">Score</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[9px] font-bold text-blue-600 uppercase tracking-widest">Audit Plan Compliance</Text>
            <Text className="font-bold text-base text-slate-800 tracking-tight leading-snug">{theme_name}</Text>
          </View>
        </View>
        <Text className="text-[11px] text-slate-500 leading-relaxed mt-3">{summary}</Text>
      </View>

      {/* Action Commands Toolbar */}
      {selectedDepartment && (
        <View className="flex-row items-center justify-end gap-2 mb-3">
          <TouchableOpacity 
            onPress={() => forceReanalyze && forceReanalyze(selectedDepartment)}
            disabled={analyzing}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl flex-row items-center gap-1.5"
          >
            <RefreshCw color="#f59e0b" size={14} />
            <Text className="text-[10px] font-bold text-slate-600">Force Run</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => triggerAnalysis && triggerAnalysis(selectedDepartment)}
            disabled={analyzing}
            className="px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl flex-row items-center gap-1.5"
          >
            <RotateCcw color="#2563eb" size={14} />
            <Text className="text-[10px] font-bold text-blue-700">Check Updates</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Horizontal Scrollable Tabs */}
      <View className="mb-4">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-row items-center px-4 py-2.5 mr-2 rounded-xl border ${
                  isSelected 
                    ? 'bg-blue-600 border-blue-600' 
                    : 'bg-white border-slate-200'
                }`}
              >
                <Icon color={isSelected ? "#fff" : tab.activeColor} size={14} />
                <Text className={`ml-2 font-bold text-xs ${
                  isSelected ? 'text-white' : 'text-slate-600'
                }`}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Tab Content */}
      <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-3" style={{ elevation: 2, shadowColor: '#94a3b8', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, maxHeight: 450 }}>
        <ScrollView showsVerticalScrollIndicator={true} nestedScrollEnabled={true} contentContainerStyle={{ padding: 16, paddingBottom: 8 }}>
          {activeTab === 'gaps' && (
          <View>
            <Text className="font-bold text-sm text-slate-800 mb-3">Critical Check Gaps</Text>
            {missing_checks.length === 0 ? (
              <View className="items-center py-10">
                <CheckCircle size={32} color="#10b981" />
                <Text className="text-xs font-semibold text-slate-600 mt-2">Zero Critical Gaps Found</Text>
              </View>
            ) : (
              missing_checks.map((item, idx) => {
                const badge = getSeverityBadge(item.severity);
                return (
                  <View key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-3 flex-row overflow-hidden">
                    <View className="absolute left-0 top-0 bottom-0 w-1 bg-rose-500" />
                    <View className="flex-1 ml-1">
                      <View className="flex-row justify-between items-start mb-2">
                        <Text className="text-xs font-bold text-slate-800 flex-1 mr-2">{item.area}</Text>
                        <View className={`px-2 py-0.5 rounded-full border ${badge.bg} ${badge.border}`}>
                          <Text className={`text-[9px] font-bold ${badge.text}`}>{item.severity}</Text>
                        </View>
                      </View>
                      <Text className="text-[11px] text-slate-500">{item.detail}</Text>
                      {item.reference ? (
                        <View className="flex-row items-start gap-1 mt-2 bg-white border border-slate-200 rounded px-2 py-1">
                          <View style={{ marginTop: 2 }}>
                            <BookOpen size={10} color="#64748b" />
                          </View>
                          <Text className="text-[9px] text-slate-400">Ref: {item.reference}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'partial' && (
          <View>
            <Text className="font-bold text-sm text-slate-800 mb-3">Partial Guideline Coverages</Text>
            {partial_coverage.length === 0 ? (
              <View className="items-center py-10">
                <Info size={32} color="#cbd5e1" />
                <Text className="text-xs font-semibold text-slate-600 mt-2">No Partial Gaps Registered</Text>
              </View>
            ) : (
              partial_coverage.map((item, idx) => {
                const badge = getSeverityBadge(item.severity);
                return (
                  <View key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-3 flex-row overflow-hidden">
                    <View className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
                    <View className="flex-1 ml-1">
                      <View className="flex-row justify-between items-start mb-2">
                        <Text className="text-xs font-bold text-slate-800 flex-1 mr-2">{item.area}</Text>
                        <View className={`px-2 py-0.5 rounded-full border ${badge.bg} ${badge.border}`}>
                          <Text className={`text-[9px] font-bold ${badge.text}`}>{item.severity}</Text>
                        </View>
                      </View>
                      <View className="bg-emerald-50/50 p-2 rounded-lg border border-emerald-100 mb-2">
                        <Text className="text-[9px] font-bold text-emerald-700 mb-1">What Is Checked</Text>
                        <Text className="text-[11px] text-slate-600">{item.what_is_covered}</Text>
                      </View>
                      <View className="bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                        <Text className="text-[9px] font-bold text-amber-700 mb-1">Remaining Gap</Text>
                        <Text className="text-[11px] text-slate-600">{item.what_is_missing}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'strengths' && (
          <View>
            <Text className="font-bold text-sm text-slate-800 mb-3">Compliant Areas</Text>
            {done_right.length === 0 ? (
              <View className="items-center py-10">
                <AlertTriangle size={32} color="#f59e0b" />
                <Text className="text-xs font-semibold text-slate-600 mt-2">No Compliant Areas Found</Text>
              </View>
            ) : (
              done_right.map((item, idx) => (
                <View key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-3 flex-row overflow-hidden">
                  <View className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" />
                  <View className="flex-1 ml-1">
                    <Text className="text-xs font-bold text-slate-800 mb-1">{item.area}</Text>
                    <Text className="text-[11px] text-slate-500">{item.detail}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'recommendations' && (
          <View>
            <Text className="font-bold text-sm text-slate-800 mb-3">Actionable Recommendations</Text>
            {recommendations.length === 0 ? (
              <View className="items-center py-10">
                <Info size={32} color="#cbd5e1" />
                <Text className="text-xs font-semibold text-slate-600 mt-2">No recommendations generated.</Text>
              </View>
            ) : (
              recommendations.map((item, idx) => {
                const badge = getSeverityBadge(item.priority);
                return (
                  <View key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-3">
                    <View className="flex-row justify-between items-start mb-2">
                      <Text className="text-xs font-bold text-slate-800 flex-1 mr-2">{item.recommendation}</Text>
                      <View className={`px-2 py-0.5 rounded-full border ${badge.bg} ${badge.border}`}>
                        <Text className={`text-[9px] font-bold ${badge.text}`}>{item.priority}</Text>
                      </View>
                    </View>
                    <Text className="text-[11px] text-slate-500">Rationale: {item.rationale}</Text>
                  </View>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'strategy' && (
          <View>
            <Text className="font-bold text-sm text-slate-800 mb-3">Implementation Roadmap</Text>
            {implementation_strategy.length === 0 ? (
              <View className="items-center py-10">
                <Info size={32} color="#cbd5e1" />
                <Text className="text-xs font-semibold text-slate-600 mt-2">No roadmap data provided.</Text>
              </View>
            ) : (
              implementation_strategy.map((item, idx) => (
                <View key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-3 flex-row overflow-hidden">
                  <View className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500" />
                  <View className="flex-1 ml-1">
                    <Text className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider mb-1">{item.phase}</Text>
                    <Text className="text-xs font-bold text-slate-800 mb-1">{item.action}</Text>
                    <Text className="text-[11px] text-slate-500 mb-2">Outcome: {item.expected_outcome}</Text>
                    {item.owner ? (
                      <View className="flex-row items-center gap-1">
                        <User size={10} color="#64748b" />
                        <Text className="text-[10px] text-slate-500">Owner: {item.owner}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        )}
        </ScrollView>
      </View>

      {/* Version History & Compare Block - Always visible below content */}
      <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden p-4 mb-2" style={{ elevation: 2, shadowColor: '#94a3b8', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 }}>
        <AuditIntelligenceVersion
          versions={versions}
          selectedVersion={selectedVersion}
          onSelectVersion={(v) => loadVersionAnalysis && selectedDepartment && loadVersionAnalysis(selectedDepartment, v)}
          currentStatus={currentStatus}
          hashMatch={hashMatch}
          onCompare={performVersionComparison || (async () => ({}))}
        />
      </View>
    </ScrollView>
  );
}
