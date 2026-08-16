import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { RefreshCw, BookOpen, AlertTriangle, CheckCircle, Clock, Search } from 'lucide-react-native';

export interface DepartmentInfo {
  name: string;
  scope: string;
  has_analysis: boolean;
  latest_version: number;
  status: string;
}

interface SidebarProps {
  departments: DepartmentInfo[];
  selectedDepartment: string | null;
  onSelectDepartment: (name: string) => void;
  onRefresh: () => void;
  loading: boolean;
}

export default function AuditIntelligenceSidebar({
  departments,
  selectedDepartment,
  onSelectDepartment,
  onRefresh,
  loading
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredDepartments = departments.filter((dept) =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (dept.scope && dept.scope.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <View className="flex-1 bg-white pt-10 pb-4">
      <View className="px-5 mb-6 flex-row justify-between items-center">
        <View>
          <Text className="text-xl font-extrabold text-gray-800">Audit</Text>
          <Text className="text-xl font-extrabold text-gray-800">Plans</Text>
          <View className="h-1 w-10 bg-blue-600 mt-2 rounded-full" />
        </View>
        <TouchableOpacity 
          onPress={onRefresh} 
          disabled={loading}
          className="p-2 bg-gray-50 rounded-lg border border-gray-200"
        >
          {loading ? (
            <ActivityIndicator size="small" color="#64748b" />
          ) : (
            <RefreshCw size={14} color="#64748b" />
          )}
        </TouchableOpacity>
      </View>

      <View className="px-3 py-2 bg-white mb-2">
        <View className="flex-row items-center bg-gray-50 rounded-lg px-3 py-2 border border-gray-200">
          <Search size={16} color="#9ca3af" />
          <TextInput
            className="flex-1 ml-2 text-sm text-gray-700 py-1"
            placeholder="Filter plans..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="px-3">
        {filteredDepartments.length === 0 ? (
          <View className="px-4 py-4 justify-center items-center flex-row">
            <BookOpen size={20} color="#cbd5e1" />
            <Text className="text-sm text-slate-400 ml-2">No plans found.</Text>
          </View>
        ) : (
          filteredDepartments.map((dept) => {
            const active = selectedDepartment === dept.name;
            const hasAnalysis = dept.has_analysis;

            let statusColorClass = '';
            let statusText = '';
            let StatusIcon = Clock;

            if (dept.status === 'analyzing') {
              statusColorClass = 'bg-amber-50 text-amber-700 border-amber-200';
              statusText = 'Analyzing';
              StatusIcon = Clock;
            } else if (!hasAnalysis) {
              statusColorClass = 'bg-rose-50 text-rose-700 border-rose-100';
              statusText = 'Needs AI Run';
              StatusIcon = AlertTriangle;
            } else {
              statusColorClass = 'bg-emerald-50 text-emerald-700 border-emerald-100';
              statusText = `v${dept.latest_version}`;
              StatusIcon = CheckCircle;
            }

            return (
              <TouchableOpacity
                key={dept.name}
                onPress={() => onSelectDepartment(dept.name)}
                className={`p-3 mb-2 rounded-xl border flex-col justify-between ${
                  active
                    ? 'bg-blue-600 border-blue-600 shadow-sm'
                    : 'bg-white border-slate-200'
                }`}
              >
                <View className="flex-row justify-between items-start mb-2">
                  <Text 
                    className={`font-semibold text-sm leading-tight flex-1 mr-2 ${active ? 'text-white' : 'text-slate-800'}`}
                    numberOfLines={2}
                  >
                    {dept.name}
                  </Text>
                </View>
                
                <View className="flex-row items-center justify-between mt-1">
                  <View 
                    className={`px-2 py-1 rounded-full border flex-row items-center gap-1 ${active ? 'border-blue-400' : statusColorClass}`}
                    style={active ? { backgroundColor: 'rgba(59, 130, 246, 0.3)' } : {}}
                  >
                    <StatusIcon size={12} color={active ? '#fff' : (dept.status === 'analyzing' ? '#b45309' : !hasAnalysis ? '#be123c' : '#047857')} />
                    <Text className={`text-[10px] font-bold ${active ? 'text-white' : (dept.status === 'analyzing' ? 'text-amber-700' : !hasAnalysis ? 'text-rose-700' : 'text-emerald-700')}`}>
                      {statusText}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
