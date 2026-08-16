import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Clock, GitCommit, Layers, AlertCircle, TrendingUp, TrendingDown, Activity, Minus } from 'lucide-react-native';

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
    <View className="flex-1">
      <View className="mb-4">
        <View className="flex-row items-center gap-1.5 mb-1">
          <Layers color="#2563eb" size={16} />
          <Text className="font-bold text-sm text-slate-800">Version Architecture</Text>
        </View>
        <Text className="text-[11px] text-slate-500">Revision timeline & diff analysis</Text>
      </View>

      {/* Sync Status Alert */}
      {currentStatus && (
        <View className={`p-4 rounded-xl border mb-4 ${hashMatch ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
          <View className="flex-row items-center gap-1.5 mb-2">
            <AlertCircle color={hashMatch ? '#059669' : '#d97706'} size={14} />
            <Text className={`text-[11px] font-bold ${hashMatch ? 'text-emerald-800' : 'text-amber-800'}`}>
              {hashMatch ? 'Baseline Synchronized' : 'Revision Available'}
            </Text>
          </View>
          <View className="flex-row justify-between mb-1">
            <Text className="text-[10px] font-bold text-slate-600">Version: v{currentStatus.latest_version || 'N/A'}</Text>
            <Text className="text-[10px] font-mono text-slate-600">Hash: {currentStatus.current_hash?.substring(0, 8) || 'N/A'}</Text>
          </View>
          {hashMatch === false && (
            <Text className="text-[10px] text-amber-700 font-medium mt-1">Data drift detected. Run a fresh AI analysis.</Text>
          )}
        </View>
      )}

      {/* Timeline Section */}
      <View className="mb-6">
        <Text className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Chronological Revision History</Text>
        
        {sortedVersions.length === 0 ? (
          <View className="items-center py-6 border border-dashed border-slate-200 rounded-xl">
            <Clock color="#cbd5e1" size={24} className="mb-2" />
            <Text className="text-xs text-slate-400 font-medium">No generated runs registered.</Text>
          </View>
        ) : (
          <View className="flex-col gap-2">
            {sortedVersions.map((version, idx) => {
              const isSelected = selectedVersion === version.version_number;
              const isLatest = idx === 0;
              const hash = version.baseline_hash || version.compliance_baseline_hash || '';

              return (
                <TouchableOpacity
                  key={version.version_number}
                  onPress={() => onSelectVersion(version.version_number)}
                  className={`p-3 rounded-xl border-l-4 ${
                    isSelected 
                      ? 'bg-blue-50 border-l-blue-500 border border-blue-200 shadow-sm' 
                      : 'bg-white border-l-slate-200 border border-slate-100'
                  }`}
                >
                  <View className="flex-row justify-between items-center mb-2">
                    <Text className={`text-xs font-bold ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                      Revision v{version.version_number}
                    </Text>
                    {isLatest && (
                      <View className="bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                        <Text className="text-[9px] font-bold text-indigo-700">LATEST</Text>
                      </View>
                    )}
                  </View>
                  <View className="flex-row items-center gap-1 mb-1">
                    <Clock color={isSelected ? '#60a5fa' : '#94a3b8'} size={12} />
                    <Text className={`text-[10px] ${isSelected ? 'text-blue-500' : 'text-slate-500'}`}>
                      {new Date(version.created_at).toLocaleString()}
                    </Text>
                  </View>
                  {hash ? (
                    <View className="flex-row items-center gap-1">
                      <GitCommit color={isSelected ? '#93c5fd' : '#cbd5e1'} size={12} />
                      <Text className={`text-[9px] font-mono ${isSelected ? 'text-blue-400' : 'text-slate-400'}`}>
                        SHA: {hash.substring(0, 8)}...
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* Comparison Panel */}
      {versions.length >= 2 && (
        <View className="border-t border-slate-100 pt-5">
          <Text className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">Revision Comparison</Text>
          
          <View className="flex-row gap-3 mb-4">
            <View className="flex-1">
              <Text className="text-[10px] font-bold text-slate-500 mb-1.5">Base version</Text>
              {/* Note: React Native Picker is not used here for simplicity. We use simple buttons to cycle versions */}
              <TouchableOpacity 
                className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg flex-row justify-between items-center"
                onPress={() => {
                  const currentIndex = versions.findIndex(v => v.version_number === selectedV1);
                  const nextIndex = (currentIndex + 1) % versions.length;
                  setSelectedV1(versions[nextIndex].version_number);
                }}
              >
                <Text className="text-xs font-bold text-slate-700">v{selectedV1}</Text>
                <Text className="text-[10px] text-slate-400">Tap to change</Text>
              </TouchableOpacity>
            </View>

            <View className="flex-1">
              <Text className="text-[10px] font-bold text-slate-500 mb-1.5">Compare version</Text>
              <TouchableOpacity 
                className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg flex-row justify-between items-center"
                onPress={() => {
                  const currentIndex = versions.findIndex(v => v.version_number === selectedV2);
                  const nextIndex = (currentIndex + 1) % versions.length;
                  setSelectedV2(versions[nextIndex].version_number);
                }}
              >
                <Text className="text-xs font-bold text-slate-700">v{selectedV2}</Text>
                <Text className="text-[10px] text-slate-400">Tap to change</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleRunComparison}
            disabled={comparing || selectedV1 === selectedV2}
            className={`flex-row justify-center items-center gap-2 py-3 rounded-xl mb-4 ${
              comparing || selectedV1 === selectedV2 ? 'bg-slate-300' : 'bg-slate-800'
            }`}
          >
            {comparing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : null}
            <Text className="text-white font-bold text-xs">
              {comparing ? 'Running Diff Analysis...' : 'Perform Diff Analysis'}
            </Text>
          </TouchableOpacity>

          {/* Comparison Result Display */}
          {comparison && comparison.comparison && (
            <View className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
              <View className="flex-row justify-between items-center border-b border-slate-200 pb-3 mb-3">
                <Text className="text-[11px] font-bold text-slate-600">Diff Result</Text>
                <Text className="text-[11px] font-mono font-bold text-slate-400">
                  v{comparison.comparison.version_1} → v{comparison.comparison.version_2}
                </Text>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 bg-white p-3 rounded-lg border border-slate-100">
                  <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Coverage Shift</Text>
                  <View className="flex-row items-center gap-1">
                    {comparison.comparison.coverage_change > 0 ? (
                      <>
                        <TrendingUp color="#059669" size={14} />
                        <Text className="text-xs font-bold text-emerald-600">+{comparison.comparison.coverage_change}%</Text>
                      </>
                    ) : comparison.comparison.coverage_change < 0 ? (
                      <>
                        <TrendingDown color="#e11d48" size={14} />
                        <Text className="text-xs font-bold text-rose-600">{comparison.comparison.coverage_change}%</Text>
                      </>
                    ) : (
                      <>
                        <Minus color="#64748b" size={14} />
                        <Text className="text-xs font-bold text-slate-500">No Change</Text>
                      </>
                    )}
                  </View>
                </View>

                <View className="flex-1 bg-white p-3 rounded-lg border border-slate-100">
                  <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Gaps Delta</Text>
                  <View className="flex-row items-center gap-1">
                    {comparison.comparison.gaps_change < 0 ? (
                      <>
                        <TrendingDown color="#059669" size={14} />
                        <Text className="text-xs font-bold text-emerald-600">{comparison.comparison.gaps_change} Gaps</Text>
                      </>
                    ) : comparison.comparison.gaps_change > 0 ? (
                      <>
                        <TrendingUp color="#e11d48" size={14} />
                        <Text className="text-xs font-bold text-rose-600">+{comparison.comparison.gaps_change} Gaps</Text>
                      </>
                    ) : (
                      <>
                        <Minus color="#64748b" size={14} />
                        <Text className="text-xs font-bold text-slate-500">No Change</Text>
                      </>
                    )}
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
