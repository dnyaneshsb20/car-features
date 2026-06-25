import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Label,
  ZAxis,
  Tooltip,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/card';
import type { CategoryTrend, RiskTrendsResponse } from '../../types/types';
import { Loader2 } from 'lucide-react';
import { apiService } from '../../services/api';
import SubcategoryAnalyticsModal from './SubcategoryAnalyticsModal';

interface CategoryAnalyticsChartsProps {
  dateFrom?: string;
  dateTo?: string;
}

interface CategoryData {
  category: string;
  avgScore: number;
  eventCount: number;
  size: number;
  categoryData?: CategoryTrend;
}

const CategoryAnalyticsCharts: React.FC<CategoryAnalyticsChartsProps> = ({
  dateFrom,
  dateTo,
}) => {
  // ✅ Single API state for BOTH charts
  const [apiData, setApiData] = useState<RiskTrendsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastFetchedDates = useRef<{ from: string; to: string } | null>(null);

  // ✅ Modal state
  const [subcategoryModal, setSubcategoryModal] = useState<{
    isOpen: boolean;
    category: string | null;
    mode: 'risk' | 'opportunity' | null;
    categoryData?: CategoryTrend;
  }>({
    isOpen: false,
    category: null,
    mode: null,
    categoryData: undefined,
  });

  // ✅ Single API call for both charts
  const fetchTrends = useCallback(async () => {
    if (!dateFrom || !dateTo) return;

    if (lastFetchedDates.current?.from === dateFrom && lastFetchedDates.current?.to === dateTo) {
      console.log('⏭️ Skipping duplicate API call for same date range');
      return;
    }

    //console.log('🔄 Fetching risk trends analytics:', { dateFrom, dateTo });
    setIsLoading(true);
    setError(null);

    try {
      const data = await apiService.getRiskTrends({
        start_date: dateFrom,
        end_date: dateTo,
      });
      setApiData(data);
      lastFetchedDates.current = { from: dateFrom, to: dateTo };
    } catch (err) {
      console.error('❌ Error fetching trends:', err);
      setError('Failed to load trends data');
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    fetchTrends();
  }, [fetchTrends]);

  // ✅ Process data for RISK chart - FILTER OUT avg_score === 0
  const riskChartData = useMemo(() => {
    if (!apiData?.risk) return [];

    const categories = Object.entries(apiData.risk);
    if (categories.length === 0) return [];

    // ✅ FILTER: Remove categories where avg_score is exactly 0
    return categories
      .filter(([_, categoryData]) => categoryData.avg_score !== 0)
      .map(([categoryName, categoryData]) => {
        const avgScore = categoryData.avg_score;
        const eventCount = categoryData.total_news_count;
        const criticalCount = categoryData.critical_or_excellent_count;

        const logScale = Math.log10(criticalCount + 1) * 2000;
        const baseSize = Math.max(2000, logScale);
        const words = categoryName.split(' ');
        const longestWord = Math.max(...words.map(w => w.length));
        const textLengthFactor = Math.max(categoryName.length * 150, longestWord * 300);
        const size = Math.min(Math.max(baseSize, textLengthFactor), 18000);

        return {
          category: categoryName,
          avgScore: Math.round(avgScore),
          eventCount,
          size,
          categoryData,
        };
      });
  }, [apiData]);

  // ✅ Process data for OPPORTUNITY chart - FILTER OUT avg_score === 0
  const opportunityChartData = useMemo(() => {
    if (!apiData?.opportunity) return [];

    const categories = Object.entries(apiData.opportunity);
    if (categories.length === 0) return [];

    // ✅ FILTER: Remove categories where avg_score is exactly 0
    return categories
      .filter(([_, categoryData]) => categoryData.avg_score !== 0)
      .map(([categoryName, categoryData]) => {
        const avgScore = categoryData.avg_score;
        const eventCount = categoryData.total_news_count;
        const criticalCount = categoryData.critical_or_excellent_count;

        const logScale = Math.log10(criticalCount + 1) * 2000;
        const baseSize = Math.max(2000, logScale);
        const words = categoryName.split(' ');
        const longestWord = Math.max(...words.map(w => w.length));
        const textLengthFactor = Math.max(categoryName.length * 150, longestWord * 300);
        const size = Math.min(Math.max(baseSize, textLengthFactor), 18000);

        return {
          category: categoryName,
          avgScore: Math.round(avgScore),
          eventCount,
          size,
          categoryData,
        };
      });
  }, [apiData]);

  // ✅ Modal handlers
  const handleCategoryClick = (
    category: string,
    mode: 'risk' | 'opportunity',
    categoryData?: CategoryTrend
  ) => {
    setSubcategoryModal({
      isOpen: true,
      category,
      mode,
      categoryData,
    });
  };

  const closeSubcategoryModal = () => {
    setSubcategoryModal({
      isOpen: false,
      category: null,
      mode: null,
      categoryData: undefined,
    });
  };

  // ✅ Helper functions
  const getCategoryColor = (index: number, isRisk: boolean): string => {
    const colors = isRisk
      ? ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#84cc16', '#14b8a6']
      : ['#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#84cc16'];
    return colors[index % colors.length];
  };

  const isLightColor = (color: string): boolean => {
    if (!color || typeof color !== 'string' || !color.startsWith('#')) return false;
    const hex = color.replace('#', '');
    if (hex.length !== 6) return false;
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  };

  const wrapText = (text: string, maxCharsPerLine: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (testLine.length <= maxCharsPerLine) {
        currentLine = testLine;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word.length > maxCharsPerLine ? word.substring(0, maxCharsPerLine - 1) + '…' : word;
      }
    });

    if (currentLine) lines.push(currentLine);
    if (lines.length > 3) {
      lines[2] = lines[2].substring(0, maxCharsPerLine - 1) + '…';
      return lines.slice(0, 3);
    }
    return lines;
  };

  // ✅ Custom Dot Component
  const CustomDot = (props: any) => {
    const { cx, cy, payload, chartData, isRisk } = props;
    const radius = Math.sqrt(payload.size / Math.PI);

    const dataIndex = chartData.findIndex((d: CategoryData) => d.category === payload.category);
    const color = getCategoryColor(dataIndex >= 0 ? dataIndex : 0, isRisk);
    const isLight = isLightColor(color);

    const fontSize = Math.max(10, Math.min(14, radius / 4));
    const maxCharsPerLine = Math.max(8, Math.floor((radius * 1.8) / fontSize));
    const lines = wrapText(payload.category, maxCharsPerLine);

    const lineHeight = fontSize * 1.3;
    const totalHeight = lines.length * lineHeight;
    const startY = cy - totalHeight / 2 + fontSize / 2;

    const textColor = isLight ? '#000000' : '#ffffff';
    const shadowColor = isLight ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
    const gradientId = `gradient-${isRisk ? 'risk' : 'opp'}-${dataIndex >= 0 ? dataIndex : 0}`;

    return (
      <g
        style={{ cursor: 'pointer', outline: 'none' }}
        onClick={() => handleCategoryClick(payload.category, isRisk ? 'risk' : 'opportunity', payload.categoryData)}
        tabIndex={-1}
      >
        <defs>
          <radialGradient id={gradientId}>
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.1" />
          </radialGradient>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={color}
          opacity={0.9}
          stroke="#fff"
          strokeWidth={2}
          style={{ outline: 'none' }}
          className="transition-opacity hover:opacity-100"
        />

        <circle cx={cx} cy={cy} r={radius} fill={`url(#${gradientId})`} style={{ pointerEvents: 'none' }} />

        {lines.map((line, index) => (
          <text
            key={index}
            x={cx}
            y={startY + index * lineHeight}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={textColor}
            fontSize={fontSize}
            fontWeight="700"
            style={{
              pointerEvents: 'none',
              outline: 'none',
              textShadow: `0 1px 3px ${shadowColor}, 0 0 2px ${shadowColor}`,
            }}
          >
            {line}
          </text>
        ))}
      </g>
    );
  };

  // ✅ Custom Tooltip
  const CustomTooltip = ({ active, payload, isRisk }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as CategoryData;
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-semibold text-sm mb-2">{data.category}</p>
          <p className="text-xs text-muted-foreground">
            {isRisk ? 'Avg Risk Score' : 'Avg Benefit Score'}:{' '}
            <span className="font-medium text-foreground">{data.avgScore}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Number of Events: <span className="font-medium text-foreground">{data.eventCount}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  // ✅ Render single chart
  const renderChart = (
    chartData: CategoryData[],
    isRisk: boolean,
    title: string,
    description: string
  ) => {
    const maxEventCount = Math.max(...chartData.map(d => d.eventCount), 1);
    const yAxisMax = Math.ceil(maxEventCount + 10);

    // ✅ Calculate dynamic X-axis domain
    const minScore = Math.min(...chartData.map(d => d.avgScore));
    const maxScore = Math.max(...chartData.map(d => d.avgScore));
    const xAxisMin = Math.floor(Math.max(0, minScore - 5)); // Add padding
    const xAxisMax = Math.ceil(Math.min(100, maxScore + 5)); // Add padding

    if (isLoading) {
      return (
        <Card className="h-[450px]">
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </CardContent>
        </Card>
      );
    }

    if (error) {
      return (
        <Card className="h-[450px]">
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] flex items-center justify-center">
            <div className="text-center text-red-600">
              <p className="font-semibold">Error loading chart</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card className="h-[450px]">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="h-[350px]">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <p className="text-muted-foreground text-sm">No categories available</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />

                <XAxis
                  type="number"
                  dataKey="avgScore"
                  name={isRisk ? 'Risk Score' : 'Benefit Score'}
                  domain={[xAxisMin, xAxisMax]} // ✅ Use dynamic domain
                  tick={{ fontSize: 12 }}
                  tickFormatter={value => `${value}`}
                >
                  <Label
                    value={isRisk ? 'Average Risk Score' : 'Average Benefit Score'}
                    position="bottom"
                    offset={20}
                    style={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                  />
                </XAxis>

                <YAxis
                  type="number"
                  dataKey="eventCount"
                  name="Number of Events"
                  domain={[0, yAxisMax]}
                  tick={{ fontSize: 12 }}
                  allowDecimals={false}
                  tickCount={8}
                >
                  <Label
                    value="Number of Events"
                    angle={-90}
                    position="insideLeft"
                    style={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))', textAnchor: 'middle' }}
                  />
                </YAxis>

                <ZAxis type="number" dataKey="size" range={[2000, 18000]} />
                <Tooltip content={<CustomTooltip isRisk={isRisk} />} cursor={false} />
                <Scatter data={chartData} shape={<CustomDot chartData={chartData} isRisk={isRisk} />} />
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Risk Chart */}
        {renderChart(
          riskChartData,
          true,
          'Risk Trends Analytics',
          'Category distribution by average risk score and event frequency (Click bubbles for details)'
        )}

        {/* Opportunity Chart */}
        {renderChart(
          opportunityChartData,
          false,
          'Opportunity Trends Analytics',
          'Category distribution by average benefit score and event frequency (Click bubbles for details)'
        )}
      </div>

      {/* Subcategory Modal */}
      {subcategoryModal.category && subcategoryModal.mode && (
        <SubcategoryAnalyticsModal
          isOpen={subcategoryModal.isOpen}
          onClose={closeSubcategoryModal}
          category={subcategoryModal.category}
          mode={subcategoryModal.mode}
          categoryData={subcategoryModal.categoryData}
        />
      )}
    </>
  );
};

export default CategoryAnalyticsCharts;