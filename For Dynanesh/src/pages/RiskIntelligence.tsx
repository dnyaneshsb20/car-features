import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
// import EventsPanel from "./Risk-Intelligence/EventsPanel";
import CategoryAnalyticsCharts from "./Risk-Intelligence/CategoryAnalyticsCharts";
import HeatMap from "./Risk-Intelligence/Heatmap";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/card";
import { getDateRange } from "../utils/utils";
import MetricsCards from "./Risk-Intelligence/MetricsCards";
import EventsPanel from "./Risk-Intelligence/Event panel/EventsPanel";


const RiskIntelligence: React.FC = () => {
  const [searchParams] = useSearchParams();
  
  // Get parameters from URL
  const daysBackParam = parseInt(searchParams.get("daysBack") || "7");
  const dateFromParam = searchParams.get("dateFrom") || "";
  const dateToParam = searchParams.get("dateTo") || "";
  const isCustom = searchParams.get("period") === "custom";
  
  // Calculate API dates based on URL params
  const [apiDateFrom, setApiDateFrom] = useState<string>("");
  const [apiDateTo, setApiDateTo] = useState<string>("");
  
  // Separate filters for Risk and Opportunity
  const [riskSeverityFilters, setRiskSeverityFilters] = useState<Array<'low' | 'medium' | 'high' | 'critical'>>(['critical', 'high', 'medium', 'low']);
  const [opportunitySeverityFilters, setOpportunitySeverityFilters] = useState<Array<'fair' | 'good' | 'excellent' | 'outstanding'>>(['outstanding', 'excellent', 'good', 'fair']);

  // Update API dates when URL params change
  useEffect(() => {
    if (isCustom && dateFromParam && dateToParam) {
      setApiDateFrom(dateFromParam);
      setApiDateTo(dateToParam);
    } else {
      const range = getDateRange(daysBackParam);
      setApiDateFrom(range.start);
      setApiDateTo(range.end);
    }
  }, [daysBackParam, dateFromParam, dateToParam, isCustom]);

  const handleRiskSeverityButtonClick = (severity: 'critical' | 'high' | 'medium' | 'low', isCtrlClick?: boolean) => {
    if (isCtrlClick) {
      setRiskSeverityFilters((prev) => {
        if (prev.includes(severity)) {
          const newFilters = prev.filter(s => s !== severity);
          return newFilters.length === 0 ? ['critical', 'high', 'medium', 'low'] : newFilters;
        } else {
          return [...prev, severity];
        }
      });
    } else {
      setRiskSeverityFilters((prev) => {
        if (prev.length === 1 && prev[0] === severity) {
          return ['critical', 'high', 'medium', 'low'];
        }
        return [severity];
      });
    }
  };

  const handleOpportunitySeverityButtonClick = (severity: 'outstanding' | 'excellent' | 'good' | 'fair', isCtrlClick?: boolean) => {
    if (isCtrlClick) {
      setOpportunitySeverityFilters((prev) => {
        if (prev.includes(severity)) {
          const newFilters = prev.filter(s => s !== severity);
          return newFilters.length === 0 ? ['outstanding', 'excellent', 'good', 'fair'] : newFilters;
        } else {
          return [...prev, severity];
        }
      });
    } else {
      setOpportunitySeverityFilters((prev) => {
        if (prev.length === 1 && prev[0] === severity) {
          return ['outstanding', 'excellent', 'good', 'fair'];
        }
        return [severity];
      });
    }
  };

  // Don't render until we have valid dates
  if (!apiDateFrom || !apiDateTo) {
    return (
      <div className="p-4 md:p-6 lg:p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-6 space-y-4">
      <MetricsCards
        onRiskBarClick={handleRiskSeverityButtonClick}
        onOpportunityBarClick={handleOpportunitySeverityButtonClick}
        activeRiskSeverities={riskSeverityFilters}
        activeOpportunitySeverities={opportunitySeverityFilters}
        dateFrom={apiDateFrom}
        dateTo={apiDateTo}
      />

      <EventsPanel 
        dateFrom={apiDateFrom}  
        dateTo={apiDateTo}      
        riskSeverities={riskSeverityFilters}
        onToggleRiskSeverity={handleRiskSeverityButtonClick}
        opportunitySeverities={opportunitySeverityFilters}
        onToggleOpportunitySeverity={handleOpportunitySeverityButtonClick}
      />

      <CategoryAnalyticsCharts 
        dateFrom={apiDateFrom}
        dateTo={apiDateTo}
      />

      {/* Heat Map Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <Card className="h-[500px]">
          <CardHeader className="pb-3">
            <CardTitle>Risk Heat Map</CardTitle>
            <CardDescription>
              Geographical distribution of risk intensity (Zoom in to explore regions)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[400px] p-0">
            <HeatMap mode="risk" />
          </CardContent>
        </Card>

        <Card className="h-[500px]">
          <CardHeader className="pb-3">
            <CardTitle>Opportunity Potential Map</CardTitle>
            <CardDescription>
              Geographical distribution of opportunity potential (Zoom in to explore regions)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[400px] p-0">
            <HeatMap mode="opportunity" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RiskIntelligence;