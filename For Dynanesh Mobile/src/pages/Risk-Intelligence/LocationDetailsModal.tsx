import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity } from 'react-native';
import { Clock, MessageCircle, Info, Zap, MapPin, X } from 'lucide-react-native';
import { mockRiskEvents, mockOpportunityEvents } from '../../data/heat-map-data';
import type { OpportunityEvent, RiskEvent } from '../../types/types';
import { Badge } from '../../components/badge';
import { Button } from '../../components/button';
import ChatbotModal from '../../components/ChatbotModal';

interface LocationDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  locationData: {
    name: string;
    coordinates: [number, number];
    newsCount: number;
    avgScore: number;
    type: 'country' | 'state' | 'city';
  } | null;
  mode: 'risk' | 'opportunity';
}

type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';
type OpportunitySeverity = 'fair' | 'good' | 'excellent' | 'outstanding';

const LocationDetailsModal: React.FC<LocationDetailsModalProps> = ({
  isOpen, onClose, locationData, mode,
}) => {
  const isRiskMode = mode === 'risk';
  const [riskSeverities, setRiskSeverities] = useState<RiskSeverity[]>(['critical', 'high', 'medium', 'low']);
  const [opportunitySeverities, setOpportunitySeverities] = useState<OpportunitySeverity[]>(['outstanding', 'excellent', 'good', 'fair']);
  const [chatContext, setChatContext] = useState<any>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const locationNews = useMemo(() => {
    if (!locationData) return [];
    const allEvents = isRiskMode ? mockRiskEvents : mockOpportunityEvents;
    return allEvents.filter((event: any) =>
      event.location === locationData.name ||
      event.location === 'Global' ||
      (locationData.type === 'country' && event.location.includes(locationData.name))
    );
  }, [locationData?.name, mode, isRiskMode]);

  const { riskSeveritiesAvailable, opportunitySeveritiesAvailable } = useMemo(() => {
    const risk = { critical: 0, high: 0, medium: 0, low: 0 };
    const opp = { outstanding: 0, excellent: 0, good: 0, fair: 0 };
    locationNews.forEach((n:any) => {
      if (isRiskMode && 'severity' in n) risk[n.severity as RiskSeverity]++;
      else if (!isRiskMode && 'potential' in n) opp[n.potential as OpportunitySeverity]++;
    });
    return { riskSeveritiesAvailable: risk, opportunitySeveritiesAvailable: opp };
  }, [locationNews, isRiskMode]);

  const sortedData = useMemo(() => {
    const filtered = locationNews.filter((item:any) => {
      if (isRiskMode && 'severity' in item) return riskSeverities.length === 0 || riskSeverities.includes(item.severity);
      else if (!isRiskMode && 'potential' in item) return opportunitySeverities.length === 0 || opportunitySeverities.includes(item.potential);
      return false;
    });

    const getSeverityOrder = (severity: string): number => {
      if (!isRiskMode) {
        const order: any = { outstanding: 0, excellent: 1, good: 2, fair: 3 };
        return order[severity] ?? 4;
      }
      const order: any = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[severity] ?? 4;
    };

    return [...filtered].sort((a, b) => {
      const severityA = isRiskMode && 'severity' in a ? a.severity : !isRiskMode && 'potential' in a ? a.potential : '';
      const severityB = isRiskMode && 'severity' in b ? b.severity : !isRiskMode && 'potential' in b ? b.potential : '';
      const severityDiff = getSeverityOrder(severityA) - getSeverityOrder(severityB);
      if (severityDiff !== 0) return severityDiff;
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [locationNews, isRiskMode, riskSeverities, opportunitySeverities]);

  const toggleRiskSeverity = useCallback((sev: RiskSeverity) => {
    setRiskSeverities(prev => prev.includes(sev) ? prev.filter(s => s !== sev) : [...prev, sev]);
  }, []);

  const toggleOpportunitySeverity = useCallback((sev: OpportunitySeverity) => {
    setOpportunitySeverities(prev => prev.includes(sev) ? prev.filter(s => s !== sev) : [...prev, sev]);
  }, []);

  const handleAskAI = useCallback((item: RiskEvent | OpportunityEvent) => {
    setChatContext({
      type: 'news', company: locationData?.name || '', category: 'category' in item ? (item as any).category : '',
      newsTitle: item.title, newsDescription: item.description, newsSource: item.source,
      sentiment: isRiskMode ? 'negative' : 'positive', impact: isRiskMode ? 'high' : 'positive',
    });
    setIsChatOpen(true);
  }, [locationData?.name, isRiskMode]);

  const getSeverityBadgeColor = useCallback((severity: string): string => {
    if (!isRiskMode) {
      const colors: any = { outstanding: 'bg-[#005000]', excellent: 'bg-[#007601]', good: 'bg-[#00a000]', fair: 'bg-[#a6f601]' };
      return colors[severity] || '';
    }
    const colors: any = { critical: 'bg-[#820401]', high: 'bg-[#DE542C]', medium: 'bg-[#EE9A2A]', low: 'bg-[#E7E34E]' };
    return colors[severity] || '';
  }, [isRiskMode]);

  const getTimeAgo = (timestamp: string) => {
    const diffInHours = Math.floor((new Date().getTime() - new Date(timestamp).getTime()) / (1000 * 60 * 60));
    if (diffInHours < 1) return "Just now";
    if (diffInHours < 24) return `${diffInHours}h ago`;
    return `${Math.floor(diffInHours / 24)}d ago`;
  };

  if (!locationData) return null;

  return (
    <>
      <Modal visible={isOpen} transparent animationType="slide">
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white h-5/6 rounded-t-2xl">
            <View className="p-4 border-b border-gray-200 bg-gray-50 rounded-t-2xl flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <MapPin color="#2563eb" size={20} />
                <Text className="text-xl font-bold text-gray-900">{locationData.name}</Text>
              </View>
              <TouchableOpacity onPress={onClose}><X color="#6b7280" size={24} /></TouchableOpacity>
            </View>

            <View className="p-4 border-b border-gray-100 flex-row flex-wrap gap-2">
              <Text className="text-xs text-gray-500 w-full mb-1">
                {isRiskMode ? 'Severity Filter:' : 'Opportunity Filter:'}
              </Text>
              {isRiskMode ? (
                (['critical', 'high', 'medium', 'low'] as const).map(sev => {
                  if (riskSeveritiesAvailable[sev] === 0) return null;
                  const isSelected = riskSeverities.includes(sev);
                  const colors: any = { critical: '#820401', high: '#DE542C', medium: '#EE9A2A', low: '#E7E34E' };
                  return (
                    <TouchableOpacity key={sev} onPress={() => toggleRiskSeverity(sev)}
                      style={{ backgroundColor: isSelected ? colors[sev] : 'transparent', borderColor: colors[sev], borderWidth: 1 }}
                      className="px-3 py-1 rounded-full"
                    >
                      <Text style={{ color: isSelected ? '#fff' : colors[sev] }} className="text-xs">
                        {sev.charAt(0).toUpperCase() + sev.slice(1)} ({riskSeveritiesAvailable[sev]})
                      </Text>
                    </TouchableOpacity>
                  )
                })
              ) : (
                (['outstanding', 'excellent', 'good', 'fair'] as const).map(sev => {
                  if (opportunitySeveritiesAvailable[sev] === 0) return null;
                  const isSelected = opportunitySeverities.includes(sev);
                  const colors: any = { outstanding: '#005000', excellent: '#007601', good: '#00a000', fair: '#a6f601' };
                  return (
                    <TouchableOpacity key={sev} onPress={() => toggleOpportunitySeverity(sev)}
                      style={{ backgroundColor: isSelected ? colors[sev] : 'transparent', borderColor: colors[sev], borderWidth: 1 }}
                      className="px-3 py-1 rounded-full"
                    >
                      <Text style={{ color: isSelected ? (sev === 'fair' ? '#000' : '#fff') : colors[sev] }} className="text-xs">
                        {sev.charAt(0).toUpperCase() + sev.slice(1)} ({opportunitySeveritiesAvailable[sev]})
                      </Text>
                    </TouchableOpacity>
                  )
                })
              )}
            </View>

            <ScrollView className="p-4" contentContainerStyle={{ paddingBottom: 40 }}>
              {sortedData.length === 0 ? (
                <View className="items-center py-10">
                  <Text className="text-gray-500 font-medium">No {isRiskMode ? 'risks' : 'opportunities'} found for {locationData.name}</Text>
                </View>
              ) : (
                sortedData.map(item => {
                  const severity = isRiskMode && 'severity' in item ? item.severity : !isRiskMode && 'potential' in item ? item.potential : '';
                  return (
                    <View key={item.id} className="border border-gray-200 rounded-lg p-4 mb-4 bg-white shadow-sm">
                      <View className="flex-row items-start justify-between mb-2">
                        <Text className="font-semibold text-sm flex-1 text-gray-900">{item.title}</Text>
                        <View className={`ml-2 px-2 py-0.5 rounded ${getSeverityBadgeColor(severity)}`}>
                          <Text className="text-[10px] text-white font-bold">{severity.toUpperCase()}</Text>
                        </View>
                      </View>
                      <Text className="text-sm text-gray-500 mb-3" numberOfLines={3}>{item.description}</Text>
                      <View className="flex-row items-center justify-between mb-3">
                        <View className="flex-row gap-2">
                          <Badge variant="outline" className="text-xs">{(item as any).category}</Badge>
                        </View>
                        <View className="flex-row items-center gap-1">
                          <Clock color="#6b7280" size={12} />
                          <Text className="text-xs text-gray-500">{getTimeAgo(item.timestamp)}</Text>
                        </View>
                      </View>
                      <View className="flex-row items-center justify-between border-t border-gray-100 pt-3">
                        <Button onPress={() => handleAskAI(item)} className="bg-blue-600 h-8 px-3 rounded-full flex-row">
                          <MessageCircle color="#fff" size={14} />
                          <Text className="text-white text-xs ml-1 font-medium">Ask AI</Text>
                        </Button>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <ChatbotModal isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} context={chatContext} />
    </>
  );
};

export default LocationDetailsModal;
