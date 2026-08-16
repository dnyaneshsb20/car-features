import React, { useState, useEffect, useCallback } from "react";
import { View, Text, FlatList, ActivityIndicator, TouchableOpacity, Linking, TextInput } from "react-native";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/card";
import { apiService } from "../../services/api";
import { useDebounce } from 'use-debounce';
import type { RiskEvent, OpportunityEvent } from "../../types/types";
import { ExternalLink, TrendingDown, TrendingUp } from "lucide-react-native";

interface EventsPanelProps {
  dateFrom?: string;
  dateTo?: string;
  riskSeverities?: string[];
  onToggleRiskSeverity?: (sev: any, isCtrlClick?: boolean) => void;
  opportunitySeverities?: string[];
  onToggleOpportunitySeverity?: (sev: any, isCtrlClick?: boolean) => void;
}

const mapToEvent = (item: any, intelType: 'risk' | 'opportunity'): any => ({
  id: `${intelType}-${item.news_id}`,
  title: item.news_title || '',
  description: item.news_summary || '',
  categories: item.categories || [],
  severity: item.severity?.toLowerCase() || '',
  potential: item.severity?.toLowerCase() || '',
  timestamp: item.published_date || '',
  source: item.primary_source?.source_name || 'Unknown',
  location: '',
  newsUrl: item.news_url || '',
  primarySource: item.primary_source || null,
  otherSources: item.other_sources || [],
  suggestions: item.suggestions || [],
  kpisImpacted: item.kpis?.map((kpi: any) => kpi.kpi_name) || [],
  qna: item.qna || [],
  competitors: item.competitors || [],
  suppliers: item.suppliers || [],
});

const EventsPanel: React.FC<EventsPanelProps> = ({ 
  dateFrom,
  dateTo,
  riskSeverities = [],
  opportunitySeverities = [],
}) => {
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [opportunityEvents, setOpportunityEvents] = useState<OpportunityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'risk' | 'opportunity'>('risk');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch] = useDebounce(searchInput, 300);

  const fetchNews = useCallback(async (isLoadMore = false) => {
    if (!dateFrom || !dateTo) return;
    
    if (isLoadMore) setIsLoadingMore(true);
    else setIsLoading(true);

    try {
      const currentOffset = isLoadMore ? offset : 0;
      const limit = 20;

      const response = await apiService.getNewsFeed({
        start_date: dateFrom,
        end_date: dateTo,
        intel_type: activeTab,
        limit,
        offset: currentOffset,
        keyword: debouncedSearch || undefined,
        severity: activeTab === 'risk' ? riskSeverities : opportunitySeverities
      });

      const newData = response[activeTab]?.data || [];
      const mappedData = newData.map((item: any) => mapToEvent(item, activeTab));

      if (isLoadMore) {
        if (activeTab === 'risk') setRiskEvents(prev => [...prev, ...mappedData]);
        else setOpportunityEvents(prev => [...prev, ...mappedData]);
        setOffset(prev => prev + limit);
      } else {
        if (activeTab === 'risk') setRiskEvents(mappedData);
        else setOpportunityEvents(mappedData);
        setOffset(limit);
      }
      
      setHasMore(newData.length === limit);
    } catch (error) {
      console.error('Failed to load news', error);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, [dateFrom, dateTo, activeTab, debouncedSearch, riskSeverities, opportunitySeverities, offset]);

  useEffect(() => {
    fetchNews(false);
  }, [dateFrom, dateTo, activeTab, debouncedSearch, riskSeverities, opportunitySeverities]);

  const handleLoadMore = () => {
    if (hasMore && !isLoading && !isLoadingMore) {
      fetchNews(true);
    }
  };

  const getSeverityColor = (severity: string, isRisk: boolean) => {
    if (isRisk) {
      switch (severity) {
        case 'critical': return 'bg-[#820401] text-white';
        case 'high': return 'bg-[#DE542C] text-white';
        case 'medium': return 'bg-[#EE9A2A] text-white';
        case 'low': return 'bg-[#E7E34E] text-black';
        default: return 'bg-gray-200 text-gray-800';
      }
    } else {
      switch (severity) {
        case 'outstanding': return 'bg-[#005000] text-white';
        case 'excellent': return 'bg-[#007601] text-white';
        case 'good': return 'bg-[#00a000] text-white';
        case 'fair': return 'bg-[#a6f601] text-black';
        default: return 'bg-gray-200 text-gray-800';
      }
    }
  };

  const renderEvent = ({ item }: { item: RiskEvent | OpportunityEvent }) => {
    const isRisk = activeTab === 'risk';
    const itemSeverity = isRisk ? (item as RiskEvent).severity : (item as OpportunityEvent).potential;
    const severityStr = itemSeverity || '';
    const severityColor = getSeverityColor(severityStr, isRisk);

    return (
      <Card className="mb-3 mx-2">
        <CardContent className="p-4">
          <View className="flex-row justify-between items-start mb-2">
            <View className={`px-2 py-1 rounded text-xs font-bold uppercase ${severityColor}`}>
              <Text className={severityColor.includes('text-white') ? 'text-white font-bold text-xs' : 'text-black font-bold text-xs'}>
                {severityStr}
              </Text>
            </View>
            <Text className="text-xs text-gray-500">{item.timestamp ? new Date(item.timestamp).toLocaleDateString() : ''}</Text>
          </View>
          <Text className="text-sm font-bold text-gray-900 mb-2">{item.title}</Text>
          <Text className="text-xs text-gray-600 mb-3" numberOfLines={3}>{item.description}</Text>
          <View className="flex-row justify-between items-center mt-2">
            <Text className="text-xs text-blue-600 font-medium">{item.source}</Text>
            {item.newsUrl ? (
              <TouchableOpacity onPress={() => Linking.openURL(item.newsUrl!)} className="flex-row items-center bg-gray-100 px-2 py-1 rounded">
                <Text className="text-xs text-gray-700 mr-1">Read</Text>
                <ExternalLink size={12} color="#374151" />
              </TouchableOpacity>
            ) : null}
          </View>
        </CardContent>
      </Card>
    );
  };

  return (
    <Card className="mb-6 h-[600px] flex-1 flex-col overflow-hidden">
      <CardHeader className="pb-2 bg-white">
        <CardTitle>Events Feed</CardTitle>
        <CardDescription>Real-time updates on risks and opportunities</CardDescription>
      </CardHeader>
      
      {/* Tabs */}
      <View className="flex-row border-b border-t border-gray-200 bg-gray-50">
        <TouchableOpacity 
          className={`flex-1 py-3 flex-row items-center justify-center border-b-2 ${activeTab === 'risk' ? 'border-red-600' : 'border-transparent'}`}
          onPress={() => setActiveTab('risk')}
        >
          <TrendingDown size={16} color={activeTab === 'risk' ? '#dc2626' : '#6b7280'} />
          <Text className={`ml-2 font-semibold ${activeTab === 'risk' ? 'text-red-600' : 'text-gray-500'}`}>Risk Events</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          className={`flex-1 py-3 flex-row items-center justify-center border-b-2 ${activeTab === 'opportunity' ? 'border-emerald-600' : 'border-transparent'}`}
          onPress={() => setActiveTab('opportunity')}
        >
          <TrendingUp size={16} color={activeTab === 'opportunity' ? '#059669' : '#6b7280'} />
          <Text className={`ml-2 font-semibold ${activeTab === 'opportunity' ? 'text-emerald-600' : 'text-gray-500'}`}>Opportunities</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View className="p-3 bg-white border-b border-gray-200">
        <TextInput 
          className="bg-gray-100 rounded-lg px-4 py-2 text-sm text-gray-800"
          placeholder={`Search ${activeTab} events...`}
          value={searchInput}
          onChangeText={setSearchInput}
        />
      </View>

      {/* List */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center py-10">
          <ActivityIndicator size="large" color={activeTab === 'risk' ? '#dc2626' : '#059669'} />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'risk' ? riskEvents : opportunityEvents}
          keyExtractor={(item) => item.id}
          renderItem={renderEvent}
          contentContainerStyle={{ paddingVertical: 12, paddingRight: 4 }}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={true}
          indicatorStyle="black"
          nestedScrollEnabled={true}
          ListFooterComponent={isLoadingMore ? <ActivityIndicator size="small" color="#6b7280" className="my-4" /> : null}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-10">
              <Text className="text-gray-500">No events found.</Text>
            </View>
          }
        />
      )}
    </Card>
  );
};

export default EventsPanel;
