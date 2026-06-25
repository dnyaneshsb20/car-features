import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/dialog';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Label,
  ZAxis,
} from 'recharts';
import type {CategoryTrend } from '../../types/types';
import { useMemo } from 'react';

interface SubcategoryAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: string;
  mode: 'risk' | 'opportunity';
  // events: RiskEvent[] | OpportunityEvent[];
  categoryData?: CategoryTrend; // API data for risk mode
}

interface SubcategoryData {
  subcategory: string;
  avgScore: number;
  eventCount: number;
  size: number;
}

const SubcategoryAnalyticsModal: React.FC<SubcategoryAnalyticsModalProps> = ({
  isOpen,
  onClose,
  category,
  mode,
  categoryData,
}) => {
  const isRiskMode = mode === 'risk';

  // ✅ Process subcategory data from API - FILTER OUT avg_score === 0
  const chartData = useMemo(() => {
    if (!categoryData || !categoryData.subcategories) {
      return [];
    }

    // ✅ Convert subcategories object to array
    const subcategories = Object.entries(categoryData.subcategories);

    if (subcategories.length === 0) {
      return [];
    }

    // ✅ FILTER OUT subcategories where avg_score is exactly 0
    const filteredData: SubcategoryData[] = subcategories
      .filter(([_, sub]) => sub.avg_score !== 0) // ✅ NEW: Remove avg_score === 0
      .map(([subcategoryName, sub]) => {
        const avgScore = sub.avg_score;
        const eventCount = sub.news_count;
        const criticalCount = sub.critical_or_excellent_count;

        const logScale = Math.log10(criticalCount + 1) * 1800;
        const baseSize = Math.max(1800, logScale);

        const words = subcategoryName.split(' ');
        const longestWord = Math.max(...words.map(w => w.length));
        const textLengthFactor = Math.max(subcategoryName.length * 140, longestWord * 280);

        const calculatedSize = Math.max(baseSize, textLengthFactor);
        const size = Math.min(calculatedSize, 16000);

        return {
          subcategory: subcategoryName,
          avgScore: Math.round(avgScore),
          eventCount,
          size,
        };
      });

    return filteredData;
  }, [categoryData]);

  // Calculate dynamic Y-axis domain
  const maxEventCount = Math.max(...chartData.map(d => d.eventCount), 1);
  const yAxisMax = Math.ceil(maxEventCount + 10);

  // ✅ Calculate dynamic X-axis domain
    const minScore = Math.min(...chartData.map(d => d.avgScore));
    const maxScore = Math.max(...chartData.map(d => d.avgScore));
    const xAxisMin = Math.floor(Math.max(0, minScore - 5)); // Add padding
    const xAxisMax = Math.ceil(Math.min(100, maxScore + 5)); // Add padding

  const getSubcategoryColor = (index: number): string => {
    const colors = isRiskMode
      ? [
          '#dc2626', // red-600
          '#ea580c', // orange-600
          '#f59e0b', // amber-500
          '#84cc16', // lime-500
          '#10b981', // emerald-500
          '#14b8a6', // teal-500
          '#06b6d4', // cyan-500
          '#3b82f6', // blue-500
          '#6366f1', // indigo-500
          '#8b5cf6', // violet-500
          '#a855f7', // purple-500
          '#ec4899', // pink-500
          '#f43f5e', // rose-500
          '#fb923c', // orange-400
          '#fbbf24', // amber-400
        ]
      : [
          '#059669', // emerald-600
          '#0d9488', // teal-600
          '#0891b2', // cyan-600
          '#2563eb', // blue-600
          '#4f46e5', // indigo-600
          '#7c3aed', // violet-600
          '#9333ea', // purple-600
          '#db2777', // pink-600
          '#10b981', // emerald-500
          '#14b8a6', // teal-500
          '#06b6d4', // cyan-500
          '#3b82f6', // blue-500
          '#6366f1', // indigo-500
          '#8b5cf6', // violet-500
          '#a855f7', // purple-500
        ];
    return colors[index % colors.length];
  };

  // Helper function to determine if a color is light or dark
  const isLightColor = (color: string): boolean => {
    // Handle undefined or invalid color
    if (!color || typeof color !== 'string' || !color.startsWith('#')) {
      return false; // Default to dark text
    }
    
    // Convert hex to RGB
    const hex = color.replace('#', '');
    
    // Handle invalid hex length
    if (hex.length !== 6) {
      return false;
    }
    
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    
    // Calculate relative luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  };

  const wrapText = (text: string, maxCharsPerLine: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    words.forEach((word) => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      
      if (testLine.length <= maxCharsPerLine) {
        currentLine = testLine;
      } else {
        if (currentLine) {
          lines.push(currentLine);
        }
        // If single word is too long, truncate it
        if (word.length > maxCharsPerLine) {
          currentLine = word.substring(0, maxCharsPerLine - 1) + '…';
        } else {
          currentLine = word;
        }
      }
    });

    if (currentLine) {
      lines.push(currentLine);
    }

    // Limit to maximum 3 lines to prevent overflow
    if (lines.length > 3) {
      lines[2] = lines[2].substring(0, maxCharsPerLine - 1) + '…';
      return lines.slice(0, 3);
    }

    return lines;
  };

  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    const radius = Math.sqrt(payload.size / Math.PI);
    
    // Safely get the index and color
    const dataIndex = chartData.findIndex(d => d.subcategory === payload.subcategory);
    const color = getSubcategoryColor(dataIndex >= 0 ? dataIndex : 0);
    const isLight = isLightColor(color);

    // Adjust font size based on radius with better constraints
    const fontSize = Math.max(10, Math.min(14, radius / 4));
    
    // Calculate max characters per line based on radius and font size
    // Use a more conservative estimate to ensure text fits
    const maxCharsPerLine = Math.max(8, Math.floor((radius * 1.8) / fontSize));
    
    const lines = wrapText(payload.subcategory, maxCharsPerLine);

    // Calculate line spacing
    const lineHeight = fontSize * 1.3;
    const totalHeight = lines.length * lineHeight;
    
    // Center the text block vertically
    const startY = cy - (totalHeight / 2) + (fontSize / 2);

    // Text color - always use high contrast
    const textColor = isLight ? '#000000' : '#ffffff';
    const shadowColor = isLight ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';

    // Create unique gradient ID
    const gradientId = `sub-gradient-${dataIndex >= 0 ? dataIndex : 0}`;

    return (
      <g
        style={{ outline: 'none' }}
        tabIndex={-1}
      >
        {/* Define gradient inside defs */}
        <defs>
          <radialGradient id={gradientId}>
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.1" />
          </radialGradient>
        </defs>
        
        {/* Main circle with solid color */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={color}
          opacity={0.9}
          stroke="#fff"
          strokeWidth={2}
          style={{ outline: 'none' }}
        />
        
        {/* Subtle gradient overlay for depth */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={`url(#${gradientId})`}
          style={{ pointerEvents: 'none' }}
        />
        
        {lines.map((line, index) => (
          <text
            key={index}
            x={cx}
            y={startY + (index * lineHeight)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={textColor}
            fontSize={fontSize}
            fontWeight="700"
            style={{ 
              pointerEvents: 'none', 
              outline: 'none',
              textShadow: `0 1px 3px ${shadowColor}, 0 0 2px ${shadowColor}`
            }}
          >
            {line}
          </text>
        ))}
      </g>
    );
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as SubcategoryData;
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-semibold text-sm mb-2">{data.subcategory}</p>
          <p className="text-xs text-muted-foreground">
            {isRiskMode ? 'Avg Risk Score' : 'Avg Benefit Score'}:{' '}
            <span className="font-medium text-foreground">{data.avgScore}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Number of Events:{' '}
            <span className="font-medium text-foreground">{data.eventCount}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl w-[90vw] h-[85vh] flex flex-col p-6">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-xl font-bold">
            {category} - Subcategory Analysis
          </DialogTitle>
          <DialogDescription>
            Detailed breakdown of subcategories within {category}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 w-full mt-4 min-h-0">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 30, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />

                <XAxis
                  type="number"
                  dataKey="avgScore"
                  name={isRiskMode ? 'Risk Score' : 'Benefit Score'}
                  domain={[xAxisMin, xAxisMax]} // ✅ Use dynamic domain
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => `${value}`}
                >
                  <Label
                    value={isRiskMode ? 'Average Risk Score' : 'Average Benefit Score'}
                    position="bottom"
                    offset={15}
                    style={{ fontSize: 13, fill: 'hsl(var(--muted-foreground))' }}
                  />
                </XAxis>

                <YAxis
                  type="number"
                  dataKey="eventCount"
                  name="Number of Events"
                  domain={[0, yAxisMax]}
                  tick={{ fontSize: 12 }}
                  allowDecimals={false}
                >
                  <Label
                    value="Number of Events"
                    angle={-90}
                    position="insideLeft"
                    style={{
                      fontSize: 12,
                      fill: 'hsl(var(--muted-foreground))',
                      textAnchor: 'middle'
                    }}
                  />
                </YAxis>

                <ZAxis type="number" dataKey="size" range={[1800, 16000]} /> {/* was [2500, 22000] */}

                <Tooltip content={<CustomTooltip />} cursor={false} />

                <Scatter data={chartData} shape={<CustomDot />} />
              </ScatterChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center">
              <p className="text-muted-foreground text-sm">
                No subcategory data available for {category}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubcategoryAnalyticsModal;