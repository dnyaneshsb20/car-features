import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/card';
import { apiService } from '../../services/api';

interface CategoryAnalyticsChartsProps {
  dateFrom?: string;
  dateTo?: string;
}

export default function CategoryAnalyticsCharts({ dateFrom, dateTo }: CategoryAnalyticsChartsProps) {
  const [apiData, setApiData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'risk' | 'opportunity'>('risk');

  const fetchTrends = useCallback(async () => {
    if (!dateFrom || !dateTo) return;

    setIsLoading(true);
    setError(null);

    try {
      const data = await apiService.getRiskTrends({
        start_date: dateFrom,
        end_date: dateTo,
      });
      setApiData(data);
    } catch (err) {
      setError('Failed to load trends data');
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchTrends();
  }, [fetchTrends]);

  const riskData = useMemo(() => {
    if (!apiData?.risk) return [];
    return Object.entries(apiData.risk)
      .filter(([_, data]: any) => data.avg_score !== 0)
      .map(([name, data]: any) => ({
        name,
        avgScore: Math.round(data.avg_score),
        eventCount: data.total_news_count,
        criticalCount: data.critical_or_excellent_count,
      }))
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [apiData]);

  const opportunityData = useMemo(() => {
    if (!apiData?.opportunity) return [];
    return Object.entries(apiData.opportunity)
      .filter(([_, data]: any) => data.avg_score !== 0)
      .map(([name, data]: any) => ({
        name,
        avgScore: Math.round(data.avg_score),
        eventCount: data.total_news_count,
        excellentCount: data.critical_or_excellent_count,
      }))
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [apiData]);

  const renderList = (data: any[], isRisk: boolean) => {
    if (data.length === 0) {
      return (
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-gray-500">No categories available</Text>
        </View>
      );
    }

    return (
      <ScrollView 
        className="space-y-3 mt-2 h-80" 
        showsVerticalScrollIndicator={true}
        nestedScrollEnabled={true}
        indicatorStyle="black"
      >
        {data.map((item, index) => {
          const scoreColor = isRisk 
            ? (item.avgScore >= 75 ? 'text-red-700' : item.avgScore >= 50 ? 'text-orange-600' : 'text-yellow-600')
            : (item.avgScore >= 75 ? 'text-emerald-800' : item.avgScore >= 50 ? 'text-emerald-600' : 'text-emerald-400');
            
          const barColor = isRisk 
            ? (item.avgScore >= 75 ? 'bg-red-700' : item.avgScore >= 50 ? 'bg-orange-600' : 'bg-yellow-500')
            : (item.avgScore >= 75 ? 'bg-emerald-800' : item.avgScore >= 50 ? 'bg-emerald-600' : 'bg-emerald-400');

          return (
            <View key={index} className="bg-gray-50 p-3 rounded-lg border border-gray-100">
              <View className="flex-row justify-between items-center mb-2">
                <Text className="font-semibold text-gray-800 flex-1 mr-2">{item.name}</Text>
                <Text className={`font-bold text-lg ${scoreColor}`}>{item.avgScore}</Text>
              </View>
              
              <View className="flex-row justify-between items-center mb-1">
                <Text className="text-xs text-gray-500">Avg {isRisk ? 'Risk' : 'Benefit'} Score</Text>
                <Text className="text-xs text-gray-500">{item.eventCount} Events</Text>
              </View>

              <View className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                <View className={`h-full ${barColor}`} style={{ width: `${item.avgScore}%` }} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    );
  };

  if (isLoading) {
    return (
      <Card className="mb-6 h-64">
        <CardContent className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#3b82f6" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="mb-6 h-64 border-red-200">
        <CardContent className="flex-1 items-center justify-center">
          <Text className="text-red-600 font-semibold mb-1">Error loading trends</Text>
          <Text className="text-red-500 text-sm">{error}</Text>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-2">
        <CardTitle>Category Trends Analytics</CardTitle>
        <CardDescription>
          Category distribution by average score and event frequency
        </CardDescription>
      </CardHeader>
      
      <View className="flex-row border-b border-gray-200 mt-2">
        <TouchableOpacity 
          className={`flex-1 py-2 items-center border-b-2 ${activeTab === 'risk' ? 'border-red-600' : 'border-transparent'}`}
          onPress={() => setActiveTab('risk')}
        >
          <Text className={`font-semibold ${activeTab === 'risk' ? 'text-red-600' : 'text-gray-500'}`}>Risk</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          className={`flex-1 py-2 items-center border-b-2 ${activeTab === 'opportunity' ? 'border-emerald-600' : 'border-transparent'}`}
          onPress={() => setActiveTab('opportunity')}
        >
          <Text className={`font-semibold ${activeTab === 'opportunity' ? 'text-emerald-600' : 'text-gray-500'}`}>Opportunity</Text>
        </TouchableOpacity>
      </View>

      <CardContent>
        {activeTab === 'risk' ? renderList(riskData, true) : renderList(opportunityData, false)}
      </CardContent>
    </Card>
  );
}
