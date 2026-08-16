import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/card";
import { apiService } from "../../services/api";
import type { CountAndScoreResponse } from "../../types/types";
import Svg, { Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming, Easing } from 'react-native-reanimated';

// Animated Circle Component
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface MetricsCardsProps {
  onRiskBarClick?: (severity: 'critical' | 'high' | 'medium' | 'low', isCtrlClick?: boolean) => void;
  onOpportunityBarClick?: (severity: 'outstanding' | 'excellent' | 'good' | 'fair', isCtrlClick?: boolean) => void;
  activeRiskSeverities?: Array<'critical' | 'high' | 'medium' | 'low'>;
  activeOpportunitySeverities?: Array<'outstanding' | 'excellent' | 'good' | 'fair'>;
  dateFrom?: string;
  dateTo?: string;
}

const MetricsCards: React.FC<MetricsCardsProps> = ({
  onRiskBarClick,
  onOpportunityBarClick,
  activeRiskSeverities = ['critical', 'high', 'medium', 'low'],
  activeOpportunitySeverities = ['outstanding', 'excellent', 'good', 'fair'],
  dateFrom,
  dateTo,
}) => {
  const [metricsData, setMetricsData] = useState<CountAndScoreResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Values state
  const [riskCounts, setRiskCounts] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [opportunityCounts, setOpportunityCounts] = useState({ outstanding: 0, excellent: 0, good: 0, fair: 0 });
  const [riskScores, setRiskScores] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [opportunityScores, setOpportunityScores] = useState({ outstanding: 0, excellent: 0, good: 0, fair: 0 });

  // Fetch metrics data from API
  useEffect(() => {
    const fetchMetrics = async () => {
      if (!dateFrom || !dateTo) return;
      setIsLoading(true);
      setError(null);
      try {
        const data = await apiService.getBarSummary({
          start_date: dateFrom,
          end_date: dateTo,
        });       
        setMetricsData(data);
      } catch (err) {
        setError('Failed to load metrics data');
      } finally {
        setIsLoading(false);
      }
    };
    fetchMetrics();
  }, [dateFrom, dateTo]);

  // Map API response to local state
  useEffect(() => {
    if (!metricsData) return;

    const riskMap: Record<string, { count: number; score: number }> = {
      critical: { count: 0, score: 0 }, high: { count: 0, score: 0 },
      medium: { count: 0, score: 0 }, low: { count: 0, score: 0 },
    };
    const opportunityMap: Record<string, { count: number; score: number }> = {
      outstanding: { count: 0, score: 0 }, excellent: { count: 0, score: 0 },
      good: { count: 0, score: 0 }, fair: { count: 0, score: 0 },
    };

    metricsData.risk.counts.forEach((item) => {
      const key = item.severity.toLowerCase();
      if (key in riskMap) riskMap[key] = { count: item.news_count, score: item.avg_score };
    });

    metricsData.opportunity.counts.forEach((item) => {
      const key = item.severity.toLowerCase();
      if (key in opportunityMap) opportunityMap[key] = { count: item.news_count, score: item.avg_score };
    });

    setRiskCounts({
      critical: riskMap.critical.count, high: riskMap.high.count,
      medium: riskMap.medium.count, low: riskMap.low.count,
    });
    setOpportunityCounts({
      outstanding: opportunityMap.outstanding.count, excellent: opportunityMap.excellent.count,
      good: opportunityMap.good.count, fair: opportunityMap.fair.count,
    });
    setRiskScores({
      critical: riskMap.critical.score, high: riskMap.high.score,
      medium: riskMap.medium.score, low: riskMap.low.score,
    });
    setOpportunityScores({
      outstanding: opportunityMap.outstanding.score, excellent: opportunityMap.excellent.score,
      good: opportunityMap.good.score, fair: opportunityMap.fair.score,
    });
  }, [metricsData]);

  const calculateRiskScore = (): number => {
    if (!metricsData || activeRiskSeverities.length === 0) return metricsData?.risk.risk_avg_score || 0;
    const selectedData = activeRiskSeverities.map(severity => ({ count: riskCounts[severity], score: riskScores[severity] }));
    const totalCount = selectedData.reduce((sum, item) => sum + item.count, 0);
    if (totalCount === 0) return 0;
    return Math.round(selectedData.reduce((sum, item) => sum + (item.count * item.score), 0) / totalCount);
  };

  const calculateOpportunityScore = (): number => {
    if (!metricsData || activeOpportunitySeverities.length === 0) return metricsData?.opportunity.opportunity_avg_score || 0;
    const selectedData = activeOpportunitySeverities.map(severity => ({ count: opportunityCounts[severity], score: opportunityScores[severity] }));
    const totalCount = selectedData.reduce((sum, item) => sum + item.count, 0);
    if (totalCount === 0) return 0;
    return Math.round(selectedData.reduce((sum, item) => sum + (item.count * item.score), 0) / totalCount);
  };

  const riskScore = calculateRiskScore();
  const opportunityScore = calculateOpportunityScore();

  const maxRiskValue = Math.max(...Object.values(riskCounts), 1);
  const maxOpportunityValue = Math.max(...Object.values(opportunityCounts), 1);

  const BarChart: React.FC<{
    data: { label: string; value: number; color: string; key: string }[];
    maxValue: number;
    onBarClick?: (key: string, isCtrlClick: boolean) => void;
    activeKeys?: string[];
    xAxisLabel?: string;
  }> = ({ data, maxValue, onBarClick, activeKeys = [], xAxisLabel }) => {
    const chartHeight = 80;
    const showAllBars = activeKeys.length === 0;

    return (
      <View className="flex-1 flex-col mt-4">
        <View className="flex-row items-end justify-around h-32 px-1">
          {data.map((item, index) => {
            const barHeight = (item.value / maxValue) * chartHeight;
            const isActive = showAllBars || activeKeys.includes(item.key);

            return (
              <TouchableOpacity
                key={index}
                className="flex-col items-center flex-1 max-w-[40px] h-full justify-end"
                onPress={() => onBarClick && onBarClick(item.key, false)}
                onLongPress={() => onBarClick && onBarClick(item.key, true)}
                activeOpacity={0.7}
              >
                <Text className={`text-xs font-bold mb-1 ${isActive ? (showAllBars ? 'text-gray-400' : 'text-gray-700') : 'text-gray-400'}`}>
                  {item.value}
                </Text>
                
                <View className="w-full flex-row items-end justify-center" style={{ height: chartHeight }}>
                  <View
                    className="w-8 rounded-t-sm"
                    style={{
                      height: Math.max(barHeight, item.value > 0 ? 4 : 0),
                      backgroundColor: item.color,
                      opacity: showAllBars ? 0.6 : (isActive ? 1 : 0.4),
                      transform: [{ scale: isActive && !showAllBars ? 1.05 : 1 }]
                    }}
                  />
                </View>

                <Text className={`text-[10px] text-center mt-1 font-medium ${isActive ? (showAllBars ? 'text-gray-400' : 'text-gray-800') : 'text-gray-400'}`}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {xAxisLabel && (
          <Text className="text-center mt-2 text-[10px] font-semibold text-gray-500">{xAxisLabel}</Text>
        )}
      </View>
    );
  };

  const CircularProgress = ({ score, color }: { score: number, color: string }) => {
    const radius = 40;
    const strokeWidth = 8;
    const circumference = 2 * Math.PI * radius;
    
    // Animate strokeDashoffset
    const animatedProps = useAnimatedProps(() => {
      const strokeDashoffset = withTiming(circumference * (1 - score / 100), { 
        duration: 1000, 
        easing: Easing.out(Easing.cubic) 
      });
      return { strokeDashoffset };
    }, [score, circumference]);

    return (
      <View className="items-center justify-center relative w-24 h-24">
        <Svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx="50"
            cy="50"
            r={radius}
            stroke="#e5e7eb"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <AnimatedCircle
            cx="50"
            cy="50"
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            animatedProps={animatedProps}
            strokeLinecap="round"
          />
        </Svg>
        <View className="absolute inset-0 items-center justify-center">
          <Text className="text-xl font-bold text-gray-800">{score}</Text>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View className="flex-col gap-4 mb-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="items-center justify-center h-48">
              <ActivityIndicator size="large" color="#3b82f6" />
            </CardContent>
          </Card>
        ))}
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-col gap-4 mb-4">
        <Card className="border-red-200">
          <CardContent className="items-center justify-center h-48">
            <Text className="text-red-600 font-semibold">Error loading metrics</Text>
            <Text className="text-red-500 text-sm mt-1">{error}</Text>
          </CardContent>
        </Card>
      </View>
    );
  }

  const getRiskColor = (s: number) => {
    if (s >= 75) return '#820401';
    if (s >= 50) return '#DE542C';
    if (s >= 25) return '#EE9A2A';
    return '#E7E34E';
  };

  return (
    <View className="flex-col gap-4 mb-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Current Risks</CardTitle>
        </CardHeader>
        <CardContent>
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-4">
              <BarChart
                data={[
                  { label: '85-100', value: riskCounts.critical, color: '#820401', key: 'critical' },
                  { label: '82-85', value: riskCounts.high, color: '#DE542C', key: 'high' },
                  { label: '78-82', value: riskCounts.medium, color: '#EE9A2A', key: 'medium' },
                  { label: '0-78', value: riskCounts.low, color: '#E7E34E', key: 'low' },
                ]}
                maxValue={maxRiskValue}
                onBarClick={(key, isCtrlClick) => onRiskBarClick?.(key as any, isCtrlClick)}
                activeKeys={activeRiskSeverities}
                xAxisLabel="Risk Score"
              />
            </View>
            <View className="items-center">
              <CircularProgress score={riskScore} color={getRiskColor(riskScore)} />
              <Text className="text-[10px] text-center text-gray-500 font-medium mt-1 w-20">Average Impact Score</Text>
            </View>
          </View>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Trending Opportunities</CardTitle>
        </CardHeader>
        <CardContent>
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-4">
              <BarChart
                data={[
                  { label: '78-100', value: opportunityCounts.outstanding, color: '#005000', key: 'outstanding' },
                  { label: '75-78', value: opportunityCounts.excellent, color: '#007601', key: 'excellent' },
                  { label: '68-75', value: opportunityCounts.good, color: '#00a000', key: 'good' },
                  { label: '0-68', value: opportunityCounts.fair, color: '#a6f601', key: 'fair' },
                ]}
                maxValue={maxOpportunityValue}
                onBarClick={(key, isCtrlClick) => onOpportunityBarClick?.(key as any, isCtrlClick)}
                activeKeys={activeOpportunitySeverities}
                xAxisLabel="Opportunity Score"
              />
            </View>
            <View className="items-center">
              <CircularProgress score={opportunityScore} color="#059669" />
              <Text className="text-[10px] text-center text-gray-500 font-medium mt-1 w-20">Average Benefit Score</Text>
            </View>
          </View>
        </CardContent>
      </Card>
    </View>
  );
};

export default MetricsCards;
