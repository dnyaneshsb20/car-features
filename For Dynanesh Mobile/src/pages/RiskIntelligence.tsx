import React, { useState, useEffect } from "react";
import { View, ScrollView, Text, ActivityIndicator, LogBox } from "react-native";

LogBox.ignoreLogs(['VirtualizedLists should never be nested']);
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/card";
import { getDateRange } from "../utils/utils";

import MetricsCards from "./Risk-Intelligence/MetricsCards";
import EventsPanel from "./Risk-Intelligence/EventsPanel";
import CategoryAnalyticsCharts from "./Risk-Intelligence/CategoryAnalyticsCharts";
import HeatMap from "./Risk-Intelligence/Heatmap";

const RiskIntelligence: React.FC = () => {
  // Mobile doesn't use useSearchParams directly for default state unless passed via navigation props.
  // Using default values for now.
  const daysBackParam = 7;
  const dateFromParam = "";
  const dateToParam = "";
  const isCustom = false;
  
  const [apiDateFrom, setApiDateFrom] = useState<string>("");
  const [apiDateTo, setApiDateTo] = useState<string>("");
  
  const [riskSeverityFilters, setRiskSeverityFilters] = useState<Array<'low' | 'medium' | 'high' | 'critical'>>(['critical', 'high', 'medium', 'low']);
  const [opportunitySeverityFilters, setOpportunitySeverityFilters] = useState<Array<'fair' | 'good' | 'excellent' | 'outstanding'>>(['outstanding', 'excellent', 'good', 'fair']);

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

  if (!apiDateFrom || !apiDateTo) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text className="mt-2 text-gray-500">Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50">
      <View className="p-4 space-y-4">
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

        <View className="mt-4 flex-col gap-4">
          <Card className="h-96">
            <CardHeader className="pb-3">
              <CardTitle>Risk Heat Map</CardTitle>
              <CardDescription>
                Geographical distribution of risk intensity
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              <HeatMap mode="risk" />
            </CardContent>
          </Card>

          <Card className="h-96 mb-6">
            <CardHeader className="pb-3">
              <CardTitle>Opportunity Potential Map</CardTitle>
              <CardDescription>
                Geographical distribution of opportunity potential
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              <HeatMap mode="opportunity" />
            </CardContent>
          </Card>
        </View>
      </View>
    </ScrollView>
  );
};

export default RiskIntelligence;
