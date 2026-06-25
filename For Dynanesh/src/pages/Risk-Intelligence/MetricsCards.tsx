import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/card";
import { Loader2 } from "lucide-react";
import type { CountAndScoreResponse } from "../../types/types";
import { apiService } from "../../services/api";

interface MetricsCardsProps {
  onRiskBarClick?: (severity: 'critical' | 'high' | 'medium' | 'low', isCtrlClick?: boolean) => void;
  onOpportunityBarClick?: (severity: 'outstanding' | 'excellent' | 'good' | 'fair', isCtrlClick?: boolean) => void;
  activeRiskSeverities?: Array<'critical' | 'high' | 'medium' | 'low'>;
  activeOpportunitySeverities?: Array<'outstanding' | 'excellent' | 'good' | 'fair'>;
  //activeSource: 'news' | 'research' | 'competitive' | 'supplychain';
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string;   // YYYY-MM-DD
}

const MetricsCards: React.FC<MetricsCardsProps> = ({
  onRiskBarClick,
  onOpportunityBarClick,
  activeRiskSeverities = ['critical', 'high', 'medium', 'low'],
  activeOpportunitySeverities = ['outstanding', 'excellent', 'good', 'fair'],
  //activeSource,
  dateFrom,
  dateTo,
}) => {
  const [metricsData, setMetricsData] = useState<CountAndScoreResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Animated values state
  const [animatedRiskCounts, setAnimatedRiskCounts] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [animatedOpportunityCounts, setAnimatedOpportunityCounts] = useState({ outstanding: 0, excellent: 0, good: 0, fair: 0 });
  const [animatedRiskScores, setAnimatedRiskScores] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [animatedOpportunityScores, setAnimatedOpportunityScores] = useState({ outstanding: 0, excellent: 0, good: 0, fair: 0 });

  // Fetch metrics data from API
  useEffect(() => {
    const fetchMetrics = async () => {
      // console.log('📊 MetricsCards dateFrom:', dateFrom, 'dateTo:', dateTo);

      if (!dateFrom || !dateTo) {
        console.log('⚠️ Skipping API call - missing dates');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        // console.log(`📊 Fetching metrics for: ${dateFrom} to ${dateTo} (source: ${activeSource})`);

        const data = await apiService.getBarSummary({
          start_date: dateFrom,
          end_date: dateTo,
        });       
        setMetricsData(data);
      } catch (err) {
        // console.error('❌ Error fetching metrics:', err);
        setError('Failed to load metrics data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMetrics();
  }, [dateFrom, dateTo, /*activeSource*/]);

  // Animate values when metrics data changes
  useEffect(() => {
    if (!metricsData) return;

    // Map API response to local state format
    const riskMap: Record<string, { count: number; score: number }> = {
      critical: { count: 0, score: 0 },
      high: { count: 0, score: 0 },
      medium: { count: 0, score: 0 },
      low: { count: 0, score: 0 },
    };

    const opportunityMap: Record<string, { count: number; score: number }> = {
      outstanding: { count: 0, score: 0 },
      excellent: { count: 0, score: 0 },
      good: { count: 0, score: 0 },
      fair: { count: 0, score: 0 },
    };

    metricsData.risk.counts.forEach((item) => {
      const key = item.severity.toLowerCase();
      if (key in riskMap) {
        riskMap[key] = { count: item.news_count, score: item.avg_score };
      }
    });

    metricsData.opportunity.counts.forEach((item) => {
      const key = item.severity.toLowerCase();
      if (key in opportunityMap) {
        opportunityMap[key] = { count: item.news_count, score: item.avg_score };
      }
    });

    const duration = 800;
    const steps = 60;
    const interval = duration / steps;
    let currentStep = 0;

    const startRiskCounts = { ...animatedRiskCounts };
    const startOpportunityCounts = { ...animatedOpportunityCounts };
    const startRiskScores = { ...animatedRiskScores };
    const startOpportunityScores = { ...animatedOpportunityScores };

    const targetRiskCounts = {
      critical: riskMap.critical.count,
      high: riskMap.high.count,
      medium: riskMap.medium.count,
      low: riskMap.low.count,
    };

    const targetOpportunityCounts = {
      outstanding: opportunityMap.outstanding.count,
      excellent: opportunityMap.excellent.count,
      good: opportunityMap.good.count,
      fair: opportunityMap.fair.count,
    };

    const targetRiskScores = {
      critical: riskMap.critical.score,
      high: riskMap.high.score,
      medium: riskMap.medium.score,
      low: riskMap.low.score,
    };

    const targetOpportunityScores = {
      outstanding: opportunityMap.outstanding.score,
      excellent: opportunityMap.excellent.score,
      good: opportunityMap.good.score,
      fair: opportunityMap.fair.score,
    };

    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const easeProgress = 1 - Math.pow(1 - progress, 3);

      setAnimatedRiskCounts({
        critical: Math.round(startRiskCounts.critical + (targetRiskCounts.critical - startRiskCounts.critical) * easeProgress),
        high: Math.round(startRiskCounts.high + (targetRiskCounts.high - startRiskCounts.high) * easeProgress),
        medium: Math.round(startRiskCounts.medium + (targetRiskCounts.medium - startRiskCounts.medium) * easeProgress),
        low: Math.round(startRiskCounts.low + (targetRiskCounts.low - startRiskCounts.low) * easeProgress),
      });

      setAnimatedOpportunityCounts({
        outstanding: Math.round(startOpportunityCounts.outstanding + (targetOpportunityCounts.outstanding - startOpportunityCounts.outstanding) * easeProgress),
        excellent: Math.round(startOpportunityCounts.excellent + (targetOpportunityCounts.excellent - startOpportunityCounts.excellent) * easeProgress),
        good: Math.round(startOpportunityCounts.good + (targetOpportunityCounts.good - startOpportunityCounts.good) * easeProgress),
        fair: Math.round(startOpportunityCounts.fair + (targetOpportunityCounts.fair - startOpportunityCounts.fair) * easeProgress),
      });

      setAnimatedRiskScores({
        critical: Math.round(startRiskScores.critical + (targetRiskScores.critical - startRiskScores.critical) * easeProgress),
        high: Math.round(startRiskScores.high + (targetRiskScores.high - startRiskScores.high) * easeProgress),
        medium: Math.round(startRiskScores.medium + (targetRiskScores.medium - startRiskScores.medium) * easeProgress),
        low: Math.round(startRiskScores.low + (targetRiskScores.low - startRiskScores.low) * easeProgress),
      });

      setAnimatedOpportunityScores({
        outstanding: Math.round(startOpportunityScores.outstanding + (targetOpportunityScores.outstanding - startOpportunityScores.outstanding) * easeProgress),
        excellent: Math.round(startOpportunityScores.excellent + (targetOpportunityScores.excellent - startOpportunityScores.excellent) * easeProgress),
        good: Math.round(startOpportunityScores.good + (targetOpportunityScores.good - startOpportunityScores.good) * easeProgress),
        fair: Math.round(startOpportunityScores.fair + (targetOpportunityScores.fair - startOpportunityScores.fair) * easeProgress),
      });

      if (currentStep >= steps) {
        clearInterval(timer);
        setAnimatedRiskCounts(targetRiskCounts);
        setAnimatedOpportunityCounts(targetOpportunityCounts);
        setAnimatedRiskScores(targetRiskScores);
        setAnimatedOpportunityScores(targetOpportunityScores);
      }
    }, interval);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metricsData]);

  // Calculate weighted average scores based on selected severities
  const calculateRiskScore = (): number => {
    if (!metricsData || activeRiskSeverities.length === 0) {
      return metricsData?.risk.risk_avg_score || 0;
    }

    const selectedData = activeRiskSeverities.map(severity => ({
      count: animatedRiskCounts[severity],
      score: animatedRiskScores[severity],
    }));

    const totalCount = selectedData.reduce((sum, item) => sum + item.count, 0);

    if (totalCount === 0) return 0;

    const weightedSum = selectedData.reduce((sum, item) => sum + (item.count * item.score), 0);
    return Math.round(weightedSum / totalCount);
  };

  const calculateOpportunityScore = (): number => {
    if (!metricsData || activeOpportunitySeverities.length === 0) {
      return metricsData?.opportunity.opportunity_avg_score || 0;
    }

    const selectedData = activeOpportunitySeverities.map(severity => ({
      count: animatedOpportunityCounts[severity],
      score: animatedOpportunityScores[severity],
    }));

    const totalCount = selectedData.reduce((sum, item) => sum + item.count, 0);

    if (totalCount === 0) return 0;

    const weightedSum = selectedData.reduce((sum, item) => sum + (item.count * item.score), 0);
    return Math.round(weightedSum / totalCount);
  };

  const riskScore = calculateRiskScore();
  const opportunityScore = calculateOpportunityScore();

  // Get max value for bar chart scaling
  const maxRiskValue = Math.max(...Object.values(animatedRiskCounts), 1);
  const maxOpportunityValue = Math.max(...Object.values(animatedOpportunityCounts), 1);

  // Bar chart component with Ctrl+Click support
  const BarChart: React.FC<{
    data: { label: string; value: number; color: string; key: string }[];
    maxValue: number;
    onBarClick?: (key: string, isCtrlClick: boolean) => void;
    activeKeys?: string[];
    xAxisLabel?: string; // ✅ NEW: X-axis label prop
  }> = ({ data, maxValue, onBarClick, activeKeys = [], xAxisLabel }) => {
    const chartHeight = 160;

    const handleBarClick = (key: string, event: React.MouseEvent) => {
      if (onBarClick) {
        const isCtrlClick = event.ctrlKey || event.metaKey;
        onBarClick(key, isCtrlClick);
      }
    };

    const showAllBars = activeKeys.length === 0;

    return (
      <div className="flex flex-col">
        <div className="flex items-end justify-around gap-3 px-4" style={{ height: '200px' }}>
          {data.map((item, index) => {
            const barHeight = (item.value / maxValue) * chartHeight;
            const isActive = showAllBars || activeKeys.includes(item.key);

          return (
            <div
              key={index}
              className="flex flex-col items-center flex-1 max-w-[65px]"
              onClick={(e) => handleBarClick(item.key, e)}
              style={{ cursor: onBarClick ? 'pointer' : 'default' }}
              title={onBarClick ? 'Click to select only this, Ctrl+Click to toggle' : ''}
            >
              {/* Value label on top */}
              <div
                className="text-sm font-bold mb-1 transition-all duration-300"
                style={{
                  minHeight: '20px',
                  color: isActive ? (showAllBars ? '#9ca3af' : '#374151') : '#9ca3af'
                }}
              >
                {item.value}
              </div>

              {/* Bar container with fixed height */}
              <div className="relative w-full flex items-end" style={{ height: `${chartHeight}px` }}>
                <div
                  className="w-full rounded-t-lg shadow-sm hover:shadow-md"
                  style={{
                    height: `${barHeight}px`,
                    backgroundColor: item.color,
                    minHeight: item.value > 0 ? '8px' : '0px',
                    transform: isActive && !showAllBars ? 'scale(1.05)' : 'scale(1)',
                    opacity: showAllBars ? 0.6 : (isActive ? 1 : 0.4),
                    boxShadow: isActive && !showAllBars ? '0 2px 4px rgba(0, 0, 0, 0.1)' : 'none',
                    transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
              </div>

                {/* Label below */}
                <div
                  className="text-xs font-medium text-center mt-2 leading-tight transition-all duration-300"
                  style={{
                    color: isActive ? (showAllBars ? '#9ca3af' : '#1f2937') : '#9ca3af',
                    fontWeight: isActive && !showAllBars ? 'bold' : 'medium'
                  }}
                >
                  {item.label}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* ✅ NEW: X-axis label */}
        {xAxisLabel && (
          <div className="text-center mt-2">
            <p className="text-xs font-semibold text-muted-foreground">{xAxisLabel}</p>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {[1, 2].map((i) => (
          <Card key={i} className="hover:shadow-lg transition-shadow">
            <CardContent className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {[1, 2].map((i) => (
          <Card key={i} className="hover:shadow-lg transition-shadow border-red-200">
            <CardContent className="flex items-center justify-center h-64">
              <div className="text-center text-red-600">
                <p className="font-semibold">Error loading metrics</p>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      {/* Current Risks Score Card */}
      <Card className="hover:shadow-lg transition-shadow">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Current Risks</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-6">
            <div className="flex-1">
              <BarChart
                data={[
                  { label: '85-100', value: animatedRiskCounts.critical, color: '#820401', key: 'critical' },
                  { label: '82-85', value: animatedRiskCounts.high, color: '#DE542C', key: 'high' },
                  { label: '78-82', value: animatedRiskCounts.medium, color: '#EE9A2A', key: 'medium' },
                  { label: '0-78', value: animatedRiskCounts.low, color: '#E7E34E', key: 'low' },
                ]}
                maxValue={maxRiskValue}
                onBarClick={(key, isCtrlClick) => onRiskBarClick?.(key as any, isCtrlClick)}
                activeKeys={activeRiskSeverities}
                xAxisLabel="Risk Score" // ✅ NEW: X-axis label
              />
            </div>

            {/* Right side - Circular Progress */}
            <div className="flex-shrink-0 flex flex-col items-center gap-2">
              <div className="relative w-32 h-32">
                <svg className="w-full h-full transform -rotate-90">
                  {/* Background circle */}
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    className="text-gray-200"
                  />
                  {/* Progress circle */}
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 56}`}
                    strokeDashoffset={`${2 * Math.PI * 56 * (1 - riskScore / 100)}`}
                    className={`transition-all duration-1000 ${riskScore >= 75 ? 'text-[#820401]' :
                        riskScore >= 50 ? 'text-[#DE542C]' :
                          riskScore >= 25 ? 'text-[#EE9A2A]' :
                            'text-[#E7E34E]'
                      }`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-3xl font-bold transition-all duration-300">{riskScore}</span>
                </div>
              </div>
              <p className="text-xs text-center text-muted-foreground font-medium">
                Average Impact Score
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Trending Opportunities Card */}
      <Card className="hover:shadow-lg transition-shadow">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Trending Opportunities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-6">
            <div className="flex-1">
              <BarChart
                data={[
                  { label: '78-100', value: animatedOpportunityCounts.outstanding, color: '#005000', key: 'outstanding' },
                  { label: '75-78', value: animatedOpportunityCounts.excellent, color: '#007601', key: 'excellent' },
                  { label: '68-75', value: animatedOpportunityCounts.good, color: '#00a000', key: 'good' },
                  { label: '0-68', value: animatedOpportunityCounts.fair, color: '#a6f601', key: 'fair' },
                ]}
                maxValue={maxOpportunityValue}
                onBarClick={(key, isCtrlClick) => onOpportunityBarClick?.(key as any, isCtrlClick)}
                activeKeys={activeOpportunitySeverities}
                xAxisLabel="Opportunity Score" // ✅ NEW: X-axis label
              />
            </div>

            {/* Right side - Circular Progress */}
            <div className="flex-shrink-0 flex flex-col items-center gap-2">
              <div className="relative w-32 h-32">
                <svg className="w-full h-full transform -rotate-90">
                  {/* Background circle */}
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    className="text-gray-200"
                  />
                  {/* Progress circle */}
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 56}`}
                    strokeDashoffset={`${2 * Math.PI * 56 * (1 - opportunityScore / 100)}`}
                    className="text-emerald-600 transition-all duration-1000"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-3xl font-bold transition-all duration-300">{opportunityScore}</span>
                </div>
              </div>
              <p className="text-xs text-center text-muted-foreground font-medium">
                Average Benefit Score
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MetricsCards;